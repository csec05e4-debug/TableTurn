import { Router, Request, Response, NextFunction, RequestHandler } from "express";
import { Prisma, PrismaClient, UserRole } from "@prisma/client";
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
if (process.env.ENABLE_ORDER_WORKFLOWS !== "true") {
  api.use(["/orders", "/kitchen/tickets"], (_req, res) => {
    res.status(404).json({ error: "Not found." });
  });
}
api.use(authenticate);
const protectedApi = Router();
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
  res.json(await db.company.findMany({ orderBy: { name: "asc" } }));
}));
protectedApi.get("/companies/:id", route(async (req, res) => {
  const company = await db.company.findUnique({ where: { id: req.params.id }, include: { outlets: { orderBy: { name: "asc" } } } });
  if (!company) { res.status(404).json({ error: "Company not found." }); return; }
  res.json(company);
}));
protectedApi.post("/companies", route(async (req, res) => {
  const name = nameValue(req.body?.name);
  if (!name) { res.status(400).json({ error: "Company name must be 2–100 characters." }); return; }
  res.status(201).json(await db.company.create({ data: { name } }));
}));
protectedApi.get("/outlets", route(async (_req, res) => {
  const outlets = await db.outlet.findMany({
    include: { company: true, statuses: { where: { base: { name: "Veg Mini" } } } },
    orderBy: { name: "asc" },
  });
  res.json(outlets.map(({ statuses, ...outlet }) => ({ ...outlet, soldOut: statuses[0]?.soldOut ?? false })));
}));
protectedApi.get("/outlets/:id", route(async (req, res) => {
  const outlet = await db.outlet.findUnique({ where: { id: req.params.id },
    include: { company: true, statuses: { where: { base: { name: "Veg Mini" } } } } });
  if (!outlet) { res.status(404).json({ error: "Outlet not found." }); return; }
  const { statuses, ...details } = outlet;
  res.json({ ...details, soldOut: statuses[0]?.soldOut ?? false });
}));
protectedApi.post("/outlets", route(async (req, res) => {
  const name = nameValue(req.body?.name);
  const companyId = req.body?.companyId;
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
protectedApi.put("/outlets/:id/veg-mini", route(async (req, res) => {
  if (typeof req.body?.soldOut !== "boolean") { res.status(400).json({ error: "soldOut must be a boolean." }); return; }
  const [outlet, base] = await Promise.all([
    db.outlet.findUnique({ where: { id: req.params.id } }),
    db.base.findUnique({ where: { name: "Veg Mini" } }),
  ]);
  if (!outlet) { res.status(404).json({ error: "Outlet not found." }); return; }
  if (!base) { res.status(503).json({ error: "Shared base has not been initialized." }); return; }
  const status = await db.outletBaseStatus.upsert({
    where: { outletId_baseId: { outletId: outlet.id, baseId: base.id } },
    create: { outletId: outlet.id, baseId: base.id, soldOut: req.body.soldOut },
    update: { soldOut: req.body.soldOut },
  });
  res.json({ outletId: outlet.id, soldOut: status.soldOut });
}));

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

