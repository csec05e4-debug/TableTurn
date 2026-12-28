const test = require("node:test");
const assert = require("node:assert/strict");
const net = require("node:net");
const { spawn } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const { PrismaClient } = require("@prisma/client");

// Executable automated verification of all 5 BRD §12 #9 Dinner-Rush UAT scenarios.
// Runs ONLY against a disposable PostgreSQL database (tableturn_test_*).
// NOTE: Automated execution does NOT replace human client UAT sign-off.
const testDbUrl = process.env.TEST_DATABASE_URL;
if (testDbUrl && /^\/tableturn_test_[a-z0-9_]+$/.test(new URL(testDbUrl).pathname)) {
  test("Dinner-Rush UAT (Scenarios 1–5) executes end-to-end on disposable DB", { timeout: 90000 }, async () => {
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
      const pw = "UatTestPassword123!";
      const pwHash = await hashPassword(pw);

      const company = await db.company.findFirst({ where: { name: "Bowlful Kitchens Pvt. Ltd." } });
      const hsr = await db.outlet.findFirst({ where: { companyId: company.id, name: "HSR" } });
      const wf = await db.outlet.findFirst({ where: { companyId: company.id, name: "Whitefield" } });
      const vegMini = await db.base.findUnique({ where: { name: "Veg Mini" } });
      assert.ok(company && hsr && wf && vegMini);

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
      await db.brandOutletStatus.deleteMany({ where: { outletId: { in: [hsr.id, wf.id] } } });

      const mkUser = async (tag, role, outletId = hsr.id) => {
        const email = `uat-${tag}-${randomBytes(4).toString("hex")}@example.test`;
        await db.user.create({ data: { name: `UAT ${tag}`, email, passwordHash: pwHash, role, companyId: company.id, outletId } });
        const login = await call("/auth/login", "POST", { email, password: pw });
        assert.equal(login.status, 200);
        return login.cookie;
      };

      const admin = await mkUser("admin", "ADMIN", null);
      const orderDesk = await mkUser("desk", "ORDER_DESK");
      const station = await mkUser("station", "STATION");
      const packer = await mkUser("packer", "PACKER");
      const shiftLead = await mkUser("lead", "SHIFT_LEAD");

      // Setup one approved Veg Mini dish linked to Bowlful for UAT.
      const dish = await call("/dishes", "POST", {
        brand: "Bowlful", sku: "UAT-BO-01", name: "UAT Veg Mini Bowl", isVeg: true, prepMinutes: 12,
        packagingCode: "PKG-BOWL-1", sitePricePaise: 15900, zomatoPricePaise: 19900, swiggyPricePaise: 20900, approved: true,
        bases: [{ baseName: "Veg Mini" }],
      }, admin);
      assert.equal(dish.status, 201);
      assert.equal(dish.data.appPricePaise, 20900);

      // Scenario 1 — Multi-brand order entry, server totals, +3m buffer, duplicate app-order rejection.
      const t0 = Date.now();
      const s1Direct = await call("/orders", "POST", {
        outletId: hsr.id, brand: "Bowlful", source: "DIRECT",
        totalPaise: 1, subtotalPaise: 1,
        items: [{ dishId: dish.data.id, name: "UAT Veg Mini Bowl", quantity: 1, prepMinutes: 12, isVeg: true, baseName: "Veg Mini" }],
      }, orderDesk);
      assert.equal(s1Direct.status, 201);
      assert.equal(s1Direct.data.totalPaise, 15900);
      assert.match(s1Direct.data.handoverCode, /^\d{4}$/);
      const bufferMin = Math.round((new Date(s1Direct.data.promisedAt).getTime() - t0) / 60_000);
      assert.ok(bufferMin >= 14 && bufferMin <= 16);

      const appPromise = new Date(Date.now() + 25 * 60_000).toISOString();
      const s1Zom1 = await call("/orders", "POST", {
        outletId: hsr.id, brand: "Bowlful", source: "ZOMATO", appOrderNo: "UAT-ZOM-001", appPromisedAt: appPromise,
        items: [{ dishId: dish.data.id, name: "UAT Veg Mini Bowl", quantity: 1, prepMinutes: 12, isVeg: true, baseName: "Veg Mini" }],
      }, orderDesk);
      assert.equal(s1Zom1.status, 201);
      assert.equal(s1Zom1.data.appPromisedAt, appPromise);
      const s1ZomDup = await call("/orders", "POST", {
        outletId: hsr.id, brand: "Bowlful", source: "ZOMATO", appOrderNo: "UAT-ZOM-001", appPromisedAt: appPromise,
        items: [{ dishId: dish.data.id, name: "UAT Veg Mini Bowl", quantity: 1, prepMinutes: 12, isVeg: true, baseName: "Veg Mini" }],
      }, orderDesk);
      assert.equal(s1ZomDup.status, 409);

      // Scenario 2 — Shared Veg Mini station queue grouping, readiness, brand packing validation.
      const s2Wrap = await call("/orders", "POST", {
        outletId: hsr.id, brand: "WrapStreet", source: "DIRECT",
        items: [{ name: "UAT Veg Mini Wrap", quantity: 1, prepMinutes: 8, isVeg: true, baseName: "Veg Mini" }],
      }, orderDesk);
      assert.equal(s2Wrap.status, 201);
      const queue = await call("/kitchen/tickets?station=Veg%20Mini%20Station", "GET", undefined, station);
      assert.equal(queue.status, 200);
      assert.ok(queue.data.some(t => t.orderId === s1Direct.data.id));
      assert.ok(queue.data.some(t => t.orderId === s2Wrap.data.id));

      // Mark ticket ready on s1Direct -> transitions to READY_TO_PACK.
      const s1Ticket = queue.data.find(t => t.orderId === s1Direct.data.id);
      const readyRes = await call(`/kitchen/tickets/${s1Ticket.id}/ready`, "POST", undefined, station);
      assert.equal(readyRes.status, 200);
      assert.equal(readyRes.data.orderStatus, "READY_TO_PACK");

      // Wrong order number / wrong brand rejected on packing; valid match packs order.
      const s1Item = s1Direct.data.items[0];
      assert.equal((await call(`/orders/${s1Direct.data.id}/pack-item`, "POST", {
        itemId: s1Item.id, orderNumber: "WRONG-NO", brandName: "Bowlful",
      }, packer)).status, 400);
      assert.equal((await call(`/orders/${s1Direct.data.id}/pack-item`, "POST", {
        itemId: s1Item.id, orderNumber: s1Direct.data.orderNumber, brandName: "WrapStreet",
      }, packer)).status, 400);
      const packed = await call(`/orders/${s1Direct.data.id}/pack-item`, "POST", {
        itemId: s1Item.id, orderNumber: s1Direct.data.orderNumber, brandName: "Bowlful",
      }, packer);
      assert.equal(packed.status, 200);
      assert.equal(packed.data.status, "PACKED");
      assert.equal(packed.data.label.brand, "Bowlful");

      // Scenario 3 — Correct handover code records readyToHandoverSec; 3 wrong codes lock (423) & alert Shift Lead.
      const handed = await call(`/orders/${s1Direct.data.id}/handover`, "POST", { code: s1Direct.data.handoverCode }, packer);
      assert.equal(handed.status, 200);
      assert.equal(handed.data.status, "HANDED_OVER");
      assert.equal(typeof handed.data.readyToHandoverSec, "number");

      await db.order.update({ where: { id: s1Zom1.data.id }, data: { status: "PACKED", readyAt: new Date(), packedAt: new Date() } });
      const badCode = s1Zom1.data.handoverCode === "0000" ? "0001" : "0000";
      assert.equal((await call(`/orders/${s1Zom1.data.id}/handover`, "POST", { code: badCode }, packer)).status, 403);
      assert.equal((await call(`/orders/${s1Zom1.data.id}/handover`, "POST", { code: badCode }, packer)).status, 403);
      const locked = await call(`/orders/${s1Zom1.data.id}/handover`, "POST", { code: badCode }, packer);
      assert.equal(locked.status, 423);
      assert.equal(locked.data.code, "HANDOVER_LOCKED");

      // Scenario 4 — Sold-out shared base propagates per-outlet; brand-day stop blocks orders & hides guest menu.
      assert.equal((await call(`/public/outlets/${hsr.id}/menu`)).data.items.some(i => i.sku === "UAT-BO-01"), true);
      assert.equal((await call(`/outlets/${hsr.id}/veg-mini`, "PUT", { soldOut: true }, admin)).status, 200);
      assert.equal((await call(`/public/outlets/${hsr.id}/menu`)).data.items.some(i => i.sku === "UAT-BO-01"), false);
      assert.equal((await call(`/public/outlets/${wf.id}/menu`)).data.items.some(i => i.sku === "UAT-BO-01"), true);
      const swOff = await call(`/outlets/${hsr.id}/switch-off-list`, "GET", undefined, orderDesk);
      assert.equal(swOff.status, 200);
      assert.ok(swOff.data.switchOffDishes.some(d => d.sku === "UAT-BO-01"));

      assert.equal((await call(`/outlets/${hsr.id}/brands/Bowlful/status`, "PUT", { stopped: true, reason: "UAT stop" }, shiftLead)).status, 200);
      assert.equal((await call(`/public/outlets/${hsr.id}/menu`)).data.brands.includes("Bowlful"), false);
      assert.equal((await call("/orders", "POST", {
        outletId: hsr.id, brand: "Bowlful", source: "DIRECT",
        items: [{ name: "Blocked Bowl", quantity: 1, prepMinutes: 10, isVeg: true }],
      }, orderDesk)).status, 409);

      // Scenario 5 — D-32 15m reheat, 30m Shift Lead decision, mandatory-note cancellation suppressing D-32.
      await db.order.update({
        where: { id: s2Wrap.data.id },
        data: { status: "PACKED", readyAt: new Date(Date.now() - 35 * 60_000), packedAt: new Date(Date.now() - 32 * 60_000) },
      });
      const delay = await call(`/orders/${s2Wrap.data.id}/delay-status`, "GET", undefined, shiftLead);
      assert.equal(delay.data.needsReheat, true);
      assert.equal(delay.data.needsShiftLeadDecision, true);
      assert.equal((await call(`/orders/${s2Wrap.data.id}/reheat`, "POST", { note: "UAT reheat" }, packer)).status, 200);
      assert.equal((await call(`/orders/${s2Wrap.data.id}/late-decision`, "POST", { decision: "HOLD", reason: "No permission" }, orderDesk)).status, 403);
      assert.equal((await call(`/orders/${s2Wrap.data.id}/late-decision`, "POST", { decision: "HOLD", reason: "Rider delayed" }, shiftLead)).status, 200);

      assert.equal((await call(`/orders/${s2Wrap.data.id}/cancel`, "POST", { note: "" }, shiftLead)).status, 400);
      assert.equal((await call(`/orders/${s2Wrap.data.id}/cancel`, "POST", { note: "Customer cancel" }, orderDesk)).status, 403);
      assert.equal((await call(`/orders/${s2Wrap.data.id}/cancel`, "POST", { note: "Customer cancel UAT" }, shiftLead)).status, 200);
      assert.equal((await call(`/orders/${s2Wrap.data.id}/cancel`, "POST", { note: "Repeat cancel" }, shiftLead)).status, 409);
      assert.equal((await call(`/orders/${s2Wrap.data.id}/reheat`, "POST", { note: "After cancel" }, packer)).status, 409);
      assert.equal((await call(`/orders/${s2Wrap.data.id}/late-decision`, "POST", { decision: "HOLD", reason: "After cancel" }, shiftLead)).status, 409);

      // Concurrent cancel vs pack-item race: FOR UPDATE serialization keeps CANCELLED intact.
      await db.outletBaseStatus.upsert({
        where: { outletId_baseId: { outletId: hsr.id, baseId: vegMini.id } },
        create: { outletId: hsr.id, baseId: vegMini.id, soldOut: false },
        update: { soldOut: false },
      });
      const packRaceOrder = await call("/orders", "POST", {
        outletId: hsr.id, brand: "WrapStreet", source: "DIRECT",
        items: [{ name: "Pack Race Wrap", quantity: 1, prepMinutes: 8, isVeg: true, baseName: "Veg Mini" }],
      }, orderDesk);
      assert.equal(packRaceOrder.status, 201);
      await db.order.update({ where: { id: packRaceOrder.data.id }, data: { status: "READY_TO_PACK", readyAt: new Date() } });
      const [cancelPackRace, packRace] = await Promise.all([
        call(`/orders/${packRaceOrder.data.id}/cancel`, "POST", { note: "Concurrent pack cancel" }, shiftLead),
        call(`/orders/${packRaceOrder.data.id}/pack-item`, "POST", {
          itemId: packRaceOrder.data.items[0].id, orderNumber: packRaceOrder.data.orderNumber, brandName: "WrapStreet",
        }, packer),
      ]);
      const finalPackRace = await db.order.findUnique({ where: { id: packRaceOrder.data.id }, select: { status: true, lateDecision: true } });
      assert.equal(cancelPackRace.status, 200);
      assert.ok([200, 409].includes(packRace.status), `Unexpected pack-item race status: ${packRace.status}`);
      assert.equal(finalPackRace.lateDecision, "CANCELLED");
    } finally {
      child.kill();
      await db.$disconnect();
    }
  });
}
