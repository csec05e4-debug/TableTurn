const test = require("node:test");
const assert = require("node:assert/strict");
const net = require("node:net");
const { spawn } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const { PrismaClient } = require("@prisma/client");

// Unit tests for report API date validation (always run, no DB required).
test("Report API accepts real calendar dates and rejects impossible dates", () => {
  const { isValidReportDate } = require("../dist/reports.js");
  assert.equal(isValidReportDate("2026-12-29"), true);
  assert.equal(isValidReportDate("2024-02-29"), true);
  assert.equal(isValidReportDate("2025-02-29"), false);
  assert.equal(isValidReportDate("2026-02-31"), false);
  assert.equal(isValidReportDate("2026-13-01"), false);
  assert.equal(isValidReportDate("29-12-2026"), false);
  assert.equal(isValidReportDate(null), false);

  const { resolveDayBounds } = require("../dist/reports.js");
  const springForward = resolveDayBounds("2026-03-08", "America/New_York");
  assert.equal(springForward.start.toISOString(), "2026-03-08T05:00:00.000Z");
  assert.equal(springForward.end.toISOString(), "2026-03-09T03:59:59.999Z");
  assert.equal(springForward.end.getTime() - springForward.start.getTime() + 1, 23 * 60 * 60 * 1000);
  const fallBack = resolveDayBounds("2026-11-01", "America/New_York");
  assert.equal(fallBack.start.toISOString(), "2026-11-01T04:00:00.000Z");
  assert.equal(fallBack.end.toISOString(), "2026-11-02T04:59:59.999Z");
  assert.equal(fallBack.end.getTime() - fallBack.start.getTime() + 1, 25 * 60 * 60 * 1000);
});

test("Menu import rejects string-valued vegetarian flags instead of coercing them", () => {
  const { buildStagedImportRows } = require("../dist/importProcessor.js");
  const result = buildStagedImportRows(
    [{ sku: "BOOL-1", brand: "Bowlful", name: "Ambiguous Veg Dish", isVeg: "false", prepMinutes: 10, sitePricePaise: 1000, zomatoPricePaise: 1000, swiggyPricePaise: 1000, packagingCode: "PKG", bases: [] }],
    [{ name: "Ambiguous Base", isVeg: "false", station: "Curry Station" }],
  );
  assert.equal(result.errorRows, 2);
  assert.ok(result.stagedRows.every(row => row.status === "ERROR" && row.approved === false));
  assert.ok(result.stagedRows.some(row => row.errors.includes("Dish isVeg must be a boolean.")));
  assert.ok(result.stagedRows.some(row => row.errors.includes("Base isVeg must be a boolean.")));
});

// Unit tests for Workstream 4 Happy Hour evaluator (always run, no DB required).
test("Happy Hour evaluator enforces eligibility, windows, timezone, and non-stacking", () => {
  const { evaluateHappyHourDiscount } = require("../dist/happyHour.js");
  // 2026-12-29T10:30:00Z = 16:00 IST (Tuesday, dayOfWeek = 2, minuteOfDay = 960)
  const at = new Date("2026-12-29T10:30:00.000Z");
  const rules = [
    { id: "r-inactive", name: "Inactive", outletId: null, brandId: null, dishId: null, discountType: "PERCENT", discountValue: 50, startMinute: 900, endMinute: 1080, daysOfWeek: [2], timezone: "Asia/Kolkata", active: false },
    { id: "r-pct10", name: "10% Off", outletId: "out-1", brandId: "b-1", dishId: null, discountType: "PERCENT", discountValue: 10, startMinute: 900, endMinute: 1080, daysOfWeek: [2], timezone: "Asia/Kolkata", active: true },
    { id: "r-fixed", name: "Rs 30 Off Bowl", outletId: "out-1", brandId: "b-1", dishId: "d-1", discountType: "FIXED_PAISE", discountValue: 3000, startMinute: 900, endMinute: 1080, daysOfWeek: [2], timezone: "Asia/Kolkata", active: true },
    { id: "r-end", name: "Ended Window", outletId: "out-1", brandId: "b-1", dishId: null, discountType: "PERCENT", discountValue: 80, startMinute: 600, endMinute: 960, daysOfWeek: [2], timezone: "Asia/Kolkata", active: true },
  ];

  // Picks single highest eligible rule (non-stacking: 3000 > 10% of 20000=2000), ignores inactive & end-boundary (960 >= 960).
  const hit = evaluateHappyHourDiscount(rules, { at, outletId: "out-1", brandId: "b-1", items: [{ dishId: "d-1", linePaise: 20000 }] });
  assert.equal(hit.discountPaise, 3000);
  assert.equal(hit.ruleId, "r-fixed");

  // Ineligible dish gets 10% brand rule instead of dish rule.
  const brandOnly = evaluateHappyHourDiscount(rules, { at, outletId: "out-1", brandId: "b-1", items: [{ dishId: "d-other", linePaise: 20000 }] });
  assert.equal(brandOnly.discountPaise, 2000);
  assert.equal(brandOnly.ruleId, "r-pct10");

  // Wrong outlet returns 0.
  const wrongOutlet = evaluateHappyHourDiscount(rules, { at, outletId: "out-2", brandId: "b-1", items: [{ dishId: "d-1", linePaise: 20000 }] });
  assert.equal(wrongOutlet.discountPaise, 0);
});

const testDbUrl = process.env.TEST_DATABASE_URL;
if (testDbUrl && /^\/tableturn_test_[a-z0-9_]+$/.test(new URL(testDbUrl).pathname)) {
  async function startServer(port, secret) {
    const child = spawn(process.execPath, ["dist/server.js"], {
      env: {
        ...process.env,
        DATABASE_URL: testDbUrl,
        PORT: String(port),
        NODE_ENV: "test",
        COOKIE_SECURE: "false",
        JWT_SECRET: secret,
        ENABLE_ORDER_WORKFLOWS: "true",
      },
      stdio: "ignore",
    });
    const base = `http://127.0.0.1:${port}/api/v1`;
    for (let i = 0; i < 80; i++) {
      try { if ((await fetch(base + "/health")).ok) return { child, base }; } catch {}
      await new Promise(r => setTimeout(r, 100));
    }
    child.kill();
    throw new Error("Server failed to start");
  }

  async function pickPort() {
    const s = net.createServer();
    const p = await new Promise(resolve => s.listen(0, "127.0.0.1", () => resolve(s.address().port)));
    await new Promise(resolve => s.close(resolve));
    return p;
  }

  test("Workstreams 2, 3, 4: closed-day immutability, app handover code, Happy Hour inactive default", { timeout: 90000 }, async () => {
    const db = new PrismaClient({ datasources: { db: { url: testDbUrl } } });
    const { hashPassword } = require("../dist/password.js");
    const secret = randomBytes(48).toString("hex");
    const port = await pickPort();
    const srv = await startServer(port, secret);
    const call = async (p, method = "GET", body, cookie) => {
      const r = await fetch(srv.base + p, {
        method,
        headers: {
          ...(body !== undefined ? { "content-type": "application/json" } : {}),
          ...(cookie ? { cookie } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      return { status: r.status, data: await r.json().catch(() => ({})) };
    };
    const mkUser = async (tag, role, companyId, outletId = null) => {
      const email = `${tag.toLowerCase()}-${randomBytes(4).toString("hex")}@example.test`;
      const password = "StrongPassword123!";
      const passwordHash = await hashPassword(password);
      await db.user.create({ data: { name: tag, email, passwordHash, role, companyId, outletId } });
      const login = await fetch(srv.base + "/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      assert.equal(login.status, 200);
      return login.headers.get("set-cookie").split(";")[0];
    };

    try {
      const compA = await db.company.create({ data: { name: "WS Kitchen A" } });
      const compB = await db.company.create({ data: { name: "WS Kitchen B" } });
      const hsr = await db.outlet.create({ data: { name: "WS HSR", companyId: compA.id } });
      const wf = await db.outlet.create({ data: { name: "WS Whitefield", companyId: compA.id } });
      const bowlful = await db.brand.upsert({ where: { name: "Bowlful" }, create: { name: "Bowlful" }, update: {} });
      const dish = await db.dish.create({
        data: {
          companyId: compA.id, brandId: bowlful.id, sku: `WS-${randomBytes(3).toString("hex")}`,
          name: "WS Test Bowl", isVeg: true, prepMinutes: 12, sitePricePaise: 20000, appPricePaise: 22000, approved: true,
        },
      });
      const wrapStreet = await db.brand.upsert({ where: { name: "WrapStreet" }, create: { name: "WrapStreet" }, update: {} });
      const wrapDish = await db.dish.create({
        data: {
          companyId: compA.id, brandId: wrapStreet.id, sku: `WS-WRAP-${randomBytes(3).toString("hex")}`,
          name: "WS Test Wrap", isVeg: true, prepMinutes: 10, sitePricePaise: 15000, appPricePaise: 16000, approved: true,
        },
      });
      const adminA = await mkUser("wsadminA", "ADMIN", compA.id);
      const viewerA = await mkUser("wsviewA", "VIEWER", compA.id);
      const adminB = await mkUser("wsadminB", "ADMIN", compB.id);
      const unassignedAdmin = await mkUser("wsUnassignedAdmin", "ADMIN", null);
      const outletAdmin = await mkUser("wsOutletAdmin", "ADMIN", compA.id, hsr.id);
      const operatorA = await mkUser("wsOperatorA", "OPERATOR", compA.id, hsr.id);
      const onboardingOperator = await mkUser("wsOnboardingOperator", "OPERATOR", compA.id);

      // Unassigned legacy admins fail closed once multiple companies exist.
      assert.equal((await call("/users", "GET", undefined, unassignedAdmin)).status, 404);
      assert.equal((await call("/companies", "POST", { name: "Unscoped Company" }, unassignedAdmin)).status, 404);
      const adminBRecord = await db.user.findFirst({ where: { name: "wsadminB" } });
      assert.ok(adminBRecord);
      assert.equal((await call(`/users/${adminBRecord.id}/role`, "PATCH", { role: "VIEWER" }, unassignedAdmin)).status, 404);

      // Admins and onboarding operators can create outlets; viewers cannot.
      assert.equal((await call("/outlets", "POST", { name: "Viewer Outlet", companyId: compA.id }, viewerA)).status, 403);
      assert.equal((await call("/outlets", "POST", { name: "Cross Tenant Outlet", companyId: compB.id }, viewerA)).status, 403);
      assert.equal((await call("/outlets", "POST", { name: "WS Outlet Scoped Denied", companyId: compA.id }, operatorA)).status, 403);
      const operatorOutlet = await call("/outlets", "POST", { name: "WS Operator Onboarding Outlet", companyId: compA.id }, onboardingOperator);
      assert.equal(operatorOutlet.status, 201);
      assert.equal(operatorOutlet.data.companyId, compA.id);
      const createdOutlet = await call("/outlets", "POST", { name: "WS Admin Created Outlet", companyId: compA.id }, adminA);
      assert.equal(createdOutlet.status, 201);
      assert.equal(createdOutlet.data.companyId, compA.id);

      // Sold-out controls are limited to kitchen leadership, not general viewers.
      const sharedBase = await db.base.create({ data: { name: `WS Base ${randomBytes(3).toString("hex")}`, items: ["Rice"], isVeg: true } });
      assert.equal((await call(`/outlets/${hsr.id}/bases/${sharedBase.id}/status`, "PUT", { soldOut: true }, viewerA)).status, 403);
      assert.equal((await call(`/outlets/${hsr.id}/veg-mini`, "PUT", { soldOut: true }, viewerA)).status, 403);
      assert.equal((await call(`/outlets/${hsr.id}/bases/${sharedBase.id}/status`, "PUT", { soldOut: true }, operatorA)).status, 200);
      assert.equal((await call(`/outlets/${hsr.id}/veg-mini`, "PUT", { soldOut: true }, operatorA)).status, 200);
      assert.equal((await call(`/outlets/${hsr.id}/bases/${sharedBase.id}/status`, "PUT", { soldOut: true }, adminA)).status, 200);
      assert.equal((await db.outletBaseStatus.findUnique({ where: { outletId_baseId: { outletId: hsr.id, baseId: sharedBase.id } } })).soldOut, true);

      // ── Workstream 3: App-provided 4-digit handover code ──
      const badCode = await call("/orders", "POST", {
        outletId: hsr.id, brand: "Bowlful", source: "ZOMATO", appOrderNo: `ZBAD-${randomBytes(2).toString("hex")}`,
        handoverCode: "12ab",
        items: [{ dishId: dish.id, name: dish.name, quantity: 1, prepMinutes: 12, isVeg: true }],
      }, adminA);
      assert.equal(badCode.status, 400);

      const appOrd = await call("/orders", "POST", {
        outletId: hsr.id, brand: "Bowlful", source: "ZOMATO", appOrderNo: `ZOK-${randomBytes(3).toString("hex")}`,
        handoverCode: "4827",
        items: [{ dishId: dish.id, name: dish.name, quantity: 1, prepMinutes: 12, isVeg: true }],
      }, adminA);
      assert.equal(appOrd.status, 201);
      assert.equal(appOrd.data.handoverCode, "4827");
      assert.equal(appOrd.data.handoverCodeMasked, "••27");
      assert.equal(appOrd.data.totalPaise, 22000);
      assert.equal(appOrd.data.discountPaise, 0, "Happy Hour must stay disabled by default");

      // GET /orders/:id never leaks the full handover code.
      const fetched = await call(`/orders/${appOrd.data.id}`, "GET", undefined, adminA);
      assert.equal(fetched.status, 200);
      assert.equal(fetched.data.handoverCode, undefined);
      assert.equal(fetched.data.handoverCodeMasked, "••27");

      // Pack & handover verify app-provided code.
      assert.equal((await call(`/kitchen/tickets/${appOrd.data.tickets[0].id}/ready`, "POST", undefined, adminA)).status, 200);
      assert.equal((await call(`/orders/${appOrd.data.id}/pack-item`, "POST", {
        itemId: appOrd.data.items[0].id, orderNumber: appOrd.data.orderNumber, brandName: "Bowlful",
      }, adminA)).status, 200);
      assert.equal((await call(`/orders/${appOrd.data.id}/handover`, "POST", { code: "0000" }, adminA)).status, 403);
      assert.equal((await call(`/orders/${appOrd.data.id}/handover`, "POST", { code: "4827" }, adminA)).status, 200);

      // Add a Whitefield order and cancel it for group/cancelled accounting.
      const wfOrd = await call("/orders", "POST", {
        outletId: wf.id, brand: "Bowlful", source: "DIRECT",
        items: [{ dishId: dish.id, name: dish.name, quantity: 1, prepMinutes: 10, isVeg: true }],
      }, adminA);
      assert.equal(wfOrd.status, 201);
      assert.equal((await call(`/orders/${wfOrd.data.id}/cancel`, "POST", { note: "WS test cancel" }, adminA)).status, 200);

      // ── Workstream 2: Outlet summary, group summary, concurrent close, audited adjustment ──
      const today = new Date().toISOString().slice(0, 10);
      const hsrSum = await call(`/reports/day?date=${today}&outletId=${hsr.id}`, "GET", undefined, adminA);
      assert.equal(hsrSum.status, 200);
      assert.equal(hsrSum.data.totalOrders, 1);
      assert.equal(hsrSum.data.cancelledOrders, 0);

      const groupSum = await call(`/reports/day?date=${today}`, "GET", undefined, adminA);
      assert.equal(groupSum.status, 200);
      assert.equal(groupSum.data.totalOrders, 2);
      assert.equal(groupSum.data.cancelledOrders, 1);
      assert.equal(groupSum.data.bySource.ZOMATO, 1);
      assert.equal(groupSum.data.bySource.DIRECT, 1);

      // Concurrent close race: strictly [201, 409].
      const [c1, c2] = await Promise.all([
        call("/reports/day/close", "POST", { date: today, outletId: hsr.id, tz: "UTC" }, adminA),
        call("/reports/day/close", "POST", { date: today, outletId: hsr.id, tz: "UTC" }, adminA),
      ]);
      assert.deepEqual([c1.status, c2.status].sort((a, b) => a - b), [201, 409]);
      const snap = c1.status === 201 ? c1.data : c2.data;

      // Cross-company cannot view or adjust Company A closed snapshot.
      assert.equal((await call(`/reports/closed-days/${snap.id}/adjustments`, "POST", { reason: "Rival hack", deltaSalesPaise: -100 }, adminB)).status, 404);

      // Audited adjustment preserves original snapshot figures verbatim.
      const adj = await call(`/reports/closed-days/${snap.id}/adjustments`, "POST", {
        reason: "Corrected cash rounding", deltaSalesPaise: -50, note: "Verified receipt",
      }, adminA);

      // Outlet-scoped administrators cannot adjust another outlet's closed snapshot.
      const wfClose = await call("/reports/day/close", "POST", { date: today, outletId: wf.id, tz: "UTC" }, adminA);
      assert.equal(wfClose.status, 201);
      assert.equal((await call(`/reports/closed-days/${wfClose.data.id}/adjustments`, "POST", {
        reason: "Cross-outlet adjustment", deltaSalesPaise: 100,
      }, outletAdmin)).status, 404);
      assert.equal(adj.status, 201);
      const afterClose = await call(`/reports/day?date=${today}&outletId=${hsr.id}`, "GET", undefined, adminA);
      assert.equal(afterClose.data.closedSnapshot.totalSalesPaise, 22000, "Original snapshot must remain immutable");
      assert.equal(afterClose.data.closedSnapshot.adjustments.length, 1);

      // ── Workstream 4: Happy Hour config RBAC & default inactive ──
      assert.equal((await call("/happy-hour/rules", "POST", {
        name: "Unauthorized", discountType: "PERCENT", discountValue: 10, startMinute: 900, endMinute: 1080,
      }, viewerA)).status, 403);
      const rule = await call("/happy-hour/rules", "POST", {
        name: "Proposed 10%", discountType: "PERCENT", discountValue: 10, startMinute: 900, endMinute: 1080, timezone: "Asia/Kolkata",
      }, adminA);
      assert.equal(rule.status, 201);
      assert.equal(rule.data.active, false, "Happy Hour rule must default to inactive");
      assert.equal((await call("/happy-hour/rules", "POST", {
        name: "Unknown brand", discountType: "PERCENT", discountValue: 10, startMinute: 900, endMinute: 1080, brandId: "missing-brand",
      }, adminA)).status, 404);
      assert.equal((await call("/happy-hour/rules", "POST", {
        name: "Mismatched dish brand", discountType: "PERCENT", discountValue: 10, startMinute: 900, endMinute: 1080,
        brandId: bowlful.id, dishId: wrapDish.id,
      }, adminA)).status, 400);
      assert.equal((await call(`/happy-hour/rules/${rule.data.id}`, "PATCH", { active: true }, adminB)).status, 404);

      // Outlet-scoped admins cannot create company-wide or another outlet's Happy Hour rules.
      assert.equal((await call("/happy-hour/rules", "POST", {
        name: "Cross-outlet", discountType: "PERCENT", discountValue: 10, startMinute: 900, endMinute: 1080, outletId: wf.id,
      }, outletAdmin)).status, 404);
      assert.equal((await call("/happy-hour/rules", "POST", {
        name: "Company-wide from outlet", discountType: "PERCENT", discountValue: 10, startMinute: 900, endMinute: 1080,
      }, outletAdmin)).status, 404);
      const scopedRule = await call("/happy-hour/rules", "POST", {
        name: "HSR only", discountType: "PERCENT", discountValue: 5, startMinute: 900, endMinute: 1080, outletId: hsr.id,
      }, outletAdmin);
      assert.equal(scopedRule.status, 201);
      assert.equal((await call(`/happy-hour/rules/${rule.data.id}`, "PATCH", { active: true }, outletAdmin)).status, 404);
      assert.equal((await call(`/happy-hour/rules/${scopedRule.data.id}`, "PATCH", { active: true }, outletAdmin)).status, 200);
      const scopedRules = await call("/happy-hour/rules", "GET", undefined, outletAdmin);
      assert.equal(scopedRules.status, 200);
      assert.ok(scopedRules.data.rules.every(r => r.outletId === null || r.outletId === hsr.id));
    } finally {
      srv.child.kill();
      await db.$disconnect();
    }
  });
}
