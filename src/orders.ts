import { Router, Request, Response, RequestHandler } from "express";
import { OrderSource, OrderStatus, Prisma } from "@prisma/client";
import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { db, txOptions } from "./db";
import { assertCompanyScope, assertOutletScope, getSessionUser, requireRoles, ROLE_GROUPS } from "./permissions";
import { emitOrderEvent } from "./realtime";
import { enqueueOpsJob, scheduleD32Reminders } from "./queue";
import { evaluateHappyHourDiscount } from "./happyHour";

export const ordersRouter = Router();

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
  const user = getSessionUser(res);
  if (!user.companyId && !user.singleCompany) { res.json([]); return; }
  const where: Prisma.OrderWhereInput = {
    ...(user.companyId ? { companyId: user.companyId } : {}),
    ...(user.outletId ? { outletId: user.outletId } : {}),
  };
  if (typeof req.query.outletId === "string" && req.query.outletId.trim()) {
    const requestedOutletId = req.query.outletId.trim();
    const outlet = await db.outlet.findUnique({ where: { id: requestedOutletId }, select: { id: true, companyId: true } });
    if (!outlet || !assertCompanyScope(user, outlet.companyId) || !assertOutletScope(user, outlet.id)) {
      res.status(404).json({ error: "Outlet not found." }); return;
    }
    where.outletId = requestedOutletId;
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
  const user = getSessionUser(res);
  const order = await db.order.findUnique({ where: { id: req.params.id }, include: orderInclude });
  if (!order || !assertCompanyScope(user, order.companyId ?? order.outlet.companyId) || !assertOutletScope(user, order.outletId)) {
    res.status(404).json({ error: "Order not found." }); return;
  }
  res.json(serializeOrder(order));
}));

ordersRouter.post("/orders", requireRoles(...ROLE_GROUPS.orderDesk), route(async (req, res) => {
  const user = getSessionUser(res);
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

  // Workstream 3: Support optional app-provided 4-digit handover code on Zomato/Swiggy orders.
  let appProvidedCode: string | null = null;
  if ((source === OrderSource.ZOMATO || source === OrderSource.SWIGGY) && req.body?.handoverCode !== undefined && req.body?.handoverCode !== null && req.body?.handoverCode !== "") {
    const rawCode = typeof req.body.handoverCode === "string" ? req.body.handoverCode.trim() : "";
    if (!/^\d{4}$/.test(rawCode)) {
      res.status(400).json({ error: "App-provided handover code must be exactly 4 digits." }); return;
    }
    appProvidedCode = rawCode;
  }

  if (!rawItems.length || rawItems.length > 25) {
    res.status(400).json({ error: "Add between 1 and 25 items to the order." }); return;
  }

  const parsedItems: { dishId: string | null; name: string; quantity: number; isVeg: boolean; prepMinutes: number; baseName: string | null }[] = [];
  for (const item of rawItems) {
    const dishId = typeof item?.dishId === "string" && item.dishId.trim() ? item.dishId.trim() : null;
    const name = typeof item?.name === "string" ? item.name.trim() : "";
    const quantity = Number(item?.quantity ?? 1);
    const prepMinutes = Number(item?.prepMinutes ?? 15);
    if (item?.isVeg !== undefined && typeof item.isVeg !== "boolean") {
      res.status(400).json({ error: "Each item's isVeg value must be a boolean." }); return;
    }
    const isVeg = item?.isVeg === undefined ? true : item.isVeg;
    const baseName = typeof item?.baseName === "string" && item.baseName.trim() ? item.baseName.trim() : null;
    if (!name || name.length > 100 || !Number.isInteger(quantity) || quantity < 1 || quantity > 50 ||
        !Number.isInteger(prepMinutes) || prepMinutes < 1 || prepMinutes > 120) {
      res.status(400).json({ error: "Each item needs a name, quantity (1–50), and prep time (1–120 minutes)." }); return;
    }
    parsedItems.push({ dishId, name, quantity, isVeg, prepMinutes, baseName });
  }

  const [outlet, brand] = await Promise.all([
    db.outlet.findUnique({ where: { id: outletId } }),
    db.brand.findUnique({ where: { name: brandName } }),
  ]);
  if (!outlet || !assertCompanyScope(user, outlet.companyId) || !assertOutletScope(user, outlet.id)) {
    res.status(404).json({ error: "Outlet not found." }); return;
  }
  if (!brand) { res.status(400).json({ error: "Select a valid brand." }); return; }

  // R2: Reject orders for a brand that has been stopped for the day at this outlet.
  const brandStop = await db.brandOutletStatus.findUnique({
    where: { outletId_brandId: { outletId: outlet.id, brandId: brand.id } },
  });
  if (brandStop?.stopped) {
    res.status(409).json({ error: `${brand.name} is stopped for the day at ${outlet.name}.` }); return;
  }

  if (appOrderNo) {
    const duplicate = await db.order.findUnique({ where: { source_appOrderNo: { source, appOrderNo } } });
    if (duplicate) {
      res.status(409).json({ error: `App order ${appOrderNo} already exists for ${source}.` }); return;
    }
  }

  // R12: Compute authoritative server-side totals from catalog dishes (never trust client totals or prices)
  // and collect all linked shared bases for transactional outlet-wide sold-out validation.
  let subtotalPaise = 0;
  const pricedItems: { dishId: string | null; linePaise: number }[] = [];
  const requestedBaseIds = new Set<string>();
  const itemBaseIdByIndex = new Map<number, string>();
  const explicitBaseNames = [...new Set(parsedItems.map(i => i.baseName).filter((n): n is string => Boolean(n)))];
  const explicitBaseRows = explicitBaseNames.length
    ? await db.base.findMany({ where: { name: { in: explicitBaseNames } }, select: { id: true, name: true } })
    : [];
  const baseByName = new Map(explicitBaseRows.map(b => [b.name, b.id]));
  const hasVegMini = parsedItems.some(i => i.baseName === "Veg Mini");
  if (hasVegMini && !baseByName.has("Veg Mini")) {
    res.status(503).json({ error: "Shared base has not been initialized." }); return;
  }

  for (let idx = 0; idx < parsedItems.length; idx++) {
    const item = parsedItems[idx];
    const explicitId = item.baseName ? baseByName.get(item.baseName) : undefined;
    if (explicitId) {
      requestedBaseIds.add(explicitId);
      itemBaseIdByIndex.set(idx, explicitId);
    }
    if (!item.dishId) continue;
    const dish = await db.dish.findUnique({
      where: { id: item.dishId },
      include: {
        outletPrices: { where: { outletId: outlet.id } },
        bases: { select: { baseId: true } },
      },
    });
    if (!dish || !dish.active || dish.brandId !== brand.id || (dish.companyId && !assertCompanyScope(user, dish.companyId))) {
      res.status(404).json({ error: "Dish not found." }); return;
    }
    for (const dbLink of dish.bases) {
      requestedBaseIds.add(dbLink.baseId);
      if (!itemBaseIdByIndex.has(idx)) itemBaseIdByIndex.set(idx, dbLink.baseId);
    }
    const unitPaise = (source === OrderSource.ZOMATO || source === OrderSource.SWIGGY)
      ? (dish.outletPrices[0]?.appPricePaise ?? dish.appPricePaise ?? dish.sitePricePaise ?? 0)
      : (dish.outletPrices[0]?.sitePricePaise ?? dish.sitePricePaise ?? dish.appPricePaise ?? 0);
    const linePaise = Math.max(0, unitPaise) * item.quantity;
    subtotalPaise += linePaise;
    pricedItems.push({ dishId: item.dishId, linePaise });
  }
  const now = new Date();
  let discountPaise = 0;
  let happyHourRuleId: string | null = null;
  let happyHourName: string | null = null;
  if (process.env.ENABLE_HAPPY_HOUR === "true" && subtotalPaise > 0) {
    const activeRules = await db.happyHourRule.findMany({
      where: { companyId: outlet.companyId, active: true },
    });
    const hh = evaluateHappyHourDiscount(activeRules, {
      at: now,
      outletId: outlet.id,
      brandId: brand.id,
      items: pricedItems,
    });
    discountPaise = hh.discountPaise;
    happyHourRuleId = hh.ruleId;
    happyHourName = hh.ruleName;
  }
  const taxPaise = 0;
  const totalPaise = Math.max(0, subtotalPaise - discountPaise) + taxPaise;
  const sortedBaseIds = [...requestedBaseIds].sort();

  const maxPrep = Math.max(...parsedItems.map(i => i.prepMinutes));
  let appPromisedAt: Date | null = null;
  if ((source === OrderSource.ZOMATO || source === OrderSource.SWIGGY) &&
      req.body?.appPromisedAt !== undefined && req.body?.appPromisedAt !== null && req.body?.appPromisedAt !== "") {
    if (typeof req.body.appPromisedAt !== "string") {
      res.status(400).json({ error: "appPromisedAt must be a valid date-time string." }); return;
    }
    const parsed = new Date(req.body.appPromisedAt);
    if (Number.isNaN(parsed.getTime())) {
      res.status(400).json({ error: "appPromisedAt must be a valid date-time string." }); return;
    }
    appPromisedAt = parsed;
  }
  // R11: Own-site/direct/phone orders add +3 minutes buffer; delivery-app orders use appPromisedAt when supplied.
  const bufferMinutes = (source === OrderSource.DIRECT || source === OrderSource.PHONE) ? 3 : 0;
  const promisedAt = appPromisedAt ?? new Date(now.getTime() + (maxPrep + bufferMinutes) * 60_000);
  const handoverCode = appProvidedCode ?? randomInt(0, 10_000).toString().padStart(4, "0");
  const handoverCodeMasked = "••" + handoverCode.slice(2);
  const orderNumber = `TT-${now.getFullYear().toString().slice(-2)}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${randomBytes(3).toString("hex").toUpperCase()}`;
  const createdBy = user.name || user.email || null;

  let soldOutBaseName: string | null = null;
  try {
    const created = await db.$transaction(async (tx) => {
      // Concurrency-safe outlet-wide sold-out guard:
      // Lock every referenced OutletBaseStatus row in sorted baseId order FOR UPDATE
      // so concurrent sold-out toggles and simultaneous orders are strictly serialized.
      if (sortedBaseIds.length > 0) {
        const baseRecords = await tx.base.findMany({
          where: { id: { in: sortedBaseIds } },
          select: { id: true, name: true },
        });
        const baseNameMap = new Map(baseRecords.map(b => [b.id, b.name]));
        for (const baseId of sortedBaseIds) {
          await tx.$executeRaw`
            INSERT INTO "OutletBaseStatus" ("outletId", "baseId", "soldOut")
            VALUES (${outlet.id}, ${baseId}, false)
            ON CONFLICT ("outletId", "baseId") DO NOTHING
          `;
          const lockedRows = await tx.$queryRaw<{ soldOut: boolean }[]>`
            SELECT "soldOut" FROM "OutletBaseStatus"
            WHERE "outletId" = ${outlet.id} AND "baseId" = ${baseId}
            FOR UPDATE
          `;
          if (lockedRows[0]?.soldOut) {
            soldOutBaseName = baseNameMap.get(baseId) ?? "Shared base";
            throw new Error("BASE_SOLD_OUT");
          }
        }
      }

      const placeholderId = `tmp-${randomInt(100000, 999999)}-${Date.now()}`;
      const order = await tx.order.create({
        data: {
          orderNumber,
          source,
          appOrderNo,
          companyId: outlet.companyId,
          outletId: outlet.id,
          brandId: brand.id,
          status: OrderStatus.IN_KITCHEN,
          subtotalPaise,
          discountPaise,
          taxPaise,
          totalPaise,
          happyHourRuleId,
          happyHourName,
          handoverCodeHash: hashHandoverCode(placeholderId, handoverCode),
          handoverCodeMasked,
          appPromisedAt,
          promisedAt,
          createdBy,
        },
      });
      await tx.order.update({
        where: { id: order.id },
        data: { handoverCodeHash: hashHandoverCode(order.id, handoverCode) },
      });
      for (let idx = 0; idx < parsedItems.length; idx++) {
        const item = parsedItems[idx];
        const station = canonicalStation(item.baseName);
        const orderItem = await tx.orderItem.create({
          data: {
            orderId: order.id,
            baseId: itemBaseIdByIndex.get(idx) ?? null,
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
    }, txOptions);

    const stations = [...new Set(created.tickets.map(t => t.station))];
    emitOrderEvent("order:updated", outlet.companyId, {
      orderId: created.id,
      status: created.status,
      outletId: outlet.id,
      stations,
    });
    for (const ticket of created.tickets) {
      emitOrderEvent("ticket:updated", outlet.companyId, {
        ticketId: ticket.id,
        orderId: created.id,
        station: ticket.station,
        outletId: outlet.id,
        orderStatus: created.status,
        ready: ticket.ready,
      });
    }
    res.status(201).json({
      ...serializeOrder(created),
      handoverCode,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "BASE_SOLD_OUT") {
      res.status(409).json({ error: `${soldOutBaseName ?? "Shared base"} is currently sold out at ${outlet.name}.` }); return;
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      res.status(409).json({ error: "Duplicate order number detected. Please retry." }); return;
    }
    throw error;
  }
}));

ordersRouter.post("/orders/:id/status", requireRoles(...ROLE_GROUPS.kitchen), route(async (req, res) => {
  const user = getSessionUser(res);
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
  const order = await db.order.findUnique({ where: { id: req.params.id }, include: orderInclude });
  if (!order || !assertCompanyScope(user, order.companyId ?? order.outlet.companyId) || !assertOutletScope(user, order.outletId)) {
    res.status(404).json({ error: "Order not found." }); return;
  }
  if (order.lateDecision === "CANCELLED") {
    res.status(409).json({ error: "Cannot change status of a cancelled order." }); return;
  }
  const allowed: Record<OrderStatus, OrderStatus[]> = {
    NEW: [OrderStatus.IN_KITCHEN],
    IN_KITCHEN: [OrderStatus.READY_TO_PACK],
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
  emitOrderEvent("order:updated", order.companyId ?? order.outlet.companyId, { orderId: updated.id, status: updated.status, outletId: updated.outletId });
  res.json(serializeOrder(updated));
}));

ordersRouter.get("/kitchen/tickets", requireRoles(...ROLE_GROUPS.kitchen), route(async (req, res) => {
  const user = getSessionUser(res);
  if (!user.companyId && !user.singleCompany) { res.json([]); return; }
  const where: Prisma.StationTicketWhereInput = {
    ...(user.companyId || user.outletId
      ? { order: { ...(user.companyId ? { companyId: user.companyId } : {}), ...(user.outletId ? { outletId: user.outletId } : {}) } }
      : {}),
  };
  if (user.role === "STATION" && user.assignedStation) {
    where.station = user.assignedStation;
  } else if (typeof req.query.station === "string" && req.query.station.trim()) {
    where.station = req.query.station.trim();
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

ordersRouter.post("/kitchen/tickets/:id/ready", requireRoles(...ROLE_GROUPS.kitchen), route(async (req, res) => {
  const user = getSessionUser(res);
  const result = await db.$transaction(async (tx) => {
    const ticket = await tx.stationTicket.findUnique({ where: { id: req.params.id }, include: { order: { include: { outlet: true } } } });
    if (!ticket || !assertCompanyScope(user, ticket.order.companyId ?? ticket.order.outlet.companyId) || !assertOutletScope(user, ticket.order.outletId)) {
      return { missing: true as const };
    }
    if (ticket.order.lateDecision === "CANCELLED") {
      return { cancelled: true as const };
    }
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
    return {
      missing: false as const,
      companyId: ticket.order.companyId ?? ticket.order.outlet.companyId,
      outletId: ticket.order.outletId,
      station: ticket.station,
      ticketId: ticket.id,
      orderId: ticket.orderId,
      remainingTickets: remaining,
      orderStatus,
    };
  }, txOptions);
  if (result.missing) { res.status(404).json({ error: "Station ticket not found." }); return; }
  if ("cancelled" in result && result.cancelled) { res.status(409).json({ error: "Cannot mark a ticket ready for a cancelled order." }); return; }
  emitOrderEvent("ticket:updated", result.companyId, {
    ticketId: result.ticketId,
    orderId: result.orderId,
    station: result.station,
    outletId: result.outletId,
    orderStatus: result.orderStatus,
    ready: true,
  });
  let remindersScheduled: boolean | undefined;
  let remindersReason: string | undefined;
  if (result.orderStatus === OrderStatus.READY_TO_PACK) {
    const scheduled = await scheduleD32Reminders(result.orderId, result.companyId, result.outletId);
    remindersScheduled = scheduled.scheduled;
    remindersReason = scheduled.reason;
  }
  res.json({
    ticketId: result.ticketId,
    orderId: result.orderId,
    remainingTickets: result.remainingTickets,
    orderStatus: result.orderStatus,
    ...(remindersScheduled !== undefined ? { remindersScheduled } : {}),
    ...(remindersReason ? { remindersReason } : {}),
  });
}));

ordersRouter.post("/orders/:id/pack-item", requireRoles(...ROLE_GROUPS.packing), route(async (req, res) => {
  const user = getSessionUser(res);
  const itemId = typeof req.body?.itemId === "string" ? req.body.itemId.trim() : "";
  const orderNumber = typeof req.body?.orderNumber === "string" ? req.body.orderNumber.trim() : "";
  const brandName = typeof req.body?.brandName === "string" ? req.body.brandName.trim() : "";

  if (!itemId || !orderNumber || !brandName) {
    res.status(400).json({ error: "Confirm the order number, brand label, and item before packing." }); return;
  }

  const packer = user.name || user.email || "Operator";
  const outcome = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${req.params.id} FOR UPDATE`;
    const order = await tx.order.findUnique({ where: { id: req.params.id }, include: orderInclude });
    if (!order || !assertCompanyScope(user, order.companyId ?? order.outlet.companyId) || !assertOutletScope(user, order.outletId)) {
      return { kind: "missing" as const };
    }
    if (order.lateDecision === "CANCELLED") {
      return { kind: "cancelled" as const };
    }
    if (order.status !== OrderStatus.READY_TO_PACK) {
      return { kind: "not-ready" as const };
    }
    if (orderNumber.toUpperCase() !== order.orderNumber.toUpperCase()) {
      return { kind: "wrong-order" as const, expected: order.orderNumber };
    }
    if (brandName !== order.brand.name) {
      return { kind: "wrong-brand" as const, expected: order.brand.name };
    }
    const item = order.items.find(i => i.id === itemId);
    if (!item) {
      return { kind: "wrong-item" as const };
    }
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
    const updated = await tx.order.findUniqueOrThrow({ where: { id: order.id }, include: orderInclude });
    return { kind: "ok" as const, companyId: order.companyId ?? order.outlet.companyId, updated };
  }, txOptions);

  if (outcome.kind === "missing") { res.status(404).json({ error: "Order not found." }); return; }
  if (outcome.kind === "cancelled") { res.status(409).json({ error: "Cannot pack items for a cancelled order." }); return; }
  if (outcome.kind === "not-ready") { res.status(400).json({ error: "Order must be ready to pack before verifying items." }); return; }
  if (outcome.kind === "wrong-order") { res.status(400).json({ error: `Wrong order number. Expected ${outcome.expected}.` }); return; }
  if (outcome.kind === "wrong-brand") { res.status(400).json({ error: `Wrong brand label. This order belongs to ${outcome.expected}.` }); return; }
  if (outcome.kind === "wrong-item") { res.status(400).json({ error: "Selected item does not belong to this order." }); return; }
  emitOrderEvent("order:updated", outcome.companyId, { orderId: outcome.updated.id, status: outcome.updated.status, outletId: outcome.updated.outletId });
  res.json(serializeOrder(outcome.updated));
}));

ordersRouter.post("/orders/:id/handover", requireRoles(...ROLE_GROUPS.handover), route(async (req, res) => {
  const user = getSessionUser(res);
  const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";
  if (!/^\d{4}$/.test(code)) {
    res.status(400).json({ error: "Enter the 4-digit handover code." }); return;
  }
  const outcome = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${req.params.id} FOR UPDATE`;
    const order = await tx.order.findUnique({ where: { id: req.params.id }, include: orderInclude });
    if (!order || !assertCompanyScope(user, order.companyId ?? order.outlet.companyId) || !assertOutletScope(user, order.outletId)) {
      return { kind: "missing" as const };
    }
    if (order.status === OrderStatus.HANDED_OVER) return { kind: "already" as const };
    if (order.lateDecision === "CANCELLED") return { kind: "cancelled" as const };
    if (order.status !== OrderStatus.PACKED) return { kind: "not-packed" as const };
    if (order.handoverLocked) return { kind: "locked" as const };

    const expected = order.handoverCodeHash;
    const actual = hashHandoverCode(order.id, code);
    if (!verifyHandoverCode(expected, actual)) {
      const attempts = order.handoverAttempts + 1;
      const locked = attempts >= 3;
      const now = new Date();
      await tx.order.update({
        where: { id: order.id },
        data: { handoverAttempts: attempts, handoverLocked: locked },
      });
      let auditEventId: string | null = null;
      if (locked) {
        const ev = await tx.orderAuditEvent.create({
          data: {
            orderId: order.id,
            actor: user.name || user.email,
            actorRole: user.role,
            action: "HANDOVER_LOCKED",
            reason: "Handover locked after 3 failed verification attempts.",
            metadata: {
              attempts,
              outletId: order.outletId,
              orderNumber: order.orderNumber,
              lockedAt: now.toISOString(),
            },
          },
        });
        auditEventId = ev.id;
      }
      return {
        kind: locked ? "just-locked" as const : "wrong" as const,
        companyId: order.companyId ?? order.outlet.companyId,
        outletId: order.outletId,
        orderNumber: order.orderNumber,
        orderId: order.id,
        auditEventId,
        attempts,
        remainingAttempts: Math.max(0, 3 - attempts),
      };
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
  }, txOptions);

  if (outcome.kind === "missing") { res.status(404).json({ error: "Order not found." }); return; }
  if (outcome.kind === "already") { res.status(409).json({ error: "This order has already been handed over." }); return; }
  if (outcome.kind === "cancelled") { res.status(409).json({ error: "Cannot hand over a cancelled order." }); return; }
  if (outcome.kind === "not-packed") { res.status(400).json({ error: "Order must be fully packed before rider handover." }); return; }
  if (outcome.kind === "locked" || outcome.kind === "just-locked") {
    if (outcome.kind === "just-locked") {
      const alertPayload = {
        orderId: outcome.orderId,
        orderNumber: outcome.orderNumber,
        outletId: outcome.outletId,
        attempts: outcome.attempts,
        auditEventId: outcome.auditEventId,
      };
      emitOrderEvent("handover:locked", outcome.companyId, alertPayload);
      void enqueueOpsJob(
        { kind: "ops.notify", event: "handover:locked", companyId: outcome.companyId, payload: alertPayload },
        { jobId: `lock-alert-${outcome.orderId}-${outcome.auditEventId ?? outcome.attempts}` }
      );
    }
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
  emitOrderEvent("order:updated", outcome.order.companyId ?? outcome.order.outlet.companyId, { orderId: outcome.order.id, status: outcome.order.status, outletId: outcome.order.outletId });
  res.json(serializeOrder(outcome.order));
}));

// R19 / D-32 — Shift Lead & Admin audit event endpoint (strictly scoped by company and outlet).
ordersRouter.get("/orders/:id/audit-events", requireRoles(...ROLE_GROUPS.shiftLeadOnly), route(async (req, res) => {
  const user = getSessionUser(res);
  const order = await db.order.findUnique({
    where: { id: req.params.id },
    include: { outlet: true, auditEvents: { orderBy: { createdAt: "desc" }, take: 50 } },
  });
  if (!order || !assertCompanyScope(user, order.companyId ?? order.outlet.companyId) || !assertOutletScope(user, order.outletId)) {
    res.status(404).json({ error: "Order not found." }); return;
  }
  res.json({ orderId: order.id, orderNumber: order.orderNumber, handoverLocked: order.handoverLocked, auditEvents: order.auditEvents });
}));

// Order cancellation rule: requires a non-empty note, preserves order & audit history, prevents repeats & post-handover cancels.
ordersRouter.post("/orders/:id/cancel", requireRoles(...ROLE_GROUPS.shiftLeadOnly), route(async (req, res) => {
  const user = getSessionUser(res);
  const note = typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 300) : "";
  if (note.length < 3) {
    res.status(400).json({ error: "A cancellation note of at least 3 characters is required." }); return;
  }
  const actorName = user.name || user.email;
  const now = new Date();
  const outcome = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${req.params.id} FOR UPDATE`;
    const order = await tx.order.findUnique({ where: { id: req.params.id }, include: { outlet: true } });
    if (!order || !assertCompanyScope(user, order.companyId ?? order.outlet.companyId) || !assertOutletScope(user, order.outletId)) {
      return { kind: "missing" as const };
    }
    if (order.status === OrderStatus.HANDED_OVER || order.handedOverAt) {
      return { kind: "handed-over" as const };
    }
    const existingCancel = order.lateDecision === "CANCELLED" || Boolean(
      await tx.orderAuditEvent.findFirst({ where: { orderId: order.id, action: "ORDER_CANCELLED" }, select: { id: true } })
    );
    if (existingCancel) {
      return { kind: "already-cancelled" as const };
    }
    await tx.order.update({
      where: { id: order.id },
      data: {
        lateDecision: "CANCELLED",
        lateDecisionBy: actorName,
        lateDecisionAt: now,
        lateDecisionReason: note,
      },
    });
    const event = await tx.orderAuditEvent.create({
      data: {
        orderId: order.id,
        actor: actorName,
        actorRole: user.role,
        action: "ORDER_CANCELLED",
        reason: note,
        metadata: {
          previousStatus: order.status,
          outletId: order.outletId,
          orderNumber: order.orderNumber,
          cancelledAt: now.toISOString(),
        },
      },
    });
    return {
      kind: "ok" as const,
      companyId: order.companyId ?? order.outlet.companyId,
      outletId: order.outletId,
      orderId: order.id,
      orderNumber: order.orderNumber,
      auditEventId: event.id,
    };
  }, txOptions);

  if (outcome.kind === "missing") { res.status(404).json({ error: "Order not found." }); return; }
  if (outcome.kind === "handed-over") { res.status(409).json({ error: "Cannot cancel an order that has already been handed over." }); return; }
  if (outcome.kind === "already-cancelled") { res.status(409).json({ error: "This order has already been cancelled." }); return; }

  emitOrderEvent("order:updated", outcome.companyId, { orderId: outcome.orderId, outletId: outcome.outletId, cancelled: true });
  res.json({
    orderId: outcome.orderId,
    orderNumber: outcome.orderNumber,
    cancelled: true,
    cancelledBy: actorName,
    cancelledAt: now,
    note,
    auditEventId: outcome.auditEventId,
  });
}));

// D-32 — Late-rider workflow: 15-min re-heat flag & 30-min Shift Lead decision with audit trail (never auto-executes).
const ALLOWED_LATE_DECISIONS = ["HOLD", "REMAKE_APPROVED", "DISCARD_APPROVED", "RELEASE_CONFIRMED"];

ordersRouter.get("/orders/:id/delay-status", route(async (req, res) => {
  const user = getSessionUser(res);
  const order = await db.order.findUnique({
    where: { id: req.params.id },
    include: { outlet: true, auditEvents: { orderBy: { createdAt: "desc" }, take: 20 } },
  });
  if (!order || !assertCompanyScope(user, order.companyId ?? order.outlet.companyId) || !assertOutletScope(user, order.outletId)) {
    res.status(404).json({ error: "Order not found." }); return;
  }
  const refTime = order.readyAt ?? order.packedAt;
  const isCancelled = order.lateDecision === "CANCELLED";
  const elapsedMinutes = (!isCancelled && order.status !== OrderStatus.HANDED_OVER && refTime)
    ? Math.max(0, Math.floor((Date.now() - refTime.getTime()) / 60_000))
    : 0;
  res.json({
    orderId: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    cancelled: isCancelled,
    elapsedMinutesSinceReady: elapsedMinutes,
    needsReheat: !isCancelled && order.status !== OrderStatus.HANDED_OVER && elapsedMinutes >= 15,
    needsShiftLeadDecision: !isCancelled && order.status !== OrderStatus.HANDED_OVER && elapsedMinutes >= 30,
    reheatMarkedAt: order.reheatMarkedAt,
    lateDecision: order.lateDecision,
    lateDecisionBy: order.lateDecisionBy,
    lateDecisionAt: order.lateDecisionAt,
    lateDecisionReason: order.lateDecisionReason,
    auditEvents: order.auditEvents,
  });
}));

ordersRouter.post("/orders/:id/reheat", requireRoles(...ROLE_GROUPS.packing), route(async (req, res) => {
  const user = getSessionUser(res);
  const note = typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 200) : null;
  const now = new Date();
  const outcome = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${req.params.id} FOR UPDATE`;
    const order = await tx.order.findUnique({ where: { id: req.params.id }, include: { outlet: true } });
    if (!order || !assertCompanyScope(user, order.companyId ?? order.outlet.companyId) || !assertOutletScope(user, order.outletId)) {
      return { kind: "missing" as const };
    }
    if (order.status === OrderStatus.HANDED_OVER) {
      return { kind: "handed-over" as const };
    }
    if (order.lateDecision === "CANCELLED") {
      return { kind: "cancelled" as const };
    }
    const refTime = order.readyAt ?? order.packedAt;
    const elapsedMinutes = refTime ? Math.floor((now.getTime() - refTime.getTime()) / 60_000) : 0;
    if (elapsedMinutes < 15) {
      return { kind: "too-early" as const, elapsedMinutes };
    }
    const o = await tx.order.update({ where: { id: order.id }, data: { reheatMarkedAt: now } });
    await tx.orderAuditEvent.create({
      data: {
        orderId: order.id,
        action: "D32_REHEAT_MARKED",
        actor: user.name || user.email,
        actorRole: user.role,
        reason: note || `Marked for re-heat after ${elapsedMinutes} minutes waiting.`,
        metadata: { elapsedMinutes },
      },
    });
    return {
      kind: "ok" as const,
      companyId: order.companyId ?? order.outlet.companyId,
      outletId: order.outletId,
      orderId: o.id,
      reheatMarkedAt: o.reheatMarkedAt,
      elapsedMinutes,
    };
  }, txOptions);
  if (outcome.kind === "missing") { res.status(404).json({ error: "Order not found." }); return; }
  if (outcome.kind === "handed-over") { res.status(400).json({ error: "Order has already been handed over." }); return; }
  if (outcome.kind === "cancelled") { res.status(409).json({ error: "Cannot mark a cancelled order for re-heat." }); return; }
  if (outcome.kind === "too-early") { res.status(400).json({ error: `Re-heat check applies at 15+ minutes waiting (${outcome.elapsedMinutes} min elapsed).` }); return; }
  emitOrderEvent("d32:reheat", outcome.companyId, { orderId: outcome.orderId, outletId: outcome.outletId, reheatMarkedAt: outcome.reheatMarkedAt });
  res.json({ orderId: outcome.orderId, reheatMarkedAt: outcome.reheatMarkedAt, elapsedMinutes: outcome.elapsedMinutes });
}));

ordersRouter.post("/orders/:id/late-decision", requireRoles(...ROLE_GROUPS.shiftLeadOnly), route(async (req, res) => {
  const user = getSessionUser(res);
  const decision = typeof req.body?.decision === "string" ? req.body.decision.trim().toUpperCase() : "";
  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 300) : "";
  if (!ALLOWED_LATE_DECISIONS.includes(decision) || reason.length < 3) {
    res.status(400).json({ error: `Provide a valid decision (${ALLOWED_LATE_DECISIONS.join(", ")}) and reason.` }); return;
  }
  const now = new Date();
  const actorName = user.name || user.email;
  const outcome = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${req.params.id} FOR UPDATE`;
    const order = await tx.order.findUnique({ where: { id: req.params.id }, include: { outlet: true } });
    if (!order || !assertCompanyScope(user, order.companyId ?? order.outlet.companyId) || !assertOutletScope(user, order.outletId)) {
      return { kind: "missing" as const };
    }
    if (order.status === OrderStatus.HANDED_OVER) {
      return { kind: "handed-over" as const };
    }
    if (order.lateDecision === "CANCELLED") {
      return { kind: "cancelled" as const };
    }
    const refTime = order.readyAt ?? order.packedAt;
    const elapsedMinutes = refTime ? Math.floor((now.getTime() - refTime.getTime()) / 60_000) : 0;
    if (elapsedMinutes < 30) {
      return { kind: "too-early" as const, elapsedMinutes };
    }
    await tx.order.update({
      where: { id: order.id },
      data: {
        lateDecision: decision,
        lateDecisionBy: actorName,
        lateDecisionAt: now,
        lateDecisionReason: reason,
      },
    });
    const event = await tx.orderAuditEvent.create({
      data: {
        orderId: order.id,
        action: "D32_LATE_DECISION",
        actor: actorName,
        actorRole: user.role,
        reason,
        metadata: { decision, elapsedMinutes },
      },
    });
    return {
      kind: "ok" as const,
      companyId: order.companyId ?? order.outlet.companyId,
      outletId: order.outletId,
      orderId: order.id,
      auditEventId: event.id,
    };
  }, txOptions);
  if (outcome.kind === "missing") { res.status(404).json({ error: "Order not found." }); return; }
  if (outcome.kind === "handed-over") { res.status(400).json({ error: "Order has already been handed over." }); return; }
  if (outcome.kind === "cancelled") { res.status(409).json({ error: "Cannot record a late-rider decision on a cancelled order." }); return; }
  if (outcome.kind === "too-early") { res.status(400).json({ error: `Shift Lead late-rider decision applies at 30+ minutes waiting (${outcome.elapsedMinutes} min elapsed).` }); return; }
  emitOrderEvent("d32:decision", outcome.companyId, { orderId: outcome.orderId, outletId: outcome.outletId, decision, actorName });
  res.json({ orderId: outcome.orderId, decision, decidedBy: actorName, decidedAt: now, reason, auditEventId: outcome.auditEventId });
}));
