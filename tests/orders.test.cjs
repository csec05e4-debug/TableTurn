const test = require("node:test");
const assert = require("node:assert/strict");
const net = require("node:net");
const { spawn } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const { PrismaClient } = require("@prisma/client");

// 1. Always-safe read-only perimeter check against running server.
const liveBase = process.env.TEST_API_URL || "http://127.0.0.1:10000/api/v1";
const workflowsEnabled = process.env.ENABLE_ORDER_WORKFLOWS === "true";
test(
  workflowsEnabled
    ? "Orders and kitchen ticket endpoints require authentication when enabled"
    : "Orders and kitchen ticket endpoints return 404 by default",
  async () => {
    const expected = workflowsEnabled ? 401 : 404;
    for (const path of ["/orders", "/kitchen/tickets"]) {
      assert.equal((await fetch(liveBase + path)).status, expected);
    }
  }
);

// 2. Full isolated workflow test when TEST_DATABASE_URL points to a disposable tableturn_test_* DB.
const testDbUrl = process.env.TEST_DATABASE_URL;
if (testDbUrl && /^\/tableturn_test_[a-z0-9_]+$/.test(new URL(testDbUrl).pathname)) {
  test("Order desk, shared station, brand packing, and rider handover workflows", { timeout: 60000 }, async () => {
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
          ...(body ? { "content-type": "application/json" } : {}),
          ...(cookie ? { cookie } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      return { status: r.status, data: await r.json(), cookie: r.headers.get("set-cookie")?.split(";")[0] };
    };
    try {
      for (let i = 0; i < 80; i++) {
        try { if ((await fetch(base + "/health")).ok) break; } catch {}
        await new Promise(r => setTimeout(r, 100));
      }
      // Create a test operator bound to Bowlful Kitchens Pvt. Ltd. for isolated login.
      const { hashPassword } = require("../dist/password.js");
      const bowlful = await db.company.findFirst({ where: { name: "Bowlful Kitchens Pvt. Ltd." } });
      assert.ok(bowlful, "Seeded Bowlful company must exist");
      const email = "ops-" + randomBytes(6).toString("hex") + "@example.test";
      const password = "OpsTestPassword123!";
      await db.user.create({ data: { name: "Ops Tester", email, passwordHash: await hashPassword(password), role: "OPERATOR", companyId: bowlful.id } });
      const login = await call("/auth/login", "POST", { email, password });
      assert.equal(login.status, 200);
      const cookie = login.cookie;

      const outlets = await call("/outlets", "GET", undefined, cookie);
      const hsr = outlets.data.find(o => o.name === "HSR");
      const wf = outlets.data.find(o => o.name === "Whitefield");
      assert.ok(hsr && wf);

      // 1. Mark Veg Mini sold out at HSR only; confirm HSR order rejected while Whitefield succeeds.
      const runTag = randomBytes(3).toString("hex").toUpperCase();
      assert.equal((await call("/outlets/" + hsr.id + "/veg-mini", "PUT", { soldOut: true }, cookie)).status, 200);
      const soldOutOrder = await call("/orders", "POST", {
        outletId: hsr.id, brand: "Bowlful", source: "ZOMATO", appOrderNo: `ZOM-SOLD-${runTag}`,
        items: [{ name: "Veg Mini Bowl", quantity: 1, prepMinutes: 15, isVeg: true, baseName: "Veg Mini" }],
      }, cookie);
      assert.equal(soldOutOrder.status, 409);

      // 2. Create Bowlful order at Whitefield.
      const appNo1 = `ZOM-901-${runTag}`;
      const o1 = await call("/orders", "POST", {
        outletId: wf.id, brand: "Bowlful", source: "ZOMATO", appOrderNo: appNo1,
        items: [{ name: "Veg Mini Bowl", quantity: 2, prepMinutes: 15, isVeg: true, baseName: "Veg Mini" }],
      }, cookie);
      assert.equal(o1.status, 201);
      assert.match(o1.data.handoverCode, /^\d{4}$/);
      assert.equal(o1.data.handoverCodeMasked, "••" + o1.data.handoverCode.slice(2));
      assert.equal(o1.data.status, "IN_KITCHEN");
      assert.equal(o1.data.tickets[0].station, "Veg Mini Station");
      assert.ok(o1.data.promisedAt);

      // 3. Reject duplicate app order number per source.
      const dup = await call("/orders", "POST", {
        outletId: wf.id, brand: "Bowlful", source: "ZOMATO", appOrderNo: appNo1,
        items: [{ name: "Veg Mini Bowl", quantity: 1, prepMinutes: 15, isVeg: true, baseName: "Veg Mini" }],
      }, cookie);
      assert.equal(dup.status, 409);

      // 4. Shared station queue shows ticket; mark ready moves order to READY_TO_PACK.
      const tickets = await call("/kitchen/tickets?station=" + encodeURIComponent("Veg Mini Station"), "GET", undefined, cookie);
      assert.equal(tickets.status, 200);
      assert.ok(tickets.data.some(t => t.id === o1.data.tickets[0].id));
      const readyRes = await call("/kitchen/tickets/" + o1.data.tickets[0].id + "/ready", "POST", undefined, cookie);
      assert.equal(readyRes.status, 200);
      assert.equal(readyRes.data.orderStatus, "READY_TO_PACK");

      // 5. Packing rejects wrong order number and wrong brand label.
      const itemId = o1.data.items[0].id;
      const wrongOrder = await call("/orders/" + o1.data.id + "/pack-item", "POST", {
        itemId, orderNumber: "TT-000000-0000", brandName: "Bowlful",
      }, cookie);
      assert.equal(wrongOrder.status, 400);
      const wrongBrand = await call("/orders/" + o1.data.id + "/pack-item", "POST", {
        itemId, orderNumber: o1.data.orderNumber, brandName: "WrapStreet",
      }, cookie);
      assert.equal(wrongBrand.status, 400);

      // 6. Correct brand + order verification packs item and produces bag label.
      const packed = await call("/orders/" + o1.data.id + "/pack-item", "POST", {
        itemId, orderNumber: o1.data.orderNumber, brandName: "Bowlful",
      }, cookie);
      assert.equal(packed.status, 200);
      assert.equal(packed.data.status, "PACKED");
      assert.equal(packed.data.label.brand, "Bowlful");
      assert.equal(packed.data.label.maskedCode, o1.data.handoverCodeMasked);
      assert.ok(packed.data.packedBy);

      // 7. Handover rejects wrong code, then accepts correct code & records readyToHandoverSec.
      const badCode = o1.data.handoverCode === "0000" ? "0001" : "0000";
      const wrongHandover = await call("/orders/" + o1.data.id + "/handover", "POST", { code: badCode }, cookie);
      assert.equal(wrongHandover.status, 403);
      assert.equal(wrongHandover.data.remainingAttempts, 2);
      const okHandover = await call("/orders/" + o1.data.id + "/handover", "POST", { code: o1.data.handoverCode }, cookie);
      assert.equal(okHandover.status, 200);
      assert.equal(okHandover.data.status, "HANDED_OVER");
      assert.equal(typeof okHandover.data.readyToHandoverSec, "number");

      // 8. Second order tests 3-strike lock.
      const o2 = await call("/orders", "POST", {
        outletId: wf.id, brand: "Desi Dabba", source: "SWIGGY", appOrderNo: `SWG-102-${runTag}`,
        items: [{ name: "Veg Mini Dabba", quantity: 1, prepMinutes: 10, isVeg: true, baseName: "Veg Mini" }],
      }, cookie);
      assert.equal(o2.status, 201);
      await call("/kitchen/tickets/" + o2.data.tickets[0].id + "/ready", "POST", undefined, cookie);
      await call("/orders/" + o2.data.id + "/pack-item", "POST", {
        itemId: o2.data.items[0].id, orderNumber: o2.data.orderNumber, brandName: "Desi Dabba",
      }, cookie);
      const lockBad = o2.data.handoverCode === "9999" ? "9998" : "9999";
      assert.equal((await call("/orders/" + o2.data.id + "/handover", "POST", { code: lockBad }, cookie)).status, 403);
      assert.equal((await call("/orders/" + o2.data.id + "/handover", "POST", { code: lockBad }, cookie)).status, 403);
      const locked = await call("/orders/" + o2.data.id + "/handover", "POST", { code: lockBad }, cookie);
      assert.equal(locked.status, 423);
      assert.equal(locked.data.code, "HANDOVER_LOCKED");
      // Even correct code is blocked while locked.
      assert.equal((await call("/orders/" + o2.data.id + "/handover", "POST", { code: o2.data.handoverCode }, cookie)).status, 423);
    } finally {
      child.kill();
      await db.$disconnect();
    }
  });
}
