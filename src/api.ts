import { Router, Request, Response, NextFunction, RequestHandler } from "express";
import { Prisma, PrismaClient, StaffRole, UserRole } from "@prisma/client";
import { authRouter, authenticate, logout } from "./auth";
import { ordersRouter } from "./orders";


export const api = Router();
const db = new PrismaClient();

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
api.use(authenticate);
const protectedApi = Router();
type StaffAccess = { companyId: string; role: StaffRole; outletIds: string[] };
protectedApi.use((req, res, next) => {
  void db.companyMembership.findMany({ where: { userId: res.locals.user.id }, include: { company: { select: { outlets: { select: { id: true } } } } } })
    .then(rows => {
      res.locals.staffAccess = rows.map(row => ({ companyId: row.companyId, role: row.role, outletIds: row.role === StaffRole.ADMINISTRATOR ? row.company.outlets.map(o => o.id) : [] }));
      return db.outletMembership.findMany({ where: { userId: res.locals.user.id }, select: { outletId: true, outlet: { select: { companyId: true } } } });
    }).then(rows => {
      const access = res.locals.staffAccess as StaffAccess[];
      for (const row of rows) {
        const item = access.find(x => x.companyId === row.outlet.companyId);
        if (item) { if (!item.outletIds.includes(row.outletId)) item.outletIds.push(row.outletId); }
        else access.push({ companyId: row.outlet.companyId, role: StaffRole.VIEWER, outletIds: [row.outletId] });
      }
      res.locals.staffAccess = access;
      return db.stationMembership.findMany({ where: { userId: res.locals.user.id }, include: { station: { select: { id: true, name: true, outletId: true, companyId: true } } } });
    }).then(rows => {
      res.locals.stationAccess = rows.map(row => row.station);
      next();
    }).catch(next);
});
const isPlatformAdmin = (res: Response) => res.locals.user.role === UserRole.ADMIN;
const membership = (res: Response, companyId: string) => (res.locals.staffAccess as StaffAccess[] | undefined)?.find(x => x.companyId === companyId);
const canManageCompany = (res: Response, companyId: string) => isPlatformAdmin(res) || membership(res, companyId)?.role === StaffRole.ADMINISTRATOR;
const allowedRoles = Object.values(StaffRole);
protectedApi.get("/session", (_req, res) => {
  const { name, email, role } = res.locals.user;
  res.json({ user: { name, email, role } });
});
protectedApi.post("/logout", logout);

protectedApi.get("/users", route(async (_req, res) => {
  if (res.locals.user.role !== UserRole.ADMIN) { res.status(403).json({ error: "Administrator access required." }); return; }
  res.json(await db.user.findMany({ select: { id: true, name: true, email: true, role: true }, orderBy: { email: "asc" } }));
}));
protectedApi.patch("/users/:id/role", route(async (req, res) => {
  if (res.locals.user.role !== UserRole.ADMIN) { res.status(403).json({ error: "Administrator access required." }); return; }
  if (req.params.id === res.locals.user.id) { res.status(400).json({ error: "You cannot change your own role." }); return; }
  const role = req.body?.role;
  if (!Object.values(UserRole).includes(role)) { res.status(400).json({ error: "Select a valid role." }); return; }
  const result = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(76412031)::text`;
    const actor = await tx.user.findUnique({ where: { id: res.locals.user.id }, select: { role: true } });
    if (actor?.role !== UserRole.ADMIN) return "forbidden";
    const target = await tx.user.findUnique({ where: { id: req.params.id }, select: { role: true } });
    if (!target) return "missing";
    if (target.role === UserRole.ADMIN && role !== UserRole.ADMIN && await tx.user.count({ where: { role: UserRole.ADMIN } }) <= 1) return "last";
    await tx.user.update({ where: { id: req.params.id }, data: { role } });
    return "updated";
  });
  if (result === "forbidden") { res.status(403).json({ error: "Administrator access required." }); return; }
  if (result === "missing") { res.status(404).json({ error: "Account not found." }); return; }
  if (result === "last") { res.status(400).json({ error: "Keep at least one administrator." }); return; }
  res.json({ ok: true });
}));

function nameValue(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim();
  return name.length >= 2 && name.length <= 100 ? name : null;
}

protectedApi.get("/companies", route(async (_req, res) => {
  const where = isPlatformAdmin(res) ? {} : { staff: { some: { userId: res.locals.user.id } } };
  res.json(await db.company.findMany({ where, orderBy: { name: "asc" } }));
}));
protectedApi.get("/companies/:id", route(async (req, res) => {
  const company = await db.company.findFirst({ where: { id: req.params.id, ...(isPlatformAdmin(res) ? {} : { staff: { some: { userId: res.locals.user.id } } }) }, include: { outlets: { where: isPlatformAdmin(res) ? {} : { OR: [ { staff: { some: { userId: res.locals.user.id } } }, { company: { staff: { some: { userId: res.locals.user.id, role: StaffRole.ADMINISTRATOR } } } } ] }, orderBy: { name: "asc" } } } });
  if (!company) { res.status(404).json({ error: "Company not found." }); return; }
  res.json(company);
}));
protectedApi.post("/companies", route(async (req, res) => {
  const name = nameValue(req.body?.name);
  if (!name) { res.status(400).json({ error: "Company name must be 2–100 characters." }); return; }
  const company = await db.$transaction(async tx => {
    const created = await tx.company.create({ data: { name } });
    await tx.companyMembership.create({ data: { companyId: created.id, userId: res.locals.user.id, role: StaffRole.ADMINISTRATOR } });
    return created;
  });
  res.status(201).json(company);
}));
protectedApi.get("/outlets", route(async (_req, res) => {
  const access = (res.locals.staffAccess || []) as StaffAccess[];
  const where = isPlatformAdmin(res) ? {} : { OR: [
    { company: { staff: { some: { userId: res.locals.user.id, role: StaffRole.ADMINISTRATOR } } } },
    { id: { in: access.flatMap(x => x.outletIds) } },
  ] };
  const outlets = await db.outlet.findMany({ where,
    include: { company: true, statuses: { where: { base: { name: "Veg Mini" } } } },
    orderBy: { name: "asc" },
  });
  res.json(outlets.map(({ statuses, ...outlet }) => ({ ...outlet, soldOut: statuses[0]?.soldOut ?? false })));
}));
protectedApi.get("/outlets/:id", route(async (req, res) => {
  const outlet = await db.outlet.findFirst({ where: { id: req.params.id, ...(isPlatformAdmin(res) ? {} : { OR: [
    { company: { staff: { some: { userId: res.locals.user.id, role: StaffRole.ADMINISTRATOR } } } },
    { staff: { some: { userId: res.locals.user.id } } },
  ] }) }, include: { company: true, statuses: { where: { base: { name: "Veg Mini" } } } } });
  if (!outlet) { res.status(404).json({ error: "Outlet not found." }); return; }
  const { statuses, ...details } = outlet;
  res.json({ ...details, soldOut: statuses[0]?.soldOut ?? false });
}));
protectedApi.post("/outlets", route(async (req, res) => {
  const name = nameValue(req.body?.name);
  const companyId = req.body?.companyId;
  if (!name || typeof companyId !== "string") { res.status(400).json({ error: "Enter an outlet name and select an existing company." }); return; }
  if (!canManageCompany(res, companyId)) { res.status(404).json({ error: "Company not found." }); return; }
  const outlet = await db.$transaction(async tx => {
    const created = await tx.outlet.create({ data: { name, companyId } });
    await tx.outletMembership.create({ data: { userId: res.locals.user.id, outletId: created.id } });
    return created;
  });
  res.status(201).json(outlet);
}));
protectedApi.get("/companies/:id/staff", route(async (req, res) => {
  if (!canManageCompany(res, req.params.id)) { res.status(404).json({ error: "Company not found." }); return; }
  const rows = await db.companyMembership.findMany({ where: { companyId: req.params.id }, include: { user: { select: { id: true, name: true, email: true } } }, orderBy: [{ role: "asc" }, { createdAt: "asc" }] });
  res.json(rows.map(row => ({ user: row.user, role: row.role })));
}));
protectedApi.post("/companies/:id/staff", route(async (req, res) => {
  if (!canManageCompany(res, req.params.id)) { res.status(404).json({ error: "Company not found." }); return; }
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const role = req.body?.role;
  const outletIds = Array.isArray(req.body?.outletIds) ? req.body.outletIds : [];
  const stationIds = Array.isArray(req.body?.stationIds) ? req.body.stationIds : [];
  if (!email || !allowedRoles.includes(role) || outletIds.some((id: unknown) => typeof id !== "string") || stationIds.some((id: unknown) => typeof id !== "string") || (role === StaffRole.STATION && stationIds.length === 0)) {
    res.status(400).json({ error: "Provide a valid staff email, BRD staff role and outlet ID list." }); return;
  }
  const user = await db.user.findUnique({ where: { email }, select: { id: true, name: true, email: true } });
  if (!user) { res.status(404).json({ error: "Staff account not found. The staff member must register first." }); return; }
  const outlets = await db.outlet.findMany({ where: { id: { in: outletIds }, companyId: req.params.id }, select: { id: true } });
  if (outlets.length !== outletIds.length) { res.status(404).json({ error: "One or more outlets were not found in this company." }); return; }
  const stations = await db.station.findMany({ where: { id: { in: stationIds }, companyId: req.params.id, outletId: { in: outletIds } }, select: { id: true } });
  if (stations.length !== stationIds.length) { res.status(404).json({ error: "One or more stations were not found in this company." }); return; }
  await db.$transaction(async tx => {
    await tx.companyMembership.upsert({ where: { userId_companyId: { userId: user.id, companyId: req.params.id } }, create: { userId: user.id, companyId: req.params.id, role }, update: { role } });
    await tx.outletMembership.deleteMany({ where: { userId: user.id, outlet: { companyId: req.params.id } } });
    if (outletIds.length) await tx.outletMembership.createMany({ data: outletIds.map((outletId: string) => ({ userId: user.id, outletId })) });
    await tx.stationMembership.deleteMany({ where: { userId: user.id, station: { companyId: req.params.id } } });
    if (stationIds.length) await tx.stationMembership.createMany({ data: stationIds.map((stationId: string) => ({ userId: user.id, stationId })) });
  });
  res.status(201).json({ user, role, outletIds, stationIds });
}));
protectedApi.get("/outlets/:id/stations", route(async (req, res) => {
  const outlet = await db.outlet.findFirst({ where: { id: req.params.id, ...(isPlatformAdmin(res) ? {} : { OR: [
    { company: { staff: { some: { userId: res.locals.user.id, role: { in: [StaffRole.ADMINISTRATOR, StaffRole.HEAD_CHEF] } } } } },
    { staff: { some: { userId: res.locals.user.id, role: StaffRole.STATION } } },
  ] }) } });
  if (!outlet) { res.status(404).json({ error: "Outlet not found." }); return; }
  res.json(await db.station.findMany({ where: { outletId: outlet.id }, orderBy: { name: "asc" } }));
}));
protectedApi.post("/outlets/:id/stations", route(async (req, res) => {
  const name = nameValue(req.body?.name);
  const outlet = await db.outlet.findFirst({ where: { id: req.params.id, ...(isPlatformAdmin(res) ? {} : {
    company: { staff: { some: { userId: res.locals.user.id, role: StaffRole.ADMINISTRATOR } } },
  }) } });
  if (!outlet) { res.status(404).json({ error: "Outlet not found." }); return; }
  if (!name) { res.status(400).json({ error: "Station name must be 2–100 characters." }); return; }
  const station = await db.station.upsert({
    where: { outletId_name: { outletId: outlet.id, name } },
    create: { name, outletId: outlet.id, companyId: outlet.companyId },
    update: { active: true },
  });
  res.status(201).json(station);
}));
protectedApi.get("/veg-mini", route(async (_req, res) => {
  const bowlfulBrand = await db.brand.findUnique({ where: { name: "Bowlful" }, select: { id: true } });
  const brandAccess = bowlfulBrand ? await db.companyBrand.findFirst({
    where: { brandId: bowlfulBrand.id, company: { staff: { some: { userId: res.locals.user.id } } } },
    select: { companyId: true },
  }) : null;
  if (!isPlatformAdmin(res) && !brandAccess) { res.status(404).json({ error: "Shared base not found." }); return; }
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
protectedApi.put("/outlets/:id/veg-mini", route(async (req, res) => {
  if (typeof req.body?.soldOut !== "boolean") { res.status(400).json({ error: "soldOut must be a boolean." }); return; }
  const outlet = await db.outlet.findFirst({ where: { id: req.params.id, ...(isPlatformAdmin(res) ? {} : { OR: [
    { company: { staff: { some: { userId: res.locals.user.id, role: { in: [StaffRole.ADMINISTRATOR, StaffRole.SHIFT_LEAD] } } } } },

  ] }) } });
  const base = await db.base.findUnique({ where: { name: "Veg Mini" } });
  if (!outlet) { res.status(404).json({ error: "Outlet not found." }); return; }
  if (!base) { res.status(503).json({ error: "Shared base has not been initialized." }); return; }
  const status = await db.outletBaseStatus.upsert({
    where: { outletId_baseId: { outletId: outlet.id, baseId: base.id } },
    create: { outletId: outlet.id, baseId: base.id, soldOut: req.body.soldOut },
    update: { soldOut: req.body.soldOut },
  });
  res.json({ outletId: outlet.id, soldOut: status.soldOut });
}));

protectedApi.use(ordersRouter);

api.use(protectedApi);

api.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error("API request failed", error instanceof Prisma.PrismaClientKnownRequestError
    ? error.code : error instanceof Error ? error.name : "internal error");
  res.status(500).json({ error: "Unable to complete the request." });
});

