const test = require("node:test");
const assert = require("node:assert/strict");
const net = require("node:net");
const { spawn } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const { PrismaClient } = require("@prisma/client");

const testDbUrl = process.env.TEST_DATABASE_URL;
if (testDbUrl && /^\/tableturn_test_[a-z0-9_]+$/.test(new URL(testDbUrl).pathname)) {
  test("Release 1.0 BRD acceptance: isolation, roles, catalog, pricing, D-32, imports, reports, guest menu", { timeout: 90000 }, async () => {
    const db = new PrismaClient({ datasources: { db: { url: testDbUrl } } });
    const reservation = net.createServer();
    const port = await new Promise(resolve => reservation.listen(0, "127.0.0.1", () => resolve(reservation.address().port)));
    await new Promise(resolve => reservation.close(resolve));
    const secret = randomBytes(48).toString("hex");
    const child = spawn(process.execPath, ["dist/server.js"], {
      env: { ...process.env, DATABASE_URL: testDbUrl, PORT: String(port), NODE_ENV: "test", COOKIE_SECURE: "false", JWT_SECRET: secret, ENABLE_ORDER_WORKFLOWS: "true" },
      stdio: "ignore",
    });
    const base = "http://127.0.0.1:" + port + "/api/v1";
    const call = async (p, method = "GET", body, cookie) => {
      const r = await fetch(base + p, {
        method,
        headers: {
          ...(body !== undefined ? { "content-type": "application/json" } : {}),
          ...(cookie ? { cookie } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const text = await r.text();
      let data;
      try { data = JSON.parse(text); } catch { data = text; }
      return { status: r.status, data, cookie: r.headers.get("set-cookie")?.split(";")[0] };
    };
    try {
      for (let i = 0; i < 80; i++) {
        try { if ((await fetch(base + "/health")).ok) break; } catch {}
        await new Promise(r => setTimeout(r, 100));
      }

      const { hashPassword } = require("../dist/password.js");
      const pw = "R1TestPassword123!";
      const pwHash = await hashPassword(pw);

      // Setup two completely separate companies and outlets for R3 tenant isolation tests.
      const compA = await db.company.findFirst({ where: { name: "Bowlful Kitchens Pvt. Ltd." } });
      assert.ok(compA, "Seeded Bowlful company must exist");
      const hsr = await db.outlet.findFirst({ where: { companyId: compA.id, name: "HSR" } });
      const wf = await db.outlet.findFirst({ where: { companyId: compA.id, name: "Whitefield" } });
      assert.ok(hsr && wf);

      const compB = await db.company.create({ data: { name: "Rival Kitchens Test Co" } });
      const rivalOutlet = await db.outlet.create({ data: { name: "Indiranagar Rival", companyId: compB.id } });

      // Ensure Veg Mini base is available at both outlets for this test.
      const vegMini = await db.base.findUnique({ where: { name: "Veg Mini" } });
      assert.ok(vegMini);
      await db.outletBaseStatus.upsert({
        where: { outletId_baseId: { outletId: hsr.id, baseId: vegMini.id } },
        create: { outletId: hsr.id, baseId: vegMini.id, soldOut: false },
        update: { soldOut: false },
      });
      await db.outletBaseStatus.upsert({
        where: { outletId_baseId: { outletId: wf.id, baseId: vegMini.id } },
        create: { outletId: wf.id, baseId: vegMini.id, soldOut: false },
        update: { soldOut: false },
      });

      // Create a non-veg base to test R6 strict veg-against-all-bases rule.
      await db.base.upsert({
        where: { name: "Chicken Gravy Test" },
        create: { name: "Chicken Gravy Test", isVeg: false, station: "Curry Station", items: ["Chicken"] },
        update: { isVeg: false },
      });

      const mkUser = async (tag, role, companyId = null, outletId = null) => {
        const email = `${tag.toLowerCase()}-${randomBytes(4).toString("hex")}@example.test`;
        await db.user.create({ data: { name: tag, email, passwordHash: pwHash, role, companyId, outletId } });
        const login = await call("/auth/login", "POST", { email, password: pw });
        assert.equal(login.status, 200, `Login failed for ${tag}: ${JSON.stringify(login.data)}`);
        return login.cookie;
      };

      const adminA = await mkUser("adminA", "ADMIN", compA.id, null);
      const shiftLeadA = await mkUser("leadA", "SHIFT_LEAD", compA.id, hsr.id);
      const orderDeskA = await mkUser("deskA", "ORDER_DESK", compA.id, hsr.id);
      const viewerA = await mkUser("viewerA", "VIEWER", compA.id, hsr.id);
      const adminB = await mkUser("adminB", "ADMIN", compB.id, null);

      // 1. R3: Strict cross-company tenant isolation returns 404 (not 200/403).
      assert.equal((await call(`/companies/${compB.id}`, "GET", undefined, adminA)).status, 404);
      assert.equal((await call(`/outlets/${rivalOutlet.id}`, "GET", undefined, adminA)).status, 404);
      assert.equal((await call(`/outlets/${rivalOutlet.id}/veg-mini`, "PUT", { soldOut: true }, adminA)).status, 404);
      assert.equal((await call(`/outlets/${rivalOutlet.id}/switch-off-list`, "GET", undefined, adminA)).status, 404);
      assert.equal((await call(`/reports/day?outletId=${rivalOutlet.id}`, "GET", undefined, adminA)).status, 404);
      assert.equal((await call(`/outlets/${hsr.id}`, "GET", undefined, adminB)).status, 404);
      const listA = await call("/companies", "GET", undefined, adminA);
      assert.deepEqual(listA.data.map(c => c.id), [compA.id]);

      // 1b. Legacy unassigned user (companyId = null) MUST fail closed when 2+ companies exist.
      const legacyNull = await mkUser("legacyNull", "OPERATOR", null, null);
      assert.deepEqual((await call("/companies", "GET", undefined, legacyNull)).data, []);
      assert.deepEqual((await call("/outlets", "GET", undefined, legacyNull)).data, []);
      assert.deepEqual((await call("/orders", "GET", undefined, legacyNull)).data, []);
      assert.equal((await call(`/companies/${compA.id}`, "GET", undefined, legacyNull)).status, 404);
      assert.equal((await call(`/companies/${compB.id}`, "GET", undefined, legacyNull)).status, 404);
      assert.equal((await call(`/outlets/${hsr.id}`, "GET", undefined, legacyNull)).status, 404);
      assert.equal((await call(`/outlets/${rivalOutlet.id}`, "GET", undefined, legacyNull)).status, 404);

      // 1c. R19: 3 wrong handover codes persist HANDOVER_LOCKED OrderAuditEvent scoped strictly to company/outlet Shift Lead.
      const lockOrder = await call("/orders", "POST", {
        outletId: hsr.id, brand: "Bowlful", source: "DIRECT",
        items: [{ name: "Lock Test Bowl", quantity: 1, prepMinutes: 10, isVeg: true }],
      }, orderDeskA);
      assert.equal(lockOrder.status, 201);
      await db.order.update({ where: { id: lockOrder.data.id }, data: { status: "PACKED", readyAt: new Date(), packedAt: new Date() } });
      const badCode = lockOrder.data.handoverCode === "0000" ? "0001" : "0000";
      assert.equal((await call(`/orders/${lockOrder.data.id}/handover`, "POST", { code: badCode }, orderDeskA)).status, 403);
      assert.equal((await call(`/orders/${lockOrder.data.id}/handover`, "POST", { code: badCode }, orderDeskA)).status, 403);
      const lockRes = await call(`/orders/${lockOrder.data.id}/handover`, "POST", { code: badCode }, orderDeskA);
      assert.equal(lockRes.status, 423);
      assert.equal(lockRes.data.code, "HANDOVER_LOCKED");

      const auditOk = await call(`/orders/${lockOrder.data.id}/audit-events`, "GET", undefined, shiftLeadA);
      assert.equal(auditOk.status, 200);
      const lockEv = auditOk.data.auditEvents.find(e => e.action === "HANDOVER_LOCKED");
      assert.ok(lockEv, "Expected persisted HANDOVER_LOCKED audit event");
      assert.equal(lockEv.actorRole, "ORDER_DESK");
      assert.equal(lockEv.metadata.attempts, 3);
      assert.equal(lockEv.metadata.outletId, hsr.id);
      assert.equal((await call(`/orders/${lockOrder.data.id}/audit-events`, "GET", undefined, orderDeskA)).status, 403);
      assert.equal((await call(`/orders/${lockOrder.data.id}/audit-events`, "GET", undefined, adminB)).status, 404);
      const shiftLeadWf = await mkUser("leadWf", "SHIFT_LEAD", compA.id, wf.id);
      assert.equal((await call(`/orders/${lockOrder.data.id}/audit-events`, "GET", undefined, shiftLeadWf)).status, 404);

      // 1d. Order cancellation: mandatory note, RBAC, tenant isolation, audit persistence, repeat & post-handover prevention.
      assert.equal((await call(`/orders/${lockOrder.data.id}/cancel`, "POST", { note: "" }, shiftLeadA)).status, 400);
      assert.equal((await call(`/orders/${lockOrder.data.id}/cancel`, "POST", { note: "Customer called" }, orderDeskA)).status, 403);
      assert.equal((await call(`/orders/${lockOrder.data.id}/cancel`, "POST", { note: "Rival attempt" }, adminB)).status, 404);
      assert.equal((await call(`/orders/${lockOrder.data.id}/cancel`, "POST", { note: "Wrong outlet" }, shiftLeadWf)).status, 404);
      const cancelled = await call(`/orders/${lockOrder.data.id}/cancel`, "POST", { note: "Customer requested cancel" }, shiftLeadA);
      assert.equal(cancelled.status, 200);
      assert.equal(cancelled.data.cancelled, true);
      assert.equal((await call(`/orders/${lockOrder.data.id}/cancel`, "POST", { note: "Repeat cancel" }, shiftLeadA)).status, 409);
      const cancelAudit = await call(`/orders/${lockOrder.data.id}/audit-events`, "GET", undefined, shiftLeadA);
      const cancelEv = cancelAudit.data.auditEvents.find(e => e.action === "ORDER_CANCELLED");
      assert.ok(cancelEv, "Expected persisted ORDER_CANCELLED audit event");
      assert.equal(cancelEv.reason, "Customer requested cancel");
      assert.equal(cancelEv.actorRole, "SHIFT_LEAD");
      // Existing HANDOVER_LOCKED audit event must still be preserved!
      assert.ok(cancelAudit.data.auditEvents.some(e => e.action === "HANDOVER_LOCKED"));

      // 2. R5: Stations CRUD & role checks.
      assert.equal((await call("/stations", "POST", { outletId: hsr.id, name: "Veg Mini Station" }, viewerA)).status, 403);
      const st = await call("/stations", "POST", { outletId: hsr.id, name: "Veg Mini Station", code: "VM-1" }, adminA);
      assert.equal(st.status, 201);
      assert.equal((await call(`/stations?outletId=${hsr.id}`, "GET", undefined, shiftLeadA)).status, 200);

      // 3. R4/R6/R7: Dish creation validates veg against all bases & applies higher app price rule.
      const badVeg = await call("/dishes", "POST", {
        brand: "Bowlful", sku: "BO-BADVEG", name: "Fake Veg Bowl", isVeg: true, prepMinutes: 15,
        bases: [{ baseName: "Veg Mini" }, { baseName: "Chicken Gravy Test" }],
      }, adminA);
      assert.equal(badVeg.status, 400);
      assert.match(badVeg.data.error, /non-vegetarian/i);

      const goodDish = await call("/dishes", "POST", {
        brand: "Bowlful", sku: "BO-TEST-1", name: "Classic Veg Mini Bowl", isVeg: true, prepMinutes: 12,
        sitePricePaise: 14900, zomatoPricePaise: 19900, swiggyPricePaise: 21500, approved: true,
        bases: [{ baseName: "Veg Mini" }],
      }, adminA);
      assert.equal(goodDish.status, 201);
      assert.equal(goodDish.data.appPricePaise, 21500);
      assert.equal(goodDish.data.appPriceConflict, true);

      // 4. R12 & R11: Server-side pricing ignores client totals; DIRECT adds +3 min buffer; ZOMATO honors appPromisedAt.
      const beforeDirect = Date.now();
      const directOrder = await call("/orders", "POST", {
        outletId: hsr.id, brand: "Bowlful", source: "DIRECT",
        totalPaise: 1, subtotalPaise: 1, pricePaise: 1, // tampered values must be ignored!
        items: [{ dishId: goodDish.data.id, name: "Classic Veg Mini Bowl", quantity: 2, prepMinutes: 12, isVeg: true, baseName: "Veg Mini" }],
      }, orderDeskA);
      assert.equal(directOrder.status, 201);
      assert.equal(directOrder.data.subtotalPaise, 29800);
      assert.equal(directOrder.data.totalPaise, 29800);
      const directDiffMin = Math.round((new Date(directOrder.data.promisedAt).getTime() - beforeDirect) / 60_000);
      assert.ok(directDiffMin >= 14 && directDiffMin <= 16, `Expected ~15 min (12+3), got ${directDiffMin}`);

      const customAppPromise = new Date(Date.now() + 25 * 60_000).toISOString();
      const appOrder = await call("/orders", "POST", {
        outletId: hsr.id, brand: "Bowlful", source: "ZOMATO", appOrderNo: "ZOM-R1-001", appPromisedAt: customAppPromise,
        items: [{ dishId: goodDish.data.id, name: "Classic Veg Mini Bowl", quantity: 1, prepMinutes: 12, isVeg: true, baseName: "Veg Mini" }],
      }, orderDeskA);
      assert.equal(appOrder.status, 201);
      assert.equal(appOrder.data.totalPaise, 21500);
      assert.equal(appOrder.data.appPromisedAt, customAppPromise);

      // 5. D-32: Late-rider reheat (15 min) & Shift Lead decision (30 min) with audit trail.
      assert.equal((await call(`/orders/${directOrder.data.id}/reheat`, "POST", {}, shiftLeadA)).status, 400);
      assert.equal((await call(`/orders/${directOrder.data.id}/late-decision`, "POST", { decision: "HOLD", reason: "Waiting" }, shiftLeadA)).status, 400);

      // Simulate order ready 35 minutes ago via DB (isolated test DB only).
      await db.order.update({
        where: { id: directOrder.data.id },
        data: { status: "PACKED", readyAt: new Date(Date.now() - 35 * 60_000), packedAt: new Date(Date.now() - 32 * 60_000) },
      });
      const delayStatus = await call(`/orders/${directOrder.data.id}/delay-status`, "GET", undefined, shiftLeadA);
      assert.equal(delayStatus.status, 200);
      assert.equal(delayStatus.data.needsReheat, true);
      assert.equal(delayStatus.data.needsShiftLeadDecision, true);

      const reheat = await call(`/orders/${directOrder.data.id}/reheat`, "POST", { note: "Reheating dal/rice" }, shiftLeadA);
      assert.equal(reheat.status, 200);
      // ORDER_DESK cannot make Shift Lead late decision (403).
      assert.equal((await call(`/orders/${directOrder.data.id}/late-decision`, "POST", { decision: "HOLD", reason: "Rider delayed" }, orderDeskA)).status, 403);
      const decision = await call(`/orders/${directOrder.data.id}/late-decision`, "POST", { decision: "HOLD", reason: "Rider confirmed 5 min away" }, shiftLeadA);
      assert.equal(decision.status, 200);
      assert.equal(decision.data.decision, "HOLD");
      const afterDelay = await call(`/orders/${directOrder.data.id}/delay-status`, "GET", undefined, shiftLeadA);
      assert.ok(afterDelay.data.auditEvents.length >= 2);

      // 6. R2, R8, R21, R22: Brand-day stop, guest menu sold-out propagation, and switch-off list.
      assert.equal((await call(`/public/outlets/${hsr.id}/menu`)).data.items.some(i => i.sku === "BO-TEST-1"), true);
      assert.equal((await call(`/outlets/${hsr.id}/veg-mini`, "PUT", { soldOut: true }, adminA)).status, 200);
      assert.equal((await call(`/public/outlets/${hsr.id}/menu`)).data.items.some(i => i.sku === "BO-TEST-1"), false);
      assert.equal((await call(`/public/outlets/${wf.id}/menu`)).data.items.some(i => i.sku === "BO-TEST-1"), true);

      const swOff = await call(`/outlets/${hsr.id}/switch-off-list`, "GET", undefined, orderDeskA);
      assert.equal(swOff.status, 200);
      assert.ok(swOff.data.soldOutBases.includes("Veg Mini"));
      assert.ok(swOff.data.switchOffDishes.some(d => d.sku === "BO-TEST-1"));

      assert.equal((await call(`/outlets/${hsr.id}/brands/Bowlful/status`, "PUT", { stopped: true, reason: "Staff shortage" }, shiftLeadA)).status, 200);
      const stoppedOrder = await call("/orders", "POST", {
        outletId: hsr.id, brand: "Bowlful", source: "DIRECT",
        items: [{ name: "Test Bowl", quantity: 1, prepMinutes: 10, isVeg: true }],
      }, orderDeskA);
      assert.equal(stoppedOrder.status, 409);
      assert.equal((await call(`/public/outlets/${hsr.id}/menu`)).data.brands.includes("Bowlful"), false);

      // 7. R24/R25: Menu import staging, conflict detection, and idempotent commit.
      assert.equal((await call("/imports/menu", "POST", { dishes: [] }, orderDeskA)).status, 403);
      const staged = await call("/imports/menu", "POST", {
        fileName: "test-workbook.xlsx",
        bases: [
          { name: "Kadai masala", isVeg: true, station: "Curry" },
          { name: "NonVegBaseImport", isVeg: false, station: "UnknownStn" },
        ],
        dishes: [
          { sku: "BO-VALID-1", brand: "Bowlful", name: "Valid Bowl", isVeg: true, prepMinutes: 10, packagingCode: "PKG-1", sitePricePaise: 15000, zomatoPricePaise: 18000, swiggyPricePaise: 18000, bases: ["Veg Mini"] },
          { sku: "BO102", brand: "Bowlful", name: "Dup A", isVeg: true, prepMinutes: "12 mins", bases: ["Veg Mini"] },
          { sku: "BO102", brand: "Bowlful", name: "Dup B", isVeg: true, prepMinutes: "bad", bases: ["NonVegBaseImport"] },
        ],
      }, adminA);
      assert.equal(staged.status, 201);
      assert.equal(staged.data.validRows, 1);
      assert.ok(staged.data.warningRows >= 2);
      assert.ok(staged.data.errorRows >= 2);

      const commit1 = await call(`/imports/${staged.data.id}/commit`, "POST", undefined, adminA);
      assert.equal(commit1.status, 200);
      assert.equal(commit1.data.imported, 1);
      const commit2 = await call(`/imports/${staged.data.id}/commit`, "POST", undefined, adminA);
      assert.equal(commit2.status, 200);
      assert.equal(commit2.data.imported, 0);

      // 8. R23: Daily summary report reconciles orders and sales (includes directOrder, appOrder, lockOrder).
      const today = new Date().toISOString().slice(0, 10);
      const rep = await call(`/reports/day?outletId=${hsr.id}&date=${today}`, "GET", undefined, shiftLeadA);
      assert.equal(rep.status, 200);
      assert.equal(rep.data.totalOrders, 3);
      assert.equal(rep.data.totalSalesPaise, 29800 + 21500);
      assert.equal(rep.data.byBrand.Bowlful.orders, 3);
      assert.equal(rep.data.bySource.DIRECT, 2);
      assert.equal(rep.data.bySource.ZOMATO, 1);
    } finally {
      child.kill();
      await db.$disconnect();
    }
  });
}
