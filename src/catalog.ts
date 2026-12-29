import { Router, Request, Response, RequestHandler } from "express";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { assertCompanyScope, assertOutletScope, getSessionUser, requireRoles, ROLE_GROUPS } from "./permissions";

export const catalogRouter = Router();
const BRAND_ORDER = ["Bowlful", "WrapStreet", "Desi Dabba"];

const route = (fn: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => { void fn(req, res).catch(next); };

// R2 — Daily brand availability stop per outlet.
catalogRouter.put("/outlets/:id/brands/:brandName/status", requireRoles(...ROLE_GROUPS.leadership), route(async (req, res) => {
  const user = getSessionUser(res);
  const stopped = req.body?.stopped;
  if (typeof stopped !== "boolean") { res.status(400).json({ error: "stopped must be a boolean." }); return; }
  const outlet = await db.outlet.findUnique({ where: { id: req.params.id } });
  if (!outlet || !assertCompanyScope(user, outlet.companyId) || !assertOutletScope(user, outlet.id)) {
    res.status(404).json({ error: "Outlet not found." }); return;
  }
  const brand = await db.brand.findUnique({ where: { name: req.params.brandName } });
  if (!brand) { res.status(404).json({ error: "Brand not found." }); return; }
  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 200) : null;
  const record = await db.brandOutletStatus.upsert({
    where: { outletId_brandId: { outletId: outlet.id, brandId: brand.id } },
    create: {
      outletId: outlet.id,
      brandId: brand.id,
      stopped,
      reason: stopped ? reason : null,
      stoppedAt: stopped ? new Date() : null,
      stoppedBy: stopped ? (user.name || user.email) : null,
    },
    update: {
      stopped,
      reason: stopped ? reason : null,
      stoppedAt: stopped ? new Date() : null,
      stoppedBy: stopped ? (user.name || user.email) : null,
    },
  });
  res.json({ outletId: outlet.id, brand: brand.name, stopped: record.stopped, reason: record.reason, stoppedAt: record.stoppedAt, stoppedBy: record.stoppedBy });
}));

// R5 — Station management per outlet.
catalogRouter.get("/stations", requireRoles(...ROLE_GROUPS.kitchen), route(async (req, res) => {
  const user = getSessionUser(res);
  if (!user.companyId && !user.singleCompany) { res.json([]); return; }
  const outletId = typeof req.query.outletId === "string" && req.query.outletId.trim() ? req.query.outletId.trim() : undefined;
  if (outletId && !assertOutletScope(user, outletId)) {
    res.status(404).json({ error: "Outlet not found." }); return;
  }
  const stations = await db.station.findMany({
    where: {
      ...(user.companyId ? { companyId: user.companyId } : {}),
      ...(outletId ? { outletId } : user.outletId ? { outletId: user.outletId } : {}),
    },
    include: { outlet: { select: { name: true } } },
    orderBy: [{ name: "asc" }],
  });
  res.json(stations);
}));

catalogRouter.post("/stations", requireRoles(...ROLE_GROUPS.leadership), route(async (req, res) => {
  const user = getSessionUser(res);
  const outletId = typeof req.body?.outletId === "string" ? req.body.outletId.trim() : "";
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const code = typeof req.body?.code === "string" && req.body.code.trim() ? req.body.code.trim().slice(0, 32) : null;
  if (!outletId || name.length < 2 || name.length > 80) {
    res.status(400).json({ error: "Provide an outletId and station name (2–80 characters)." }); return;
  }
  const outlet = await db.outlet.findUnique({ where: { id: outletId } });
  if (!outlet || !assertCompanyScope(user, outlet.companyId) || !assertOutletScope(user, outlet.id)) {
    res.status(404).json({ error: "Outlet not found." }); return;
  }
  const station = await db.station.upsert({
    where: { outletId_name: { outletId: outlet.id, name } },
    create: { companyId: outlet.companyId, outletId: outlet.id, name, code },
    update: { ...(code ? { code } : {}) },
  });
  res.status(201).json(station);
}));

// R4, R6, R7 — Dish creation with strict veg-against-all-bases validation and higher app-price rule.
catalogRouter.post("/dishes", requireRoles(...ROLE_GROUPS.menuImport), route(async (req, res) => {
  const user = getSessionUser(res);
  const brandName = typeof req.body?.brand === "string" ? req.body.brand.trim() : "";
  const sku = typeof req.body?.sku === "string" ? req.body.sku.trim().toUpperCase() : "";
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const isVeg = req.body?.isVeg;
  const approved = req.body?.approved ?? false;
  const prepMinutes = Number(req.body?.prepMinutes ?? 15);
  const packagingCode = typeof req.body?.packagingCode === "string" && req.body.packagingCode.trim() ? req.body.packagingCode.trim() : null;
  const timeSlot = typeof req.body?.timeSlot === "string" && req.body.timeSlot.trim() ? req.body.timeSlot.trim() : null;
  const sitePricePaise = req.body?.sitePricePaise !== undefined && req.body?.sitePricePaise !== null ? Number(req.body.sitePricePaise) : null;
  const zomatoPricePaise = req.body?.zomatoPricePaise !== undefined && req.body?.zomatoPricePaise !== null ? Number(req.body.zomatoPricePaise) : null;
  const swiggyPricePaise = req.body?.swiggyPricePaise !== undefined && req.body?.swiggyPricePaise !== null ? Number(req.body.swiggyPricePaise) : null;
  const baseLinks: { baseName: string; partName?: string; station?: string }[] = Array.isArray(req.body?.bases) ? req.body.bases : [];

  if (typeof isVeg !== "boolean" || typeof approved !== "boolean") {
    res.status(400).json({ error: "isVeg and approved must be boolean values." }); return;
  }
  if (!brandName || !sku || sku.length > 32 || !name || name.length > 100 || !Number.isInteger(prepMinutes) || prepMinutes < 1 || prepMinutes > 120) {
    res.status(400).json({ error: "Provide valid brand, SKU, dish name, and prepMinutes (1–120)." }); return;
  }
  for (const [label, val] of [["sitePricePaise", sitePricePaise], ["zomatoPricePaise", zomatoPricePaise], ["swiggyPricePaise", swiggyPricePaise]] as const) {
    if (val !== null && (!Number.isInteger(val) || val < 0)) {
      res.status(400).json({ error: `${label} must be a non-negative integer in paise.` }); return;
    }
  }
  const brand = await db.brand.findUnique({ where: { name: brandName } });
  if (!brand) { res.status(400).json({ error: "Select a valid brand." }); return; }

  // Higher-app-price rule: when Zomato and Swiggy prices conflict, use the higher price and flag for review.
  let appPricePaise: number | null = null;
  let appPriceConflict = false;
  if (zomatoPricePaise !== null && swiggyPricePaise !== null) {
    appPricePaise = Math.max(zomatoPricePaise, swiggyPricePaise);
    appPriceConflict = zomatoPricePaise !== swiggyPricePaise;
  } else {
    appPricePaise = zomatoPricePaise ?? swiggyPricePaise ?? sitePricePaise;
  }

  // R6: Veg classification is valid ONLY when every linked base is vegetarian.
  const resolvedBases: { baseId: string; partName: string; station: string }[] = [];
  for (const link of baseLinks) {
    const baseName = typeof link?.baseName === "string" ? link.baseName.trim() : "";
    if (!baseName) continue;
    const base = await db.base.findUnique({ where: { name: baseName } });
    if (!base) { res.status(400).json({ error: `Unknown base preparation: ${baseName}.` }); return; }
    if (isVeg && !base.isVeg) {
      res.status(400).json({ error: `Dish cannot be marked vegetarian because base "${base.name}" is non-vegetarian.` });
      return;
    }
    const station = typeof link?.station === "string" && link.station.trim()
      ? link.station.trim()
      : (base.station || `${base.name} Station`);
    resolvedBases.push({ baseId: base.id, partName: (link.partName || "").trim(), station });
  }

  const requestedCompanyId = typeof req.body?.companyId === "string"
    ? (req.body.companyId.trim() || null)
    : undefined;
  let companyId: string | null;
  if (user.companyId) {
    if (requestedCompanyId !== undefined && requestedCompanyId !== user.companyId) {
      res.status(404).json({ error: "Company not found." }); return;
    }
    companyId = user.companyId;
  } else {
    if (!user.singleCompany) {
      res.status(404).json({ error: "Company not found." }); return;
    }
    if (requestedCompanyId) {
      const company = await db.company.findUnique({ where: { id: requestedCompanyId }, select: { id: true } });
      if (!company) { res.status(404).json({ error: "Company not found." }); return; }
      companyId = company.id;
    } else {
      companyId = null;
    }
  }

  const dishInclude = { brand: true, bases: { include: { base: true } } };
  const dishData = {
    name,
    isVeg,
    prepMinutes,
    packagingCode,
    timeSlot,
    sitePricePaise,
    zomatoPricePaise,
    swiggyPricePaise,
    appPricePaise,
    appPriceConflict,
  };

  // Race-safe create/update: never use ON CONFLICT DO UPDATE across companies.
  const basesProvided = Array.isArray(req.body?.bases);
  const existingDish = await db.dish.findUnique({
    where: { brandId_sku: { brandId: brand.id, sku } },
    select: { id: true, companyId: true, bases: { include: { base: { select: { name: true, isVeg: true } } } } },
  });
  let dish;
  if (existingDish) {
    if (!assertCompanyScope(user, existingDish.companyId)) {
      res.status(404).json({ error: "Dish not found." }); return;
    }
    if (!basesProvided && isVeg) {
      const nonVegBase = existingDish.bases.find(b => !b.base.isVeg);
      if (nonVegBase) {
        res.status(400).json({ error: `Dish cannot be marked vegetarian because base "${nonVegBase.base.name}" is non-vegetarian.` });
        return;
      }
    }
    const updateOutcome = await db.$transaction(async (tx) => {
      const updated = await tx.dish.updateMany({
        where: {
          id: existingDish.id,
          ...(user.companyId ? { companyId: user.companyId } : {}),
        },
        data: dishData,
      });
      if (updated.count === 0) return null;
      if (basesProvided) {
        await tx.dishBase.deleteMany({ where: { dishId: existingDish.id } });
        if (resolvedBases.length > 0) {
          await tx.dishBase.createMany({
            data: resolvedBases.map(b => ({ dishId: existingDish.id, ...b })),
          });
        }
      }
      return tx.dish.findUnique({ where: { id: existingDish.id }, include: dishInclude });
    });
    if (!updateOutcome) {
      res.status(404).json({ error: "Dish not found." }); return;
    }
    dish = updateOutcome;
  } else {
    try {
      dish = await db.dish.create({
        data: {
          companyId,
          brandId: brand.id,
          sku,
          ...dishData,
          approved,
          bases: { create: resolvedBases },
        },
        include: dishInclude,
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        res.status(404).json({ error: "Dish not found." }); return;
      }
      throw err;
    }
  }
  res.status(201).json(dish);
}));

// R8 & R21 — Guest menu endpoint: shows ONLY available dishes for the selected outlet (hides sold-out base dependent dishes & stopped brands).
catalogRouter.get("/outlets/:id/menu", route(async (req, res) => {
  const outlet = await db.outlet.findUnique({ where: { id: req.params.id }, include: { company: true } });
  if (!outlet) { res.status(404).json({ error: "Outlet not found." }); return; }
  const brandFilter = typeof req.query.brand === "string" ? req.query.brand.trim() : null;

  const [baseStatuses, brandStatuses, dishes] = await Promise.all([
    db.outletBaseStatus.findMany({ where: { outletId: outlet.id } }),
    db.brandOutletStatus.findMany({ where: { outletId: outlet.id }, include: { brand: true } }),
    db.dish.findMany({
      where: {
        active: true,
        approved: true,
        ...(outlet.companyId ? { OR: [{ companyId: outlet.companyId }, { companyId: null }] } : {}),
        ...(brandFilter ? { brand: { name: brandFilter } } : {}),
      },
      include: {
        brand: true,
        bases: { include: { base: true } },
        outletPrices: { where: { outletId: outlet.id } },
      },
      orderBy: [{ name: "asc" }],
    }),
  ]);

  const soldOutBaseIds = new Set(baseStatuses.filter(s => s.soldOut).map(s => s.baseId));
  const stoppedBrandIds = new Set(brandStatuses.filter(s => s.stopped).map(s => s.brandId));

  const availableDishes = dishes.filter(d => {
    if (stoppedBrandIds.has(d.brandId)) return false;
    if (d.outletPrices[0] && !d.outletPrices[0].available) return false;
    if (d.bases.some(b => soldOutBaseIds.has(b.baseId))) return false;
    return true;
  });

  const brands = BRAND_ORDER.filter(bName => !brandStatuses.some(s => s.stopped && s.brand.name === bName));

  res.json({
    outlet: { id: outlet.id, name: outlet.name, company: outlet.company.name },
    brands: brandFilter ? brands.filter(b => b === brandFilter) : brands,
    items: availableDishes.map(d => ({
      id: d.id,
      sku: d.sku,
      brand: d.brand.name,
      name: d.name,
      isVeg: d.isVeg,
      prepMinutes: d.prepMinutes,
      timeSlot: d.timeSlot,
      sitePricePaise: d.outletPrices[0]?.sitePricePaise ?? d.sitePricePaise,
      appPricePaise: d.outletPrices[0]?.appPricePaise ?? d.appPricePaise,
      bases: d.bases.map(b => b.base.name),
    })),
  });
}));

// R22 — Manual delivery-app switch-off list for sold-out bases/dishes and stopped brands at an outlet.
catalogRouter.get("/outlets/:id/switch-off-list", requireRoles(...ROLE_GROUPS.orderDesk), route(async (req, res) => {
  const user = getSessionUser(res);
  const outlet = await db.outlet.findUnique({ where: { id: req.params.id } });
  if (!outlet || !assertCompanyScope(user, outlet.companyId) || !assertOutletScope(user, outlet.id)) {
    res.status(404).json({ error: "Outlet not found." }); return;
  }
  const [soldOutBases, stoppedBrands, dishes] = await Promise.all([
    db.outletBaseStatus.findMany({ where: { outletId: outlet.id, soldOut: true }, include: { base: true } }),
    db.brandOutletStatus.findMany({ where: { outletId: outlet.id, stopped: true }, include: { brand: true } }),
    db.dish.findMany({
      where: {
        active: true,
        ...(outlet.companyId ? { OR: [{ companyId: outlet.companyId }, { companyId: null }] } : {}),
      },
      include: { brand: true, bases: true, outletPrices: { where: { outletId: outlet.id } } },
    }),
  ]);
  const soldOutBaseIds = new Set(soldOutBases.map(s => s.baseId));
  const stoppedBrandIds = new Set(stoppedBrands.map(s => s.brandId));
  const switchOffDishes = dishes
    .filter(d => stoppedBrandIds.has(d.brandId) || d.bases.some(b => soldOutBaseIds.has(b.baseId)) || (d.outletPrices[0] && !d.outletPrices[0].available))
    .map(d => ({
      id: d.id,
      sku: d.sku,
      brand: d.brand.name,
      name: d.name,
      reason: stoppedBrandIds.has(d.brandId)
        ? "Brand stopped for the day"
        : d.bases.some(b => soldOutBaseIds.has(b.baseId))
          ? "Dependent base sold out"
          : "Marked unavailable at outlet",
    }));

  res.json({
    outlet: { id: outlet.id, name: outlet.name },
    soldOutBases: soldOutBases.map(s => s.base.name),
    stoppedBrands: stoppedBrands.map(s => ({ brand: s.brand.name, reason: s.reason, stoppedAt: s.stoppedAt })),
    switchOffDishes,
  });
}));
