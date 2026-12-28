import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { createHash } from "node:crypto";
import { db } from "./db";

let io: Server | null = null;
const cookieName = "tableturn_session";
const issuer = "tableturn";
const audience = "tableturn-workspace";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

function parseCookie(header: string | undefined): string | undefined {
  return header?.split(";").map(p => p.trim()).find(p => p.startsWith(cookieName + "="))?.slice(cookieName.length + 1);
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
      socket.data.user = { id: user.id, role: user.role, companyId: user.companyId, outletId: user.outletId, assignedStation: user.assignedStation };
      // Scoped rooms so tenants never receive another company's events.
      // Unassigned legacy users join company:shared ONLY in a single-company database.
      const singleCompany = user.companyId
        ? false
        : (await db.company.findMany({ select: { id: true }, take: 2 })).length <= 1;
      if (user.companyId) {
        socket.join(`company:${user.companyId}`);
      } else if (singleCompany) {
        socket.join("company:shared");
      }
      if (user.outletId) socket.join(`outlet:${user.outletId}`);
      if (user.assignedStation) socket.join(`station:${user.assignedStation}`);
      if (user.role === "ADMIN" || user.role === "SHIFT_LEAD") {
        const scope = user.companyId ? `company:${user.companyId}` : (singleCompany ? "company:shared" : null);
        if (scope) {
          if (user.outletId) {
            socket.join(`shift-lead:${scope}:outlet:${user.outletId}`);
          } else {
            socket.join(`shift-lead:${scope}`);
          }
        }
      }
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    // Reconnect catch-up signal so clients immediately re-sync latest orders/tickets.
    socket.emit("sync:ready", { at: new Date().toISOString() });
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
  const emitted = { ...payload, emittedAt: new Date().toISOString() };
  if (event === "handover:locked") {
    const outletId = typeof payload.outletId === "string" ? payload.outletId : null;
    if (outletId) {
      io.to(`shift-lead:${room}`).to(`shift-lead:${room}:outlet:${outletId}`).emit(event, emitted);
    } else {
      io.to(`shift-lead:${room}`).emit(event, emitted);
    }
    return;
  }
  io.to(room).emit(event, emitted);
}
