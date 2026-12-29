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
      // Cancelled orders must also reject /status, /pack-item, and /handover transitions with 409.
      assert.equal((await call(`/orders/${lockOrder.data.id}/status`, "POST", { status: "READY_TO_PACK" }, shiftLeadA)).status, 409);
      assert.equal((await call(`/orders/${lockOrder.data.id}/pack-item`, "POST", { itemId: lockOrder.data.items[0].id, orderNumber: lockOrder.data.orderNumber, brandName: "Bowlful" }, shiftLeadA)).status, 409);
      assert.equal((await call(`/orders/${lockOrder.data.id}/handover`, "POST", { code: lockOrder.data.handoverCode }, shiftLeadA)).status, 409);

      // 1e. Cancelled orders must not trigger D-32 delay flags, reheat, late-decision overwrite, or reminder jobs.
      const cancelledDelay = await call(`/orders/${lockOrder.data.id}/delay-status`, "GET", undefined, shiftLeadA);
      assert.equal(cancelledDelay.status, 200);
      assert.equal(cancelledDelay.data.cancelled, true);
      assert.equal(cancelledDelay.data.needsReheat, false);
      assert.equal(cancelledDelay.data.needsShiftLeadDecision, false);
      assert.equal((await call(`/orders/${lockOrder.data.id}/reheat`, "POST", { note: "Should fail" }, shiftLeadA)).status, 409);
      assert.equal((await call(`/orders/${lockOrder.data.id}/late-decision`, "POST", { decision: "HOLD", reason: "Should fail" }, shiftLeadA)).status, 409);
      const stillCancelled = await db.order.findUnique({ where: { id: lockOrder.data.id }, select: { lateDecision: true } });
      assert.equal(stillCancelled.lateDecision, "CANCELLED");
      const { processOpsJob } = require("../dist/queue.js");
      const skip15 = await processOpsJob({
        data: { kind: "d32.delay.check", orderId: lockOrder.data.id, companyId: compA.id, outletId: hsr.id, thresholdMinutes: 15 },
      });
      const skip30 = await processOpsJob({
        data: { kind: "d32.delay.check", orderId: lockOrder.data.id, companyId: compA.id, outletId: hsr.id, thresholdMinutes: 30 },
      });
      assert.deepEqual(skip15, { processed: false, skipped: "order-cancelled" });
      assert.deepEqual(skip30, { processed: false, skipped: "order-cancelled" });
      const reminderEvents = await db.orderAuditEvent.count({
        where: { orderId: lockOrder.data.id, action: { in: ["D32_REMINDER_15M_SENT", "D32_REMINDER_30M_SENT"] } },
      });
      assert.equal(reminderEvents, 0);

      // 2. R5: Stations CRUD & role checks.
      assert.equal((await call("/stations", "POST", { outletId: hsr.id, name: "Veg Mini Station" }, viewerA)).status, 403);
      const st = await call("/stations", "POST", { outletId: hsr.id, name: "Veg Mini Station", code: "VM-1" }, adminA);
      assert.equal(st.status, 201);
      assert.equal((await call(`/stations?outletId=${hsr.id}`, "GET", undefined, shiftLeadA)).status, 200);
      assert.equal((await call(`/stations?outletId=${wf.id}`, "GET", undefined, shiftLeadA)).status, 404);
      assert.equal((await call("/dishes", "POST", {
        brand: "Bowlful", sku: "BO-NEGPRICE", name: "Negative Price Bowl", isVeg: true, prepMinutes: 10,
        sitePricePaise: -100, bases: [{ baseName: "Veg Mini" }],
      }, adminA)).status, 400);

      // API boolean fields must be actual JSON booleans; strings like "false" must never approve or reclassify a dish.
      assert.equal((await call("/dishes", "POST", {
        brand: "Bowlful", sku: "BO-BOOL-VEG", name: "Invalid Veg Flag", isVeg: "false", prepMinutes: 10,
      }, adminA)).status, 400);
      assert.equal((await call("/dishes", "POST", {
        brand: "Bowlful", sku: "BO-BOOL-APPROVE", name: "Invalid Approval Flag", isVeg: false, approved: "false", prepMinutes: 10,
      }, adminA)).status, 400);
      assert.equal(await db.dish.count({ where: { sku: { in: ["BO-BOOL-VEG", "BO-BOOL-APPROVE"] } } }), 0);

      // 3d. R6 on existing-dish update: cannot flip a non-veg-linked dish to veg by omitting bases; updating bases syncs links.
      const nvDish = await call("/dishes", "POST", {
        brand: "Bowlful", sku: "BO-R6-UPD", name: "Chicken Bowl R6", isVeg: false, prepMinutes: 12,
        sitePricePaise: 18000, bases: [{ baseName: "Chicken Gravy Test" }],
      }, adminA);
      assert.equal(nvDish.status, 201);
      assert.equal((await call("/dishes", "POST", {
        brand: "Bowlful", sku: "BO-R6-UPD", name: "Chicken Bowl R6", isVeg: true, prepMinutes: 12,
        sitePricePaise: 18000,
      }, adminA)).status, 400);
      const replacedVeg = await call("/dishes", "POST", {
        brand: "Bowlful", sku: "BO-R6-UPD", name: "Veg Bowl R6", isVeg: true, prepMinutes: 12,
        sitePricePaise: 16000, bases: [{ baseName: "Veg Mini" }],
      }, adminA);
      assert.equal(replacedVeg.status, 201);
      assert.deepEqual(replacedVeg.data.bases.map(b => b.base.name), ["Veg Mini"]);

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
      // Cross-company dishId in POST /orders must return 404 (not silently price at 0).
      const rivalDish = await call("/dishes", "POST", {
        brand: "Bowlful", sku: "BO-RIVAL-ORD", name: "Rival Order Bowl", isVeg: true, prepMinutes: 10,
        sitePricePaise: 15000, bases: [{ baseName: "Veg Mini" }],
      }, adminB);
      assert.equal(rivalDish.status, 201);
      assert.equal((await call("/orders", "POST", {
        outletId: hsr.id, brand: "Bowlful", source: "DIRECT",
        items: [{ dishId: rivalDish.data.id, name: "Rival Order Bowl", quantity: 1, prepMinutes: 10, isVeg: true }],
      }, orderDeskA)).status, 404);

      // 3b. Hardened POST /dishes cross-company & unassigned-user regression tests.
      const unassignedChef = await mkUser("unassignedChef", "HEAD_CHEF", null, null);
      assert.equal((await call("/dishes", "POST", {
        brand: "Bowlful", sku: "BO-UNAUTH-1", name: "Arbitrary Company Bowl", isVeg: true, prepMinutes: 10,
        companyId: compB.id, bases: [{ baseName: "Veg Mini" }],
      }, unassignedChef)).status, 404);
      assert.equal((await call("/dishes", "POST", {
        brand: "Bowlful", sku: "BO-SPOOF-1", name: "Spoofed Company Bowl", isVeg: true, prepMinutes: 10,
        companyId: compB.id, bases: [{ baseName: "Veg Mini" }],
      }, adminA)).status, 404);
      assert.equal((await call("/dishes", "POST", {
        brand: "Bowlful", sku: "BO-TEST-1", name: "Hijacked Bowl", isVeg: true, prepMinutes: 10,
        sitePricePaise: 100, bases: [{ baseName: "Veg Mini" }],
      }, adminB)).status, 404);
      const preservedDish = await db.dish.findUnique({ where: { id: goodDish.data.id } });
      assert.equal(preservedDish.name, "Classic Veg Mini Bowl");
      assert.equal(preservedDish.companyId, compA.id);
      assert.equal((await call("/dishes", "POST", {
        brand: "Bowlful", sku: "BO-TEST-1", name: "Classic Veg Mini Bowl", isVeg: true, prepMinutes: 12,
        sitePricePaise: 14900, zomatoPricePaise: 19900, swiggyPricePaise: 21500, approved: true,
        bases: [{ baseName: "Veg Mini" }],
      }, adminA)).status, 201);

      // Concurrent POST /dishes race for brand+SKU: strictly one succeeds (201) and the other is denied (404).
      const [raceA, raceB] = await Promise.all([
        call("/dishes", "POST", {
          brand: "Bowlful", sku: "BO-RACE-1", name: "Company A Race Bowl", isVeg: true, prepMinutes: 10,
          sitePricePaise: 12000, bases: [{ baseName: "Veg Mini" }],
        }, adminA),
        call("/dishes", "POST", {
          brand: "Bowlful", sku: "BO-RACE-1", name: "Company B Race Bowl", isVeg: true, prepMinutes: 10,
          sitePricePaise: 13000, bases: [{ baseName: "Veg Mini" }],
        }, adminB),
      ]);
      assert.deepEqual([raceA.status, raceB.status].sort((x, y) => x - y), [201, 404]);
      const raceWinner = await db.dish.findFirst({ where: { sku: "BO-RACE-1" } });
      assert.ok(raceWinner);
      assert.equal(raceWinner.companyId, raceA.status === 201 ? compA.id : compB.id);
      assert.equal(raceWinner.name, raceA.status === 201 ? "Company A Race Bowl" : "Company B Race Bowl");

      // 3c. Hardened PATCH /users/:id/role tenant & outlet ownership regression tests.
      const staffA = await db.user.create({
        data: { name: "Staff A", email: `staffa-${randomBytes(4).toString("hex")}@example.test`, passwordHash: pwHash, role: "ORDER_DESK", companyId: compA.id, outletId: hsr.id },
      });
      const platformAdmin = await mkUser("platformAdmin", "ADMIN", null, null);
      assert.equal((await call(`/users/${staffA.id}/role`, "PATCH", { role: "ORDER_DESK", companyId: compB.id }, adminA)).status, 404);
      assert.equal((await call(`/users/${staffA.id}/role`, "PATCH", { role: "ORDER_DESK", outletId: rivalOutlet.id }, adminA)).status, 404);
      assert.equal((await call(`/users/${staffA.id}/role`, "PATCH", { role: "ORDER_DESK", companyId: "" }, adminA)).status, 404);
      assert.equal((await call(`/users/${staffA.id}/role`, "PATCH", { role: "PACKER", outletId: wf.id }, adminA)).status, 200);
      assert.equal((await call(`/users/${staffA.id}/role`, "PATCH", { role: "ORDER_DESK", companyId: "nonexistent-co-id" }, platformAdmin)).status, 404);
      assert.equal((await call(`/users/${staffA.id}/role`, "PATCH", { role: "ORDER_DESK", companyId: compB.id, outletId: hsr.id }, platformAdmin)).status, 400);
      assert.equal((await call(`/users/${staffA.id}/role`, "PATCH", { role: "ORDER_DESK", companyId: compB.id, outletId: rivalOutlet.id }, platformAdmin)).status, 200);
      const reassigned = await db.user.findUnique({ where: { id: staffA.id }, select: { role: true, companyId: true, outletId: true } });
      assert.deepEqual(reassigned, { role: "ORDER_DESK", companyId: compB.id, outletId: rivalOutlet.id });

      assert.equal((await call("/orders", "POST", {
        outletId: hsr.id, brand: "Bowlful", source: "DIRECT",
        items: [{ name: "Invalid Veg Flag Order", quantity: 1, prepMinutes: 10, isVeg: "false" }],
      }, orderDeskA)).status, 400);
      assert.equal((await call("/orders", "POST", {
        outletId: hsr.id, brand: "Bowlful", source: "ZOMATO", appOrderNo: "ZOM-BAD-DATE", appPromisedAt: "not-a-date",
        items: [{ name: "Invalid Promise Order", quantity: 1, prepMinutes: 10, isVeg: true }],
      }, orderDeskA)).status, 400);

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

      // Concurrent cancel vs late-decision race: FOR UPDATE serialization prevents overwriting CANCELLED.
      const raceOrder = await call("/orders", "POST", {
        outletId: hsr.id, brand: "Bowlful", source: "DIRECT",
        items: [{ name: "Race Cancel Bowl", quantity: 1, prepMinutes: 10, isVeg: true }],
      }, orderDeskA);
      assert.equal(raceOrder.status, 201);
      await db.order.update({
        where: { id: raceOrder.data.id },
        data: { status: "PACKED", readyAt: new Date(Date.now() - 35 * 60_000), packedAt: new Date(Date.now() - 32 * 60_000) },
      });
      const [cancelRace, decisionRace] = await Promise.all([
        call(`/orders/${raceOrder.data.id}/cancel`, "POST", { note: "Customer cancelled during race" }, shiftLeadA),
        call(`/orders/${raceOrder.data.id}/late-decision`, "POST", { decision: "HOLD", reason: "Concurrent hold attempt" }, shiftLeadA),
      ]);
      const finalRaceOrder = await db.order.findUnique({ where: { id: raceOrder.data.id }, select: { lateDecision: true } });
      assert.equal(cancelRace.status, 200);
      assert.ok([200, 409].includes(decisionRace.status), `Unexpected late-decision status: ${decisionRace.status}`);
      assert.equal(finalRaceOrder.lateDecision, "CANCELLED");

      // 6. R2, R8, R21, R22: Brand-day stop, guest menu sold-out propagation, and switch-off list.
      assert.equal((await call(`/public/outlets/${hsr.id}/menu`)).data.items.some(i => i.sku === "BO-TEST-1"), true);
      assert.equal((await call(`/outlets/${hsr.id}/veg-mini`, "PUT", { soldOut: true }, adminA)).status, 200);
      assert.equal((await call(`/public/outlets/${hsr.id}/menu`)).data.items.some(i => i.sku === "BO-TEST-1"), false);
      assert.equal((await call(`/public/outlets/${wf.id}/menu`)).data.items.some(i => i.sku === "BO-TEST-1"), true);

      const swOff = await call(`/outlets/${hsr.id}/switch-off-list`, "GET", undefined, orderDeskA);
      assert.equal(swOff.status, 200);
      assert.ok(swOff.data.soldOutBases.includes("Veg Mini"));
      assert.ok(swOff.data.switchOffDishes.some(d => d.sku === "BO-TEST-1"));

      // 6b. Switch-off list tenant isolation: own + shared (companyId=null) allowed; other company's private dish never leaks.
      const bowlfulBrand = await db.brand.findUnique({ where: { name: "Bowlful" } });
      await db.dish.create({
        data: {
          companyId: compB.id, brandId: bowlfulBrand.id, sku: "BO-RIVAL-SW", name: "Rival Private Bowl",
          isVeg: true, prepMinutes: 10, approved: true, bases: { create: [{ baseId: vegMini.id, partName: "Main", station: "Veg Mini Station" }] },
        },
      });
      await db.dish.create({
        data: {
          companyId: null, brandId: bowlfulBrand.id, sku: "BO-SHARED-SW", name: "Shared Base Bowl",
          isVeg: true, prepMinutes: 10, approved: true, bases: { create: [{ baseId: vegMini.id, partName: "Main", station: "Veg Mini Station" }] },
        },
      });
      await db.outletBaseStatus.upsert({
        where: { outletId_baseId: { outletId: rivalOutlet.id, baseId: vegMini.id } },
        create: { outletId: rivalOutlet.id, baseId: vegMini.id, soldOut: true },
        update: { soldOut: true },
      });
      const swOffA2 = await call(`/outlets/${hsr.id}/switch-off-list`, "GET", undefined, orderDeskA);
      assert.equal(swOffA2.status, 200);
      assert.ok(swOffA2.data.switchOffDishes.some(d => d.sku === "BO-TEST-1"));
      assert.ok(swOffA2.data.switchOffDishes.some(d => d.sku === "BO-SHARED-SW"));
      assert.equal(swOffA2.data.switchOffDishes.some(d => d.sku === "BO-RIVAL-SW"), false);
      const swOffB = await call(`/outlets/${rivalOutlet.id}/switch-off-list`, "GET", undefined, adminB);
      assert.equal(swOffB.status, 200);
      assert.ok(swOffB.data.switchOffDishes.some(d => d.sku === "BO-RIVAL-SW"));
      assert.ok(swOffB.data.switchOffDishes.some(d => d.sku === "BO-SHARED-SW"));
      assert.equal(swOffB.data.switchOffDishes.some(d => d.sku === "BO-TEST-1"), false);

      assert.equal((await call(`/outlets/${hsr.id}/brands/Bowlful/status`, "PUT", { stopped: true, reason: "Staff shortage" }, shiftLeadA)).status, 200);
      const stoppedOrder = await call("/orders", "POST", {
        outletId: hsr.id, brand: "Bowlful", source: "DIRECT",
        items: [{ name: "Test Bowl", quantity: 1, prepMinutes: 10, isVeg: true }],
      }, orderDeskA);
      assert.equal(stoppedOrder.status, 409);
      assert.equal((await call(`/public/outlets/${hsr.id}/menu`)).data.brands.includes("Bowlful"), false);

      // 7. R24/R25: Menu import staging, conflict detection, and idempotent commit.
      assert.equal((await call("/imports/menu", "POST", { dishes: [] }, orderDeskA)).status, 403);
      assert.equal((await call("/imports/menu", "POST", {
        fileName: "unassigned-attempt.xlsx",
        dishes: [{ sku: "BO-UNASS-1", brand: "Bowlful", name: "No Company Bowl", isVeg: true, prepMinutes: 10 }],
      }, unassignedChef)).status, 404);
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

      // 7b. Hardened R25 cross-company SKU ownership check on import commit.
      const sameCoUpdate = await call("/imports/menu", "POST", {
        fileName: "same-company-update.xlsx",
        dishes: [
          { sku: "BO-VALID-1", brand: "Bowlful", name: "Valid Bowl Updated", isVeg: true, prepMinutes: 11, packagingCode: "PKG-1", sitePricePaise: 15500, zomatoPricePaise: 18500, swiggyPricePaise: 18500, bases: ["Veg Mini"] },
        ],
      }, adminA);
      assert.equal(sameCoUpdate.status, 201);
      assert.equal((await call(`/imports/${sameCoUpdate.data.id}/commit`, "POST", undefined, adminA)).status, 200);
      const updatedValidDish = await db.dish.findFirst({ where: { sku: "BO-VALID-1" } });
      assert.equal(updatedValidDish.name, "Valid Bowl Updated");
      assert.equal(updatedValidDish.companyId, compA.id);

      const rivalBatch = await call("/imports/menu", "POST", {
        fileName: "rival-collision.xlsx",
        dishes: [
          { sku: "BO-VALID-1", brand: "Bowlful", name: "Rival Overwrite Attempt", isVeg: true, prepMinutes: 9, packagingCode: "PKG-X", sitePricePaise: 100, zomatoPricePaise: 100, swiggyPricePaise: 100, bases: ["Veg Mini"] },
        ],
      }, adminB);
      assert.equal(rivalBatch.status, 201);
      const rivalCommit = await call(`/imports/${rivalBatch.data.id}/commit`, "POST", undefined, adminB);
      assert.equal(rivalCommit.status, 409);
      const intactValidDish = await db.dish.findFirst({ where: { sku: "BO-VALID-1" } });
      assert.equal(intactValidDish.name, "Valid Bowl Updated");
      assert.equal(intactValidDish.companyId, compA.id);
      assert.equal(intactValidDish.sitePricePaise, 15500);

      // 7c. Concurrent cross-company import commit race for the same new (brandId, sku): strictly [200, 409].
      const [impRaceBatchA, impRaceBatchB] = await Promise.all([
        call("/imports/menu", "POST", {
          fileName: "race-import-a.xlsx",
          dishes: [{ sku: "BO-IMP-RACE-1", brand: "Bowlful", name: "Import Race A", isVeg: true, prepMinutes: 10, packagingCode: "PKG-A", sitePricePaise: 14000, zomatoPricePaise: 17000, swiggyPricePaise: 17000, bases: ["Veg Mini"] }],
        }, adminA),
        call("/imports/menu", "POST", {
          fileName: "race-import-b.xlsx",
          dishes: [{ sku: "BO-IMP-RACE-1", brand: "Bowlful", name: "Import Race B", isVeg: true, prepMinutes: 10, packagingCode: "PKG-B", sitePricePaise: 15000, zomatoPricePaise: 18000, swiggyPricePaise: 18000, bases: ["Veg Mini"] }],
        }, adminB),
      ]);
      assert.equal(impRaceBatchA.status, 201);
      assert.equal(impRaceBatchB.status, 201);
      const [impCommitA, impCommitB] = await Promise.all([
        call(`/imports/${impRaceBatchA.data.id}/commit`, "POST", undefined, adminA),
        call(`/imports/${impRaceBatchB.data.id}/commit`, "POST", undefined, adminB),
      ]);
      assert.deepEqual([impCommitA.status, impCommitB.status].sort((x, y) => x - y), [200, 409]);
      const impWinner = await db.dish.findFirst({ where: { sku: "BO-IMP-RACE-1" } });
      assert.ok(impWinner);
      assert.equal(impWinner.companyId, impCommitA.status === 200 ? compA.id : compB.id);
      assert.equal(impWinner.name, impCommitA.status === 200 ? "Import Race A" : "Import Race B");

      // 8. R23: Daily summary report reconciles orders and sales (includes directOrder, appOrder, lockOrder, raceOrder).
      assert.equal((await call(`/reports/day?outletId=${hsr.id}&date=2026-02-31`, "GET", undefined, shiftLeadA)).status, 400);
      assert.equal((await call("/reports/day/close", "POST", { outletId: hsr.id, date: "2026-02-31" }, adminA)).status, 400);
      const today = new Date().toISOString().slice(0, 10);
      const rep = await call(`/reports/day?outletId=${hsr.id}&date=${today}`, "GET", undefined, shiftLeadA);
      assert.equal(rep.status, 200);
      assert.equal(rep.data.totalOrders, 4);
      assert.equal(rep.data.totalSalesPaise, 29800 + 21500);
      assert.equal(rep.data.byBrand.Bowlful.orders, 4);
      assert.equal(rep.data.bySource.DIRECT, 3);
      assert.equal(rep.data.bySource.ZOMATO, 1);
    } finally {
      child.kill();
      await db.$disconnect();
    }
  });
}
