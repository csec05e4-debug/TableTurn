import { Router, Request, Response, RequestHandler } from "express";
import { db } from "./db";
import { assertCompanyScope, assertOutletScope, getSessionUser, requireRoles, ROLE_GROUPS } from "./permissions";

export const reportsRouter = Router();
const route = (fn: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => { void fn(req, res).catch(next); };

// R23 — Daily summary report by kitchen/outlet and brand: sales, order source, late orders, avg prep & ready-to-handover time.
reportsRouter.get("/reports/day", requireRoles(...ROLE_GROUPS.reports), route(async (req, res) => {
  const user = getSessionUser(res);
  const outletId = typeof req.query.outletId === "string" ? req.query.outletId.trim() : "";
  const dateStr = typeof req.query.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
    ? req.query.date
    : new Date().toISOString().slice(0, 10);

  if (outletId) {
    const outlet = await db.outlet.findUnique({ where: { id: outletId } });
    if (!outlet || !assertCompanyScope(user, outlet.companyId) || !assertOutletScope(user, outlet.id)) {
      res.status(404).json({ error: "Outlet not found." }); return;
    }
  }

  if (!user.companyId && !user.singleCompany) {
    res.json({ date: dateStr, outletId: null, totalOrders: 0, totalSalesPaise: 0, lateOrders: 0, avgPrepSeconds: null, avgReadyToHandoverSeconds: null, bySource: {}, byBrand: {} });
    return;
  }
  const start = new Date(`${dateStr}T00:00:00.000Z`);
  const end = new Date(`${dateStr}T23:59:59.999Z`);
  const orders = await db.order.findMany({
    where: {
      createdAt: { gte: start, lte: end },
      ...(user.companyId ? { companyId: user.companyId } : {}),
      ...(outletId ? { outletId } : user.outletId ? { outletId: user.outletId } : {}),
    },
    include: { brand: true, outlet: true },
  });

  const byBrand: Record<string, { orders: number; salesPaise: number; lateOrders: number }> = {};
  const bySource: Record<string, number> = {};
  let totalSalesPaise = 0;
  let lateOrders = 0;
  const prepDurationsSec: number[] = [];
  const handoverDurationsSec: number[] = [];

  for (const o of orders) {
    totalSalesPaise += o.totalPaise;
    const isLate = (o.readyAt ? o.readyAt > o.promisedAt : Date.now() > o.promisedAt.getTime());
    if (isLate) lateOrders++;
    bySource[o.source] = (bySource[o.source] || 0) + 1;
    if (!byBrand[o.brand.name]) byBrand[o.brand.name] = { orders: 0, salesPaise: 0, lateOrders: 0 };
    byBrand[o.brand.name].orders++;
    byBrand[o.brand.name].salesPaise += o.totalPaise;
    if (isLate) byBrand[o.brand.name].lateOrders++;
    if (o.readyAt) prepDurationsSec.push(Math.max(0, Math.round((o.readyAt.getTime() - o.createdAt.getTime()) / 1000)));
    if (typeof o.readyToHandoverSec === "number") handoverDurationsSec.push(o.readyToHandoverSec);
  }

  const avg = (arr: number[]) => arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null;

  res.json({
    date: dateStr,
    outletId: outletId || null,
    totalOrders: orders.length,
    totalSalesPaise,
    lateOrders,
    avgPrepSeconds: avg(prepDurationsSec),
    avgReadyToHandoverSeconds: avg(handoverDurationsSec),
    bySource,
    byBrand,
  });
}));
