import { Router, Request, Response, RequestHandler } from "express";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { assertCompanyScope, assertOutletScope, getSessionUser, requireRoles, ROLE_GROUPS } from "./permissions";
import { isValidTimezone } from "./happyHour";

export const reportsRouter = Router();
const route = (fn: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => { void fn(req, res).catch(next); };

export function isValidReportDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function localMidnightUtc(dateStr: string, tz: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  const targetLocalAsUtc = Date.UTC(year, month - 1, day, 0, 0, 0);
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  let guess = targetLocalAsUtc;
  // Iteratively correct the UTC instant until its displayed wall-clock fields equal local midnight.
  for (let i = 0; i < 4; i++) {
    const parts = formatter.formatToParts(new Date(guess));
    const field = (type: string) => Number(parts.find(p => p.type === type)?.value ?? 0);
    const representedLocalAsUtc = Date.UTC(
      field("year"), field("month") - 1, field("day"),
      field("hour"), field("minute"), field("second"),
    );
    const correction = targetLocalAsUtc - representedLocalAsUtc;
    if (correction === 0) break;
    guess += correction;
  }
  return new Date(guess);
}

export function resolveDayBounds(dateStr: string, tz: string): { start: Date; end: Date } {
  const [year, month, day] = dateStr.split("-").map(Number);
  const nextDate = new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
  const start = localMidnightUtc(dateStr, tz);
  const nextStart = localMidnightUtc(nextDate, tz);
  return { start, end: new Date(nextStart.getTime() - 1) };
}

async function computeDaySummary(params: {
  companyId: string | null;
  outletId: string | null;
  dateStr: string;
  timezone: string;
}) {
  const { start, end } = resolveDayBounds(params.dateStr, params.timezone);
  const orders = await db.order.findMany({
    where: {
      createdAt: { gte: start, lte: end },
      ...(params.companyId ? { companyId: params.companyId } : {}),
      ...(params.outletId ? { outletId: params.outletId } : {}),
    },
    include: { brand: true, outlet: true },
  });

  const byBrand: Record<string, { orders: number; salesPaise: number; lateOrders: number; cancelledOrders: number }> = {};
  const bySource: Record<string, number> = {};
  let totalSalesPaise = 0;
  let lateOrders = 0;
  let cancelledOrders = 0;
  const prepDurationsSec: number[] = [];
  const handoverDurationsSec: number[] = [];

  for (const o of orders) {
    const isCancelled = o.lateDecision === "CANCELLED";
    if (isCancelled) cancelledOrders++;
    totalSalesPaise += o.totalPaise;
    const isLate = (o.readyAt ? o.readyAt > o.promisedAt : Date.now() > o.promisedAt.getTime());
    if (isLate) lateOrders++;
    bySource[o.source] = (bySource[o.source] || 0) + 1;
    if (!byBrand[o.brand.name]) byBrand[o.brand.name] = { orders: 0, salesPaise: 0, lateOrders: 0, cancelledOrders: 0 };
    byBrand[o.brand.name].orders++;
    byBrand[o.brand.name].salesPaise += o.totalPaise;
    if (isLate) byBrand[o.brand.name].lateOrders++;
    if (isCancelled) byBrand[o.brand.name].cancelledOrders++;
    if (o.readyAt) prepDurationsSec.push(Math.max(0, Math.round((o.readyAt.getTime() - o.createdAt.getTime()) / 1000)));
    if (typeof o.readyToHandoverSec === "number") handoverDurationsSec.push(o.readyToHandoverSec);
  }

  const avg = (arr: number[]) => arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null;
  return {
    date: params.dateStr,
    timezone: params.timezone,
    outletId: params.outletId,
    totalOrders: orders.length,
    cancelledOrders,
    totalSalesPaise,
    lateOrders,
    avgPrepSeconds: avg(prepDurationsSec),
    avgReadyToHandoverSeconds: avg(handoverDurationsSec),
    bySource,
    byBrand,
  };
}

// R23 — Daily summary report by outlet or combined company group.
// Supports configurable `tz` (defaults to UTC until client confirms final business timezone).
reportsRouter.get("/reports/day", requireRoles(...ROLE_GROUPS.reports), route(async (req, res) => {
  const user = getSessionUser(res);
  const outletId = typeof req.query.outletId === "string" ? req.query.outletId.trim() : "";
  const dateStr = req.query.date === undefined ? new Date().toISOString().slice(0, 10) : req.query.date;
  if (!isValidReportDate(dateStr)) {
    res.status(400).json({ error: "Date must be a real calendar date in YYYY-MM-DD format." }); return;
  }
  const tzRaw = typeof req.query.tz === "string" && req.query.tz.trim() ? req.query.tz.trim() : "UTC";
  if (!isValidTimezone(tzRaw)) {
    res.status(400).json({ error: "Invalid timezone identifier." }); return;
  }

  let effectiveOutletId: string | null = outletId || user.outletId || null;
  if (outletId) {
    const outlet = await db.outlet.findUnique({ where: { id: outletId } });
    if (!outlet || !assertCompanyScope(user, outlet.companyId) || !assertOutletScope(user, outlet.id)) {
      res.status(404).json({ error: "Outlet not found." }); return;
    }
    effectiveOutletId = outlet.id;
  }

  if (!user.companyId && !user.singleCompany) {
    res.json({
      date: dateStr, timezone: tzRaw, outletId: null, totalOrders: 0, cancelledOrders: 0,
      totalSalesPaise: 0, lateOrders: 0, avgPrepSeconds: null, avgReadyToHandoverSeconds: null,
      bySource: {}, byBrand: {}, closedSnapshot: null,
    });
    return;
  }

  const summary = await computeDaySummary({
    companyId: user.companyId,
    outletId: effectiveOutletId,
    dateStr,
    timezone: tzRaw,
  });
  const scopeKey = user.companyId
    ? `${user.companyId}:${effectiveOutletId ?? "GROUP"}:${dateStr}`
    : null;
  const closedSnapshot = scopeKey
    ? await db.closedDaySnapshot.findUnique({
        where: { scopeKey },
        include: { adjustments: { orderBy: { adjustedAt: "asc" } } },
      })
    : null;

  res.json({ ...summary, closedSnapshot });
}));

// Workstream 2 — Authorized immutable day-closing snapshot (duplicate/concurrent close returns 409).
reportsRouter.post("/reports/day/close", requireRoles("ADMIN", "SHIFT_LEAD"), route(async (req, res) => {
  const user = getSessionUser(res);
  if (!user.companyId) {
    res.status(400).json({ error: "Company scope required to close a business day." }); return;
  }
  const outletId = typeof req.body?.outletId === "string" && req.body.outletId.trim() ? req.body.outletId.trim() : null;
  const dateStr = req.body?.date === undefined ? new Date().toISOString().slice(0, 10) : req.body.date;
  if (!isValidReportDate(dateStr)) {
    res.status(400).json({ error: "Date must be a real calendar date in YYYY-MM-DD format." }); return;
  }
  const tzRaw = typeof req.body?.tz === "string" && req.body.tz.trim() ? req.body.tz.trim() : "UTC";
  if (!isValidTimezone(tzRaw)) {
    res.status(400).json({ error: "Invalid timezone identifier." }); return;
  }

  if (outletId) {
    const outlet = await db.outlet.findUnique({ where: { id: outletId } });
    if (!outlet || !assertCompanyScope(user, outlet.companyId) || !assertOutletScope(user, outlet.id)) {
      res.status(404).json({ error: "Outlet not found." }); return;
    }
  } else if (user.outletId) {
    res.status(403).json({ error: "Outlet-scoped users cannot close the combined company group day." }); return;
  }

  const scopeKey = `${user.companyId}:${outletId ?? "GROUP"}:${dateStr}`;
  const summary = await computeDaySummary({
    companyId: user.companyId,
    outletId,
    dateStr,
    timezone: tzRaw,
  });

  try {
    const snapshot = await db.closedDaySnapshot.create({
      data: {
        scopeKey,
        companyId: user.companyId,
        outletId,
        businessDate: dateStr,
        timezone: tzRaw,
        totalOrders: summary.totalOrders,
        cancelledOrders: summary.cancelledOrders,
        totalSalesPaise: summary.totalSalesPaise,
        lateOrders: summary.lateOrders,
        avgPrepSeconds: summary.avgPrepSeconds,
        avgReadyToHandoverSeconds: summary.avgReadyToHandoverSeconds,
        bySource: summary.bySource as Prisma.InputJsonValue,
        byBrand: summary.byBrand as Prisma.InputJsonValue,
        closedBy: user.name || user.email,
      },
      include: { adjustments: true },
    });
    res.status(201).json(snapshot);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      res.status(409).json({ error: `Business day ${dateStr} is already closed for this scope.` });
      return;
    }
    throw err;
  }
}));

reportsRouter.get("/reports/closed-days", requireRoles(...ROLE_GROUPS.reports), route(async (req, res) => {
  const user = getSessionUser(res);
  if (!user.companyId) { res.json([]); return; }
  const snapshots = await db.closedDaySnapshot.findMany({
    where: {
      companyId: user.companyId,
      ...(user.outletId ? { outletId: user.outletId } : {}),
    },
    include: { adjustments: { orderBy: { adjustedAt: "asc" } } },
    orderBy: [{ businessDate: "desc" }, { closedAt: "desc" }],
    take: 90,
  });
  res.json(snapshots);
}));

// Never mutates the original ClosedDaySnapshot — records a separate audited adjustment.
reportsRouter.post("/reports/closed-days/:id/adjustments", requireRoles("ADMIN"), route(async (req, res) => {
  const user = getSessionUser(res);
  const snapshot = await db.closedDaySnapshot.findUnique({ where: { id: req.params.id } });
  if (!snapshot || !assertCompanyScope(user, snapshot.companyId) ||
      (user.outletId && snapshot.outletId !== user.outletId)) {
    res.status(404).json({ error: "Closed-day snapshot not found." }); return;
  }
  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 240) : "";
  if (reason.length < 3) {
    res.status(400).json({ error: "Provide an adjustment reason (at least 3 characters)." }); return;
  }
  const intOrZero = (v: unknown) => {
    if (v === undefined || v === null || v === "") return 0;
    const n = Number(v);
    return Number.isInteger(n) ? n : NaN;
  };
  const deltaOrders = intOrZero(req.body?.deltaOrders);
  const deltaCancelledOrders = intOrZero(req.body?.deltaCancelledOrders);
  const deltaSalesPaise = intOrZero(req.body?.deltaSalesPaise);
  const deltaLateOrders = intOrZero(req.body?.deltaLateOrders);
  if ([deltaOrders, deltaCancelledOrders, deltaSalesPaise, deltaLateOrders].some(Number.isNaN)) {
    res.status(400).json({ error: "Adjustment deltas must be integers." }); return;
  }
  const note = typeof req.body?.note === "string" && req.body.note.trim() ? req.body.note.trim().slice(0, 500) : null;

  const adjustment = await db.closedDayAdjustment.create({
    data: {
      snapshotId: snapshot.id,
      companyId: snapshot.companyId,
      reason,
      deltaOrders,
      deltaCancelledOrders,
      deltaSalesPaise,
      deltaLateOrders,
      note,
      adjustedBy: user.name || user.email,
    },
  });
  res.status(201).json(adjustment);
}));
