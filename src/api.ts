import { Router, Request, Response, NextFunction, RequestHandler } from "express";
import { Prisma, UserRole } from "@prisma/client";
import { db, txOptions } from "./db";
import { authRouter, authenticate, logout } from "./auth";
import { ordersRouter } from "./orders";
import { catalogRouter } from "./catalog";
import { importsRouter } from "./imports";
import { reportsRouter } from "./reports";
import { happyHourRouter } from "./happyHour";
import { assertCompanyScope, assertOutletScope, getSessionUser, requireRoles, ROLE_GROUPS } from "./permissions";

export const api = Router();

const route = (fn: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => { void fn(req, res).catch(next); };

function allowedOrigins(): Set<string> {
  const origins = new Set<string>();
  if (process.env.NODE_ENV !== "production") {
    origins.add("http://127.0.0.1:5173");
    origins.add("http://localhost:5173");
  }
  const configured = [process.env.APP_ORIGIN, process.env.ALLOWED_ORIGINS].filter(Boolean).join(",");
  for (const entry of configured.split(",")) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        origins.add(parsed.origin);
      }
    } catch { /* Ignore malformed configured origins. */ }
  }
  return origins;
}

api.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.get("origin");
    if (origin) {
      try {
        const parsed = new URL(origin);
        if (parsed.host !== req.get("host") && !allowedOrigins().has(parsed.origin)) {
          res.status(403).json({ error: "Request origin is not allowed." }); return;
        }
      } catch {
        res.status(403).json({ error: "Invalid request origin." }); return;
      }
    }
  }
  next();
});
api.use(authRouter);
// R8 & R21 — Public guest menu endpoint (no staff login required).
api.get("/public/outlets/:id/menu", route(async (req, res) => {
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
      include: { brand: true, bases: { include: { base: true } }, outletPrices: { where: { outletId: outlet.id } } },
      orderBy: [{ name: "asc" }],
    }),
  ]);
  const soldOutBaseIds = new Set(baseStatuses.filter(s => s.soldOut).map(s => s.baseId));
  const stoppedBrandIds = new Set(brandStatuses.filter(s => s.stopped).map(s => s.brandId));
  const availableDishes = dishes.filter(d =>
    !stoppedBrandIds.has(d.brandId) &&
    !(d.outletPrices[0] && !d.outletPrices[0].available) &&
    !d.bases.some(b => soldOutBaseIds.has(b.baseId))
  );
  const brands = ["Bowlful", "WrapStreet", "Desi Dabba"].filter(bName => !brandStatuses.some(s => s.stopped && s.brand.name === bName));
  res.json({
    outlet: { id: outlet.id, name: outlet.name, company: outlet.company.name },
    brands: brandFilter ? brands.filter(b => b === brandFilter) : brands,
    items: availableDishes.map(d => ({
      id: d.id, sku: d.sku, brand: d.brand.name, name: d.name, isVeg: d.isVeg, prepMinutes: d.prepMinutes,
      timeSlot: d.timeSlot,
      sitePricePaise: d.outletPrices[0]?.sitePricePaise ?? d.sitePricePaise,
      appPricePaise: d.outletPrices[0]?.appPricePaise ?? d.appPricePaise,
      bases: d.bases.map(b => b.base.name),
    })),
  });
}));
if (process.env.ENABLE_ORDER_WORKFLOWS !== "true") {
  api.use(["/orders", "/kitchen/tickets"], (_req, res) => {
    res.status(404).json({ error: "Not found." });
  });
}
api.use(authenticate);
const protectedApi = Router();
protectedApi.get("/session", (_req, res) => {
  const { name, email, role, companyId, outletId, assignedStation } = getSessionUser(res);
  res.json({ user: { name, email, role, companyId, outletId, assignedStation } });
});
protectedApi.post("/logout", logout);

protectedApi.get("/users", route(async (_req, res) => {
  const user = getSessionUser(res);
  if (user.role !== UserRole.ADMIN) { res.status(403).json({ error: "Administrator access required." }); return; }
  if (!user.companyId && !user.singleCompany) { res.status(404).json({ error: "Company not found." }); return; }
  res.json(await db.user.findMany({
    where: user.companyId ? { companyId: user.companyId } : undefined,
    select: { id: true, name: true, email: true, role: true, companyId: true, outletId: true, assignedStation: true },
    orderBy: { email: "asc" },
  }));
}));
protectedApi.patch("/users/:id/role", route(async (req, res) => {
  const currentUser = getSessionUser(res);
  if (currentUser.role !== UserRole.ADMIN) { res.status(403).json({ error: "Administrator access required." }); return; }
  if (!currentUser.companyId && !currentUser.singleCompany) { res.status(404).json({ error: "Company not found." }); return; }
  if (req.params.id === currentUser.id) { res.status(400).json({ error: "You cannot change your own role." }); return; }
  const role = req.body?.role;
  if (!Object.values(UserRole).includes(role)) { res.status(400).json({ error: "Select a valid role." }); return; }
  const nextCompanyId = typeof req.body?.companyId === "string" ? (req.body.companyId.trim() || null) : undefined;
  const nextOutletId = typeof req.body?.outletId === "string" ? (req.body.outletId.trim() || null) : undefined;
  const nextStation = typeof req.body?.assignedStation === "string" ? (req.body.assignedStation.trim() || null) : undefined;
  const result = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(76412031)::text`;
    const actor = await tx.user.findUnique({ where: { id: currentUser.id }, select: { role: true, companyId: true } });
    if (actor?.role !== UserRole.ADMIN) return "forbidden";
    if (!actor.companyId && await tx.company.count() > 1) return "forbidden";
    const target = await tx.user.findUnique({ where: { id: req.params.id }, select: { role: true, companyId: true, outletId: true } });
    if (!target || (actor.companyId && target.companyId !== actor.companyId)) return "missing";
    if (actor.companyId && nextCompanyId !== undefined && nextCompanyId !== actor.companyId) return "company_missing";
    if (nextCompanyId !== undefined && nextCompanyId !== null) {
      const company = await tx.company.findUnique({ where: { id: nextCompanyId }, select: { id: true } });
      if (!company) return "company_missing";
    }
    const effectiveCompanyId = nextCompanyId !== undefined ? nextCompanyId : target.companyId;
    const effectiveOutletId = nextOutletId !== undefined ? nextOutletId : target.outletId;
    if (effectiveOutletId && (nextOutletId !== undefined || nextCompanyId !== undefined)) {
      const outlet = await tx.outlet.findUnique({ where: { id: effectiveOutletId }, select: { companyId: true } });
      if (!outlet) return "outlet_missing";
      if (actor.companyId && outlet.companyId !== actor.companyId) return "outlet_missing";
      if (effectiveCompanyId && outlet.companyId !== effectiveCompanyId) return "outlet_mismatch";
      if (!effectiveCompanyId && nextCompanyId === null) return "outlet_mismatch";
    }
    if (target.role === UserRole.ADMIN && role !== UserRole.ADMIN && await tx.user.count({ where: { role: UserRole.ADMIN } }) <= 1) return "last";
    await tx.user.update({
      where: { id: req.params.id },
      data: {
        role,
        ...(nextCompanyId !== undefined ? { companyId: nextCompanyId } : {}),
        ...(nextOutletId !== undefined ? { outletId: nextOutletId } : {}),
        ...(nextStation !== undefined ? { assignedStation: nextStation } : {}),
      },
    });
    return "updated";
  }, txOptions);
  if (result === "forbidden") { res.status(403).json({ error: "Administrator access required." }); return; }
  if (result === "missing") { res.status(404).json({ error: "Account not found." }); return; }
  if (result === "company_missing") { res.status(404).json({ error: "Company not found." }); return; }
  if (result === "outlet_missing") { res.status(404).json({ error: "Outlet not found." }); return; }
  if (result === "outlet_mismatch") { res.status(400).json({ error: "Selected outlet does not belong to the target company." }); return; }
  if (result === "last") { res.status(400).json({ error: "Keep at least one administrator." }); return; }
  res.json({ ok: true });
}));

function nameValue(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim();
  return name.length >= 2 && name.length <= 100 ? name : null;
}

protectedApi.get("/companies", route(async (_req, res) => {
  const user = getSessionUser(res);
  if (!user.companyId && !user.singleCompany) { res.json([]); return; }
  res.json(await db.company.findMany({
    where: user.companyId ? { id: user.companyId } : undefined,
    orderBy: { name: "asc" },
  }));
}));
protectedApi.get("/companies/:id", route(async (req, res) => {
  const user = getSessionUser(res);
  if (!assertCompanyScope(user, req.params.id)) { res.status(404).json({ error: "Company not found." }); return; }
  const company = await db.company.findUnique({ where: { id: req.params.id }, include: { outlets: { orderBy: { name: "asc" } } } });
  if (!company) { res.status(404).json({ error: "Company not found." }); return; }
  res.json(company);
}));
protectedApi.post("/companies", route(async (req, res) => {
  const user = getSessionUser(res);
  if (!user.companyId && !user.singleCompany) { res.status(404).json({ error: "Company not found." }); return; }
  if (user.companyId && user.role !== UserRole.ADMIN) {
    res.status(403).json({ error: "Administrator access required." }); return;
  }
  const name = nameValue(req.body?.name);
  if (!name) { res.status(400).json({ error: "Company name must be 2–100 characters." }); return; }
  const created = await db.$transaction(async (tx) => {
    const company = await tx.company.create({ data: { name } });
    // Bind an unassigned creator to the company they create so they stay strictly tenant-scoped.
    if (!user.companyId) {
      await tx.user.update({ where: { id: user.id }, data: { companyId: company.id } });
    }
    return company;
  }, txOptions);
  res.status(201).json(created);
}));
protectedApi.get("/outlets", route(async (_req, res) => {
  const user = getSessionUser(res);
  if (!user.companyId && !user.singleCompany) { res.json([]); return; }
  const outlets = await db.outlet.findMany({
    where: {
      ...(user.companyId ? { companyId: user.companyId } : {}),
      ...(user.outletId ? { id: user.outletId } : {}),
    },
    include: { company: true, statuses: { where: { base: { name: "Veg Mini" } } } },
    orderBy: { name: "asc" },
  });
  res.json(outlets.map(({ statuses, ...outlet }) => ({ ...outlet, soldOut: statuses[0]?.soldOut ?? false })));
}));
protectedApi.get("/outlets/:id", route(async (req, res) => {
  const user = getSessionUser(res);
  const outlet = await db.outlet.findUnique({ where: { id: req.params.id },
    include: { company: true, statuses: { where: { base: { name: "Veg Mini" } } } } });
  if (!outlet || !assertCompanyScope(user, outlet.companyId) || !assertOutletScope(user, outlet.id)) {
    res.status(404).json({ error: "Outlet not found." }); return;
  }
  const { statuses, ...details } = outlet;
  res.json({ ...details, soldOut: statuses[0]?.soldOut ?? false });
}));
protectedApi.post("/outlets", requireRoles(UserRole.ADMIN, UserRole.OPERATOR), route(async (req, res) => {
  const user = getSessionUser(res);
  // Outlet-assigned staff cannot create sibling outlets; company-scoped onboarding Operators can.
  if (user.outletId) { res.status(403).json({ error: "Company-level outlet access required." }); return; }
  const name = nameValue(req.body?.name);
  const companyId = req.body?.companyId;
  if (typeof companyId === "string" && !assertCompanyScope(user, companyId)) {
    res.status(404).json({ error: "Company not found." }); return;
  }
  if (!name || typeof companyId !== "string" || !await db.company.findUnique({ where: { id: companyId } })) {
    res.status(400).json({ error: "Enter an outlet name and select an existing company." }); return;
  }
  res.status(201).json(await db.outlet.create({ data: { name, companyId } }));
}));
protectedApi.get("/veg-mini", route(async (_req, res) => {
  const base = await db.base.findUnique({ where: { name: "Veg Mini" }, include: { brands: { include: { brand: true } } } });
  if (!base) { res.status(503).json({ error: "Shared base has not been initialized." }); return; }
  const names = new Set(base.brands.map(({ brand }) => brand.name));
  res.json({
    id: base.id,
    name: base.name,
    items: base.items,
    brands: ["Bowlful", "WrapStreet", "Desi Dabba"].filter(name => names.has(name)),
  });
}));
protectedApi.put("/outlets/:id/veg-mini", requireRoles(UserRole.ADMIN, UserRole.HEAD_CHEF, UserRole.SHIFT_LEAD, UserRole.OPERATOR), route(async (req, res) => {
  const user = getSessionUser(res);
  if (typeof req.body?.soldOut !== "boolean") { res.status(400).json({ error: "soldOut must be a boolean." }); return; }
  const [outlet, base] = await Promise.all([
    db.outlet.findUnique({ where: { id: req.params.id } }),
    db.base.findUnique({ where: { name: "Veg Mini" } }),
  ]);
  if (!outlet || !assertCompanyScope(user, outlet.companyId) || !assertOutletScope(user, outlet.id)) {
    res.status(404).json({ error: "Outlet not found." }); return;
  }
  if (!base) { res.status(503).json({ error: "Shared base has not been initialized." }); return; }
  const status = await db.outletBaseStatus.upsert({
    where: { outletId_baseId: { outletId: outlet.id, baseId: base.id } },
    create: { outletId: outlet.id, baseId: base.id, soldOut: req.body.soldOut },
    update: { soldOut: req.body.soldOut },
  });
  res.json({ outletId: outlet.id, soldOut: status.soldOut });
}));
protectedApi.put("/outlets/:id/bases/:baseId/status", requireRoles(UserRole.ADMIN, UserRole.HEAD_CHEF, UserRole.SHIFT_LEAD, UserRole.OPERATOR), route(async (req, res) => {
  const user = getSessionUser(res);
  if (typeof req.body?.soldOut !== "boolean") { res.status(400).json({ error: "soldOut must be a boolean." }); return; }
  const [outlet, base] = await Promise.all([
    db.outlet.findUnique({ where: { id: req.params.id } }),
    db.base.findUnique({ where: { id: req.params.baseId } }),
  ]);
  if (!outlet || !assertCompanyScope(user, outlet.companyId) || !assertOutletScope(user, outlet.id)) {
    res.status(404).json({ error: "Outlet not found." }); return;
  }
  if (!base) { res.status(404).json({ error: "Shared base not found." }); return; }
  const status = await db.outletBaseStatus.upsert({
    where: { outletId_baseId: { outletId: outlet.id, baseId: base.id } },
    create: { outletId: outlet.id, baseId: base.id, soldOut: req.body.soldOut },
    update: { soldOut: req.body.soldOut },
  });
  res.json({ outletId: outlet.id, baseId: base.id, baseName: base.name, soldOut: status.soldOut });
}));

protectedApi.use(catalogRouter);
protectedApi.use(importsRouter);
protectedApi.use(reportsRouter);
protectedApi.use(happyHourRouter);

// Order creation and kitchen workflows are outside the approved First Slice.
// Keep the implementation intact, but do not expose its routes until the client approves them.
if (process.env.ENABLE_ORDER_WORKFLOWS === "true") {
  protectedApi.use(ordersRouter);
}

api.use(protectedApi);

api.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error("API request failed", error instanceof Prisma.PrismaClientKnownRequestError
    ? error.code : error instanceof Error ? error.name : "internal error");
  res.status(500).json({ error: "Unable to complete the request." });
});

