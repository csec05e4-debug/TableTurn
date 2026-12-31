import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { createHash } from "node:crypto";
import { db } from "./db";

let io: Server | null = null;
let eventSeq = 0;
const cookieName = "tableturn_session";
const issuer = "tableturn";
const audience = "tableturn-workspace";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

function parseCookie(header: string | undefined): string | undefined {
  return header?.split(";").map(p => p.trim()).find(p => p.startsWith(cookieName + "="))?.slice(cookieName.length + 1);
}

function companyScopeRoom(companyId: string | null | undefined, singleCompany: boolean): string | null {
  if (companyId) return `company:${companyId}`;
  return singleCompany ? "company:shared" : null;
}

function leaveStationRooms(socket: { rooms: Set<string>; leave: (room: string) => unknown }, scopes: string[]) {
  for (const r of socket.rooms) {
    if (scopes.some(scope => r.startsWith(`${scope}:station:`) || r === `${scope}:all-stations`)) {
      socket.leave(r);
    }
  }
}

export function attachRealtime(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    path: "/socket.io",
    cors: { origin: false },
  });

  io.use(async (socket, next) => {
    try {
      const secret = process.env.JWT_SECRET;
      if (!secret || Buffer.byteLength(secret) < 32) { next(new Error("Unauthorized")); return; }
      const token = parseCookie(socket.handshake.headers.cookie);
      if (!token) { next(new Error("Unauthorized")); return; }
      const decoded = jwt.verify(token, secret, { algorithms: ["HS256"], issuer, audience });
      if (typeof decoded === "string" || !decoded.sub || !decoded.jti) { next(new Error("Unauthorized")); return; }
      const session = await db.session.findUnique({ where: { tokenHash: hash(decoded.jti) }, include: { user: true } });
      if (!session || session.userId !== decoded.sub || session.expiresAt <= new Date()) {
        next(new Error("Unauthorized")); return;
      }
      const user = session.user;
      // Scoped rooms so tenants never receive another company's events.
      // Unassigned legacy users join company:shared ONLY in a single-company database.
      const singleCompany = user.companyId
        ? false
        : (await db.company.findMany({ select: { id: true }, take: 2 })).length <= 1;
      const scope = companyScopeRoom(user.companyId, singleCompany);
      socket.data.user = {
        id: user.id,
        role: user.role,
        companyId: user.companyId,
        outletId: user.outletId,
        assignedStation: user.assignedStation,
        singleCompany,
        scope,
      };
      if (user.outletId) socket.join(`outlet:${user.outletId}`);
      const feedScope = user.outletId ? `outlet:${user.outletId}` : scope;
      if (feedScope) {
        // Company-wide users receive the company feed; outlet-assigned users receive only their outlet feed.
        if (!user.outletId) socket.join(feedScope);
        if (user.assignedStation) {
          socket.join(`${feedScope}:station:${user.assignedStation}`);
        } else {
          socket.join(`${feedScope}:all-stations`);
        }
      }
      if (scope && (user.role === "ADMIN" || user.role === "SHIFT_LEAD")) {
        if (user.outletId) {
          socket.join(`shift-lead:${scope}:outlet:${user.outletId}`);
        } else {
          socket.join(`shift-lead:${scope}`);
        }
      }
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const u = socket.data.user as {
      assignedStation: string | null;
      outletId: string | null;
      role: string;
      scope: string | null;
    } | undefined;

    // Allow authenticated non-station-locked users to narrow their real-time feed to a selected station.
    // Station-assigned users can ONLY stay subscribed to their own assignedStation.
    socket.on("station:subscribe", (input: unknown) => {
      const feedScope = u?.outletId ? `outlet:${u.outletId}` : u?.scope;
      if (!feedScope) return;
      const scopes = [u?.scope, u?.outletId ? `outlet:${u.outletId}` : null].filter((v): v is string => Boolean(v));
      const requested = input && typeof input === "object" && typeof (input as { station?: unknown }).station === "string"
        ? (input as { station: string }).station.trim().slice(0, 80)
        : "";
      if (u?.assignedStation) {
        leaveStationRooms(socket, scopes);
        socket.join(`${feedScope}:station:${u.assignedStation}`);
        socket.emit("station:subscribed", { station: u.assignedStation });
        return;
      }
      leaveStationRooms(socket, scopes);
      if (requested) {
        socket.join(`${feedScope}:station:${requested}`);
        socket.emit("station:subscribed", { station: requested });
      } else {
        socket.join(`${feedScope}:all-stations`);
        socket.emit("station:subscribed", { station: null });
      }
    });

    // Reconnect catch-up signal with sequence cursor so clients immediately re-sync authoritative tickets/orders.
    socket.emit("sync:ready", { at: new Date().toISOString(), latestSeq: eventSeq });
  });

  return io;
}

export function emitOrderEvent(
  event: "order:updated" | "ticket:updated" | "handover:locked" | "d32:reheat" | "d32:decision",
  companyId: string | null | undefined,
  payload: Record<string, unknown>,
) {
  if (!io) return;
  const room = companyId ? `company:${companyId}` : "company:shared";
  const emitted = { ...payload, seq: ++eventSeq, emittedAt: new Date().toISOString() };
  if (event === "handover:locked") {
    const outletId = typeof payload.outletId === "string" ? payload.outletId : null;
    if (outletId) {
      io.to(`shift-lead:${room}`).to(`shift-lead:${room}:outlet:${outletId}`).emit(event, emitted);
    } else {
      io.to(`shift-lead:${room}`).emit(event, emitted);
    }
    return;
  }

  // Station-scoped targeting: deliver ticket/order updates only to matching station rooms
  // plus company users viewing all stations. Unrelated stations in the same company never receive them.
  const stations: string[] = [];
  if (typeof payload.station === "string" && payload.station.trim()) {
    stations.push(payload.station.trim());
  }
  if (Array.isArray(payload.stations)) {
    for (const s of payload.stations) {
      if (typeof s === "string" && s.trim() && !stations.includes(s.trim())) {
        stations.push(s.trim());
      }
    }
  }
  const outletId = typeof payload.outletId === "string" ? payload.outletId : null;
  if ((event === "ticket:updated" || event === "order:updated") && stations.length > 0) {
    const targets = [`${room}:all-stations`, ...stations.map(s => `${room}:station:${s}`)];
    if (outletId) {
      targets.push(`outlet:${outletId}:all-stations`, ...stations.map(s => `outlet:${outletId}:station:${s}`));
    }
    io.to(targets).emit(event, emitted);
    return;
  }

  // Company-level users receive the company feed; outlet-assigned users receive only their outlet's events.
  io.to(outletId ? [room, `outlet:${outletId}`] : room).emit(event, emitted);
}
