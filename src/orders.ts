import { Router, Request, Response, RequestHandler } from "express";
import { OrderSource, OrderStatus, Prisma, PrismaClient, StaffRole, UserRole } from "@prisma/client";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

const db = new PrismaClient();
export const ordersRouter = Router();
type StaffAccess = { companyId: string; role: StaffRole; outletIds: string[] };
const platformAdmin = (res: Response) => res.locals.user?.role === UserRole.ADMIN;
const outletIdsFor = (res: Response): string[] => ((res.locals.staffAccess || []) as StaffAccess[]).flatMap(x => x.outletIds);
const outletIdsForRoles = (res: Response, roles: StaffRole[]): string[] =>
  ((res.locals.staffAccess || []) as StaffAccess[]).filter(x => roles.includes(x.role)).flatMap(x => x.outletIds);
const canActAtOutlet = (res: Response, outletId: string, roles: StaffRole[]) =>
  platformAdmin(res) || ((res.locals.staffAccess || []) as StaffAccess[]).some(x => roles.includes(x.role) && x.outletIds.includes(outletId));
const requireRoleAtOutlet = (res: Response, outletId: string, roles: StaffRole[]) => {
  if (canActAtOutlet(res, outletId, roles)) return true;
  res.status(403).json({ error: "Your assigned staff role cannot perform this action." }); return false;
};
const scopedOrderWhere = (res: Response): Prisma.OrderWhereInput => platformAdmin(res) ? {} : { outletId: { in: outletIdsFor(res) } };
const stationNamesFor = (res: Response): string[] => ((res.locals.stationAccess || []) as Array<{ name: string }>).map(x => x.name);


const route = (fn: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => { void fn(req, res).catch(next); };

function secret() {
  const value = process.env.JWT_SECRET;
  if (!value || Buffer.byteLength(value) < 32) throw new Error("Authentication is not configured.");
  return value;
}

function hashHandoverCode(orderId: string, code: string): string {
  return createHmac("sha256", secret()).update("handover:" + orderId + ":" + code).digest("hex");
}

function verifyHandoverCode(expected: string, actual: string): boolean {
  return /^[a-f0-9]{64}$/.test(expected) && /^[a-f0-9]{64}$/.test(actual) &&
    timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(actual, "hex"));
}

const CANONICAL_STATION_BY_BASE: Record<string, string> = {
  "Veg Mini": "Veg Mini Station",
};

function canonicalStation(baseName: string | null | undefined): string {
  if (!baseName) return "Main Kitchen Station";
  return CANONICAL_STATION_BY_BASE[baseName] || `${baseName} Station`;
}

function computePromise(promisedAt: Date, status: OrderStatus) {
  if (status === OrderStatus.HANDED_OVER) {
    return { promiseState: "done" as const, remainingMinutes: 0 };
  }
  const diffMs = promisedAt.getTime() - Date.now();
  const remainingMinutes = Math.ceil(diffMs / 60_000);
  if (diffMs < 0) return { promiseState: "overdue" as const, remainingMinutes };
  if (diffMs <= 5 * 60_000) return { promiseState: "due-soon" as const, remainingMinutes };
  return { promiseState: "on-track" as const, remainingMinutes };
}

function serializeOrder(order: Prisma.OrderGetPayload<{
  include: { outlet: { include: { company: true } }; brand: true; items: true; tickets: true };
}>) {
  const { handoverCodeHash: _hidden, ...safe } = order;
  const promise = computePromise(order.promisedAt, order.status);
  return {
    ...safe,
    ...promise,
    label: {
      brand: order.brand.name,
      orderNumber: order.orderNumber,
      source: order.source,
      appOrderNo: order.appOrderNo,
      maskedCode: order.handoverCodeMasked,
      outletName: order.outlet.name,
      isVeg: order.items.every(i => i.isVeg),
      items: order.items.map(i => ({ name: i.name, quantity: i.quantity, isVeg: i.isVeg, packed: i.packed })),
      packedAt: order.packedAt,
      packedBy: order.packedBy,
    },
  };
}

const orderInclude = {
  outlet: { include: { company: true } },
  brand: true,
  items: { orderBy: { id: "asc" as const } },
  tickets: { orderBy: [{ promisedAt: "asc" as const }, { id: "asc" as const }] },
};

ordersRouter.get("/orders", route(async (req, res) => {
  const readableOutletIds = outletIdsForRoles(res, [StaffRole.ADMINISTRATOR, StaffRole.SHIFT_LEAD, StaffRole.ORDER_DESK, StaffRole.PACKER, StaffRole.HEAD_CHEF]);
  const where: Prisma.OrderWhereInput = platformAdmin(res) ? {} : { outletId: { in: readableOutletIds } };
  if (!platformAdmin(res) && readableOutletIds.length === 0) { res.json([]); return; }
  if (typeof req.query.outletId === "string" && req.query.outletId.trim()) {
    const requested = req.query.outletId.trim();
    if (!platformAdmin(res) && !readableOutletIds.includes(requested)) { res.status(404).json({ error: "Outlet not found." }); return; }
    where.outletId = requested;
  }
  if (typeof req.query.status === "string" && Object.values(OrderStatus).includes(req.query.status as OrderStatus)) {
    where.status = req.query.status as OrderStatus;
  }
  if (typeof req.query.brand === "string" && req.query.brand.trim()) {
    where.brand = { name: req.query.brand.trim() };
  }
  const orders = await db.order.findMany({
    where,
    include: orderInclude,
    orderBy: [{ promisedAt: "asc" }, { createdAt: "desc" }],
    take: 100,
  });
  res.json(orders.map(serializeOrder));
}));

ordersRouter.get("/orders/:id", route(async (req, res) => {
  const readableOutletIds = outletIdsForRoles(res, [StaffRole.ADMINISTRATOR, StaffRole.SHIFT_LEAD, StaffRole.ORDER_DESK, StaffRole.PACKER, StaffRole.HEAD_CHEF]);
  const order = await db.order.findFirst({ where: { id: req.params.id, ...(platformAdmin(res) ? {} : { outletId: { in: readableOutletIds } }) }, include: orderInclude });
  if (!order) { res.status(404).json({ error: "Order not found." }); return; }
  res.json(serializeOrder(order));
}));

ordersRouter.post("/orders", route(async (req, res) => {
  const outletId = typeof req.body?.outletId === "string" ? req.body.outletId.trim() : "";
  const brandName = typeof req.body?.brand === "string" ? req.body.brand.trim() : "";
  const sourceRaw = typeof req.body?.source === "string" ? req.body.source.trim().toUpperCase() : "DIRECT";
  const appOrderNoRaw = typeof req.body?.appOrderNo === "string" ? req.body.appOrderNo.trim() : "";
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

  if (!outletId || !brandName || !Object.values(OrderSource).includes(sourceRaw as OrderSource)) {
    res.status(400).json({ error: "Select an outlet, brand, and valid order source." }); return;
  }
  const source = sourceRaw as OrderSource;
  if ((source === OrderSource.ZOMATO || source === OrderSource.SWIGGY) && !appOrderNoRaw) {
    res.status(400).json({ error: "Enter the app order number for Zomato or Swiggy orders." }); return;
  }
  const appOrderNo = appOrderNoRaw ? appOrderNoRaw.slice(0, 64) : null;

  if (!rawItems.length || rawItems.length > 25) {
    res.status(400).json({ error: "Add between 1 and 25 items to the order." }); return;
  }

  const parsedItems: { name: string; quantity: number; isVeg: boolean; prepMinutes: number; baseName: string | null }[] = [];
  for (const item of rawItems) {
    const name = typeof item?.name === "string" ? item.name.trim() : "";
    const quantity = Number(item?.quantity ?? 1);
    const prepMinutes = Number(item?.prepMinutes ?? 15);
    const isVeg = typeof item?.isVeg === "boolean" ? item.isVeg : true;
    const baseName = typeof item?.baseName === "string" && item.baseName.trim() ? item.baseName.trim() : null;
    if (!name || name.length > 100 || !Number.isInteger(quantity) || quantity < 1 || quantity > 50 ||
        !Number.isInteger(prepMinutes) || prepMinutes < 1 || prepMinutes > 120) {
      res.status(400).json({ error: "Each item needs a name, quantity (1–50), and prep time (1–120 minutes)." }); return;
    }
    parsedItems.push({ name, quantity, isVeg, prepMinutes, baseName });
  }

  if (!platformAdmin(res) && !outletIdsFor(res).includes(outletId)) { res.status(404).json({ error: "Outlet not found." }); return; }
  const [outlet, brand] = await Promise.all([
    db.outlet.findUnique({ where: { id: outletId } }),
    db.brand.findUnique({ where: { name: brandName } }),
  ]);
  if (!outlet) { res.status(404).json({ error: "Outlet not found." }); return; }
  if (!requireRoleAtOutlet(res, outlet.id, [StaffRole.ADMINISTRATOR, StaffRole.ORDER_DESK])) return;
  if (!brand) { res.status(400).json({ error: "Select a valid brand." }); return; }
  const companyBrand = await db.companyBrand.findUnique({
    where: { companyId_brandId: { companyId: outlet.companyId, brandId: brand.id } },
  });
  if (!companyBrand) { res.status(404).json({ error: "Brand not found for this company." }); return; }

  if (appOrderNo) {
    const duplicate = await db.order.findUnique({ where: { source_appOrderNo: { source, appOrderNo } } });
    if (duplicate) {
      res.status(409).json({ error: `App order ${appOrderNo} already exists for ${source}.` }); return;
    }
  }

  // Enforce independent outlet Veg Mini sold-out protection.
  const usesVegMini = parsedItems.some(i => i.baseName === "Veg Mini");
  let vegMiniBaseId: string | null = null;
  if (usesVegMini) {
    const vegMiniBase = await db.base.findUnique({ where: { name: "Veg Mini" } });
    if (!vegMiniBase) { res.status(503).json({ error: "Shared base has not been initialized." }); return; }
    vegMiniBaseId = vegMiniBase.id;
    const status = await db.outletBaseStatus.findUnique({
      where: { outletId_baseId: { outletId: outlet.id, baseId: vegMiniBase.id } },
    });
    if (status?.soldOut) {
      res.status(409).json({ error: `Veg Mini is currently sold out at ${outlet.name}.` }); return;
    }
  }

  const maxPrep = Math.max(...parsedItems.map(i => i.prepMinutes));
  const now = new Date();
  const promisedAt = new Date(now.getTime() + maxPrep * 60_000);
  const handoverCode = randomInt(0, 10_000).toString().padStart(4, "0");
  const handoverCodeMasked = "••" + handoverCode.slice(2);
  const orderNumber = `TT-${now.getFullYear().toString().slice(-2)}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${randomInt(1000, 9999)}`;
  const createdBy = res.locals.user?.name || res.locals.user?.email || null;

  try {
    const created = await db.$transaction(async (tx) => {
      const placeholderId = `tmp-${randomInt(100000, 999999)}-${Date.now()}`;
      const order = await tx.order.create({
        data: {
          orderNumber,
          source,
          appOrderNo,
          outletId: outlet.id,
          brandId: brand.id,
          status: OrderStatus.IN_KITCHEN,
          handoverCodeHash: hashHandoverCode(placeholderId, handoverCode),
          handoverCodeMasked,
          promisedAt,
          createdBy,
        },
      });
      await tx.order.update({
        where: { id: order.id },
        data: { handoverCodeHash: hashHandoverCode(order.id, handoverCode) },
      });
      for (const item of parsedItems) {
        const station = canonicalStation(item.baseName);
        const orderItem = await tx.orderItem.create({
          data: {
            orderId: order.id,
            baseId: item.baseName === "Veg Mini" ? vegMiniBaseId : null,
            name: item.name,
            quantity: item.quantity,
            isVeg: item.isVeg,
            prepMinutes: item.prepMinutes,
            station,
          },
        });
        await tx.stationTicket.create({
          data: {
            orderId: order.id,
            orderItemId: orderItem.id,
            station,
            baseName: item.baseName || "Custom",
            dishName: item.name,
            quantity: item.quantity,
            brandName: brand.name,
            promisedAt,
          },
        });
      }
      return tx.order.findUniqueOrThrow({ where: { id: order.id }, include: orderInclude });
    });

    res.status(201).json({
      ...serializeOrder(created),
      handoverCode,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      res.status(409).json({ error: "Duplicate order number detected. Please retry." }); return;
    }
    throw error;
  }
}));

ordersRouter.post("/orders/:id/status", route(async (req, res) => {
  const nextStatus = req.body?.status;
  if (!Object.values(OrderStatus).includes(nextStatus)) {
    res.status(400).json({ error: "Provide a valid order status." }); return;
  }
  if (nextStatus === OrderStatus.PACKED) {
    res.status(400).json({ error: "Complete brand-specific item verification in Packing to mark an order packed." }); return;
  }
  if (nextStatus === OrderStatus.HANDED_OVER) {
    res.status(400).json({ error: "Verify the 4-digit handover code before releasing the bag to the rider." }); return;
  }
  const order = await db.order.findFirst({ where: { id: req.params.id, ...scopedOrderWhere(res) }, include: orderInclude });
  if (!order) { res.status(404).json({ error: "Order not found." }); return; }
  if (!requireRoleAtOutlet(res, order.outletId, [StaffRole.ADMINISTRATOR, StaffRole.SHIFT_LEAD, StaffRole.ORDER_DESK])) return;
  const allowed: Record<OrderStatus, OrderStatus[]> = {
    NEW: [OrderStatus.IN_KITCHEN],
    // Only the station-ticket readiness transaction may move an in-kitchen order to packing.
    IN_KITCHEN: [],
    READY_TO_PACK: [],
    PACKED: [],
    HANDED_OVER: [],
  };
  if (!allowed[order.status].includes(nextStatus)) {
    res.status(400).json({ error: `Cannot change order from ${order.status} to ${nextStatus}.` }); return;
  }
  const updated = await db.order.update({
    where: { id: order.id },
    data: {
      status: nextStatus,
      ...(nextStatus === OrderStatus.READY_TO_PACK && !order.readyAt ? { readyAt: new Date() } : {}),
    },
    include: orderInclude,
  });
  res.json(serializeOrder(updated));
}));

ordersRouter.get("/kitchen/tickets", route(async (req, res) => {
  const ticketReadRoles = [StaffRole.ADMINISTRATOR, StaffRole.STATION, StaffRole.HEAD_CHEF];
  const readableOutletIds = outletIdsForRoles(res, ticketReadRoles);
  const where: Prisma.StationTicketWhereInput = platformAdmin(res) ? {} : { order: { outletId: { in: readableOutletIds } } };
  if (!platformAdmin(res) && readableOutletIds.length === 0) { res.json([]); return; }
  if (typeof req.query.station === "string" && req.query.station.trim()) {
    where.station = req.query.station.trim();
  }
  if (!platformAdmin(res) && (res.locals.staffAccess || []).some((x: StaffAccess) => x.role === StaffRole.STATION)) {
    const assignedStations = stationNamesFor(res);
    if (assignedStations.length === 0) { res.json([]); return; }
    where.station = { in: assignedStations };
  }
  if (req.query.includeReady !== "true") {
    where.ready = false;
  }
  const tickets = await db.stationTicket.findMany({
    where,
    include: {
      order: { select: { id: true, orderNumber: true, source: true, appOrderNo: true, status: true, outlet: { select: { name: true } } } },
    },
    orderBy: [{ ready: "asc" }, { promisedAt: "asc" }, { createdAt: "asc" }],
    take: 200,
  });
  res.json(tickets.map(t => ({
    ...t,
    ...computePromise(t.promisedAt, t.order.status),
  })));
}));

ordersRouter.post("/kitchen/tickets/:id/ready", route(async (req, res) => {
  const readyOutletIds = outletIdsForRoles(res, [StaffRole.ADMINISTRATOR, StaffRole.STATION]);
  const result = await db.$transaction(async (tx) => {
    const ticket = await tx.stationTicket.findFirst({ where: { id: req.params.id, ...(platformAdmin(res) ? {} : { order: { outletId: { in: readyOutletIds } } }), ...((!platformAdmin(res) && (res.locals.staffAccess || []).some((x: StaffAccess) => x.role === StaffRole.STATION)) ? { station: { in: stationNamesFor(res) } } : {}) } });
    if (!ticket) return { missing: true as const };
    if (!ticket.ready) {
      await tx.stationTicket.update({
        where: { id: ticket.id },
        data: { ready: true, readyAt: new Date() },
      });
    }
    const remaining = await tx.stationTicket.count({ where: { orderId: ticket.orderId, ready: false } });
    let orderStatus: OrderStatus | undefined;
    if (remaining === 0) {
      const order = await tx.order.findUnique({ where: { id: ticket.orderId }, select: { status: true, readyAt: true } });
      if (order && order.status === OrderStatus.IN_KITCHEN) {
        const updated = await tx.order.update({
          where: { id: ticket.orderId },
          data: { status: OrderStatus.READY_TO_PACK, readyAt: order.readyAt ?? new Date() },
          select: { status: true },
        });
        orderStatus = updated.status;
      }
    }
    return { missing: false as const, ticketId: ticket.id, orderId: ticket.orderId, remainingTickets: remaining, orderStatus };
  });
  if (result.missing) { res.status(404).json({ error: "Station ticket not found." }); return; }
  res.json(result);
}));

ordersRouter.post("/orders/:id/pack-item", route(async (req, res) => {
  const itemId = typeof req.body?.itemId === "string" ? req.body.itemId.trim() : "";
  const orderNumber = typeof req.body?.orderNumber === "string" ? req.body.orderNumber.trim() : "";
  const brandName = typeof req.body?.brandName === "string" ? req.body.brandName.trim() : "";

  if (!itemId || !orderNumber || !brandName) {
    res.status(400).json({ error: "Confirm the order number, brand label, and item before packing." }); return;
  }

  const order = await db.order.findFirst({ where: { id: req.params.id, ...scopedOrderWhere(res) }, include: orderInclude });
  if (!order) { res.status(404).json({ error: "Order not found." }); return; }
  if (!requireRoleAtOutlet(res, order.outletId, [StaffRole.ADMINISTRATOR, StaffRole.PACKER])) return;
  if (order.status !== OrderStatus.READY_TO_PACK) {
    res.status(400).json({ error: "Order must be ready to pack before verifying items." }); return;
  }
  if (orderNumber.toUpperCase() !== order.orderNumber.toUpperCase()) {
    res.status(400).json({ error: `Wrong order number. Expected ${order.orderNumber}.` }); return;
  }
  if (brandName !== order.brand.name) {
    res.status(400).json({ error: `Wrong brand label. This order belongs to ${order.brand.name}.` }); return;
  }
  const item = order.items.find(i => i.id === itemId);
  if (!item) {
    res.status(400).json({ error: "Selected item does not belong to this order." }); return;
  }

  const packer = res.locals.user?.name || res.locals.user?.email || "Operator";
  const updated = await db.$transaction(async (tx) => {
    if (!item.packed) {
      await tx.orderItem.update({ where: { id: item.id }, data: { packed: true, packedAt: new Date() } });
    }
    const unpacked = await tx.orderItem.count({ where: { orderId: order.id, packed: false } });
    if (unpacked === 0) {
      await tx.order.update({
        where: { id: order.id },
        data: { status: OrderStatus.PACKED, packedAt: new Date(), packedBy: packer },
      });
    }
    return tx.order.findUniqueOrThrow({ where: { id: order.id }, include: orderInclude });
  });
  res.json(serializeOrder(updated));
}));

ordersRouter.post("/orders/:id/handover", route(async (req, res) => {
  const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";
  if (!/^\d{4}$/.test(code)) {
    res.status(400).json({ error: "Enter the 4-digit handover code." }); return;
  }
  const accessOrder = await db.order.findFirst({ where: { id: req.params.id, ...scopedOrderWhere(res) }, select: { outletId: true } });
  if (!accessOrder) { res.status(404).json({ error: "Order not found." }); return; }
  if (!requireRoleAtOutlet(res, accessOrder.outletId, [StaffRole.ADMINISTRATOR, StaffRole.SHIFT_LEAD, StaffRole.PACKER])) return;
  const outcome = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${req.params.id} FOR UPDATE`;
    const order = await tx.order.findFirst({ where: { id: req.params.id, ...scopedOrderWhere(res) }, include: orderInclude });
    if (!order) return { kind: "missing" as const };
    if (order.status === OrderStatus.HANDED_OVER) return { kind: "already" as const };
    if (order.status !== OrderStatus.PACKED) return { kind: "not-packed" as const };
    if (order.handoverLocked) return { kind: "locked" as const };

    const expected = order.handoverCodeHash;
    const actual = hashHandoverCode(order.id, code);
    if (!verifyHandoverCode(expected, actual)) {
      const attempts = order.handoverAttempts + 1;
      const locked = attempts >= 3;
      await tx.order.update({
        where: { id: order.id },
        data: { handoverAttempts: attempts, handoverLocked: locked },
      });
      return { kind: locked ? "just-locked" as const : "wrong" as const, attempts, remainingAttempts: Math.max(0, 3 - attempts) };
    }

    const now = new Date();
    const readyToHandoverSec = order.readyAt ? Math.max(0, Math.round((now.getTime() - order.readyAt.getTime()) / 1000)) : null;
    const updated = await tx.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.HANDED_OVER,
        handedOverAt: now,
        readyToHandoverSec,
      },
      include: orderInclude,
    });
    return { kind: "ok" as const, order: updated };
  });

  if (outcome.kind === "missing") { res.status(404).json({ error: "Order not found." }); return; }
  if (outcome.kind === "already") { res.status(409).json({ error: "This order has already been handed over." }); return; }
  if (outcome.kind === "not-packed") { res.status(400).json({ error: "Order must be fully packed before rider handover." }); return; }
  if (outcome.kind === "locked" || outcome.kind === "just-locked") {
    res.status(423).json({
      error: "Handover locked after 3 failed attempts. Shift Lead review required before releasing this bag.",
      code: "HANDOVER_LOCKED",
    });
    return;
  }
  if (outcome.kind === "wrong") {
    res.status(403).json({
      error: `Incorrect handover code. ${outcome.remainingAttempts} attempt(s) remaining before lock.`,
      remainingAttempts: outcome.remainingAttempts,
    });
    return;
  }
  if (outcome.kind !== "ok" || !outcome.order) {
    res.status(500).json({ error: "Unable to complete handover." }); return;
  }
  res.json(serializeOrder(outcome.order));
}));
