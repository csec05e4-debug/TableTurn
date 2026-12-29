import { Router, Request, Response, RequestHandler } from "express";
import { db } from "./db";
import { assertCompanyScope, assertOutletScope, getSessionUser, requireRoles, ROLE_GROUPS } from "./permissions";

export const happyHourRouter = Router();
const route = (fn: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => { void fn(req, res).catch(next); };

export function isValidTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function localDayAndMinute(date: Date, timeZone: string): { dayOfWeek: number; minuteOfDay: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const wk = parts.find(p => p.type === "weekday")?.value ?? "Sun";
  const hr = Number(parts.find(p => p.type === "hour")?.value ?? 0);
  const min = Number(parts.find(p => p.type === "minute")?.value ?? 0);
  const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { dayOfWeek: dayMap[wk] ?? 0, minuteOfDay: hr * 60 + min };
}

export type HappyHourRuleLike = {
  id: string;
  name: string;
  outletId: string | null;
  brandId: string | null;
  dishId: string | null;
  discountType: string;
  discountValue: number;
  startMinute: number;
  endMinute: number;
  daysOfWeek: number[];
  timezone: string;
  active: boolean;
};

/**
 * Pure server-side Happy Hour evaluator.
 * Non-stacking: selects at most ONE single highest-benefit active rule.
 * Always returns 0 when disabled or no active rule matches the window/scope.
 */
export function evaluateHappyHourDiscount(
  rules: HappyHourRuleLike[],
  ctx: {
    at: Date;
    outletId: string;
    brandId: string;
    items: { dishId: string | null; linePaise: number }[];
  },
): { discountPaise: number; ruleId: string | null; ruleName: string | null } {
  let best = { discountPaise: 0, ruleId: null as string | null, ruleName: null as string | null };
  for (const rule of rules) {
    if (!rule.active) continue;
    if (rule.outletId && rule.outletId !== ctx.outletId) continue;
    if (rule.brandId && rule.brandId !== ctx.brandId) continue;
    const tz = isValidTimezone(rule.timezone) ? rule.timezone : "UTC";
    const { dayOfWeek, minuteOfDay } = localDayAndMinute(ctx.at, tz);
    if (!rule.daysOfWeek.includes(dayOfWeek)) continue;
    if (minuteOfDay < rule.startMinute || minuteOfDay >= rule.endMinute) continue;

    const eligibleBase = rule.dishId
      ? ctx.items.filter(i => i.dishId === rule.dishId).reduce((s, i) => s + Math.max(0, i.linePaise), 0)
      : ctx.items.reduce((s, i) => s + Math.max(0, i.linePaise), 0);
    if (eligibleBase <= 0) continue;

    let discount = 0;
    if (rule.discountType === "PERCENT") {
      discount = Math.floor((eligibleBase * Math.min(90, Math.max(0, rule.discountValue))) / 100);
    } else if (rule.discountType === "FIXED_PAISE") {
      discount = Math.min(eligibleBase, Math.max(0, rule.discountValue));
    }
    if (discount > best.discountPaise) {
      best = { discountPaise: discount, ruleId: rule.id, ruleName: rule.name };
    }
  }
  return best;
}

happyHourRouter.get("/happy-hour/rules", requireRoles(...ROLE_GROUPS.reports), route(async (req, res) => {
  const user = getSessionUser(res);
  if (!user.companyId && !user.singleCompany) { res.json([]); return; }
  const rules = await db.happyHourRule.findMany({
    where: {
      ...(user.companyId ? { companyId: user.companyId } : {}),
      ...(user.outletId ? { OR: [{ outletId: null }, { outletId: user.outletId }] } : {}),
    },
    orderBy: [{ createdAt: "desc" }],
  });
  res.json({
    featureEnabled: process.env.ENABLE_HAPPY_HOUR === "true",
    rules,
  });
}));

// Inactive by default until client approves schedule & discount values.
happyHourRouter.post("/happy-hour/rules", requireRoles("ADMIN"), route(async (req, res) => {
  const user = getSessionUser(res);
  if (!user.companyId) {
    res.status(400).json({ error: "Company scope required to create a Happy Hour rule." }); return;
  }
  const name = typeof req.body?.name === "string" ? req.body.name.trim().slice(0, 100) : "";
  const discountType = req.body?.discountType === "PERCENT" || req.body?.discountType === "FIXED_PAISE"
    ? req.body.discountType
    : "";
  const discountValue = Number(req.body?.discountValue);
  const startMinute = Number(req.body?.startMinute);
  const endMinute = Number(req.body?.endMinute);
  const timezone = typeof req.body?.timezone === "string" && req.body.timezone.trim() ? req.body.timezone.trim() : "UTC";
  const daysOfWeek = Array.isArray(req.body?.daysOfWeek)
    ? [...new Set(req.body.daysOfWeek.map(Number).filter((d: number) => Number.isInteger(d) && d >= 0 && d <= 6))] as number[]
    : [0, 1, 2, 3, 4, 5, 6];
  const outletId = typeof req.body?.outletId === "string" && req.body.outletId.trim() ? req.body.outletId.trim() : null;
  const brandId = typeof req.body?.brandId === "string" && req.body.brandId.trim() ? req.body.brandId.trim() : null;
  const dishId = typeof req.body?.dishId === "string" && req.body.dishId.trim() ? req.body.dishId.trim() : null;

  if (!name || !discountType || !Number.isInteger(discountValue) || discountValue <= 0 ||
      (discountType === "PERCENT" && discountValue > 90) ||
      !Number.isInteger(startMinute) || !Number.isInteger(endMinute) ||
      startMinute < 0 || startMinute >= endMinute || endMinute > 1440 ||
      !daysOfWeek.length || !isValidTimezone(timezone)) {
    res.status(400).json({ error: "Provide valid name, discountType/value, start/end minutes (0-1440), daysOfWeek, and timezone." }); return;
  }
  if (user.outletId && outletId !== user.outletId) {
    res.status(404).json({ error: "Outlet not found." }); return;
  }
  if (outletId) {
    const outlet = await db.outlet.findUnique({ where: { id: outletId } });
    if (!outlet || !assertCompanyScope(user, outlet.companyId) || !assertOutletScope(user, outlet.id)) {
      res.status(404).json({ error: "Outlet not found." }); return;
    }
  }
  if (brandId) {
    const brand = await db.brand.findUnique({ where: { id: brandId }, select: { id: true } });
    if (!brand) { res.status(404).json({ error: "Brand not found." }); return; }
  }
  if (dishId) {
    const dish = await db.dish.findUnique({
      where: { id: dishId },
      select: { id: true, companyId: true, brandId: true },
    });
    if (!dish || (dish.companyId && !assertCompanyScope(user, dish.companyId))) {
      res.status(404).json({ error: "Dish not found." }); return;
    }
    if (brandId && dish.brandId !== brandId) {
      res.status(400).json({ error: "The selected dish does not belong to the selected brand." }); return;
    }
  }

  // Explicitly defaults active=false unless caller passes active: true under approved rollout.
  const active = req.body?.active === true;
  const created = await db.happyHourRule.create({
    data: {
      companyId: user.companyId,
      outletId,
      brandId,
      dishId,
      name,
      discountType,
      discountValue,
      startMinute,
      endMinute,
      daysOfWeek,
      timezone,
      active,
      createdBy: user.name || user.email,
    },
  });
  res.status(201).json(created);
}));

happyHourRouter.patch("/happy-hour/rules/:id", requireRoles("ADMIN"), route(async (req, res) => {
  const user = getSessionUser(res);
  const existing = await db.happyHourRule.findUnique({ where: { id: req.params.id } });
  if (!existing || !assertCompanyScope(user, existing.companyId) ||
      (user.outletId && existing.outletId !== user.outletId)) {
    res.status(404).json({ error: "Happy Hour rule not found." }); return;
  }
  if (typeof req.body?.active !== "boolean") {
    res.status(400).json({ error: "Provide active boolean to update rule status." }); return;
  }
  const updated = await db.happyHourRule.update({
    where: { id: existing.id },
    data: { active: req.body.active },
  });
  res.json(updated);
}));
