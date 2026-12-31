const test = require("node:test");
const assert = require("node:assert/strict");
const net = require("node:net");
const { spawn } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const { PrismaClient } = require("@prisma/client");

// Automated integration tests for:
// 1. Two-company Socket.io real-time room isolation (incl. unassigned user in 2-company DB).
// 2. Auth/OTP rate-limit behavior across server restart (in-memory IP vs DB-persisted EmailChallenge).
// 3. Menu import payload bounds and malformed/oversized input handling.
const testDbUrl = process.env.TEST_DATABASE_URL;
if (testDbUrl && /^\/tableturn_test_[a-z0-9_]+$/.test(new URL(testDbUrl).pathname)) {
  async function startServer(port, secret) {
    const child = spawn(process.execPath, ["dist/server.js"], {
      env: { ...process.env, DATABASE_URL: testDbUrl, PORT: String(port), NODE_ENV: "test", COOKIE_SECURE: "false", JWT_SECRET: secret, ENABLE_ORDER_WORKFLOWS: "true" },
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

  // Minimal Engine.IO v4 / Socket.io v4 polling-less WebSocket client using Node's built-in http+crypto upgrade or ws if present.
  function connectSocketIO(port, cookie) {
    const events = [];
    let closed = false;
    return new Promise((resolve, reject) => {
      const http = require("node:http");
      const key = randomBytes(16).toString("base64");
      const req = http.request({
        hostname: "127.0.0.1",
        port,
        path: "/socket.io/?EIO=4&transport=websocket",
        headers: {
          Connection: "Upgrade",
          Upgrade: "websocket",
          "Sec-WebSocket-Key": key,
          "Sec-WebSocket-Version": "13",
          Cookie: cookie,
        },
      });
      let buf = Buffer.alloc(0);
      let connected = false;
      function sendText(str) {
        if (closed || !req.socket) return;
        const payload = Buffer.from(str, "utf8");
        const mask = randomBytes(4);
        const header = payload.length < 126
          ? Buffer.from([0x81, 0x80 | payload.length])
          : Buffer.from([0x81, 0x80 | 126, (payload.length >> 8) & 0xff, payload.length & 0xff]);
        const masked = Buffer.alloc(payload.length);
        for (let i = 0; i < payload.length; i++) masked[i] = payload[i] ^ mask[i & 3];
        req.socket.write(Buffer.concat([header, mask, masked]));
      }
      function handleFrame(text) {
        if (text.startsWith("0")) {
          sendText("40");
        } else if (text === "2") {
          sendText("3");
        } else if (text.startsWith("40")) {
          connected = true;
          resolve({ events, close: () => { closed = true; req.socket?.destroy(); } });
        } else if (text.startsWith("42")) {
          try {
            const parsed = JSON.parse(text.slice(2));
            if (Array.isArray(parsed)) events.push({ name: parsed[0], payload: parsed[1] });
          } catch {}
        }
      }
      req.on("upgrade", (_res, socket, head) => {
        if (head?.length) buf = Buffer.concat([buf, head]);
        socket.on("data", (chunk) => {
          buf = Buffer.concat([buf, chunk]);
          while (buf.length >= 2) {
            const opcode = buf[0] & 0x0f;
            let len = buf[1] & 0x7f;
            let offset = 2;
            if (len === 126) {
              if (buf.length < 4) return;
              len = buf.readUInt16BE(2);
              offset = 4;
            } else if (len === 127) {
              if (buf.length < 10) return;
              len = Number(buf.readBigUInt64BE(2));
              offset = 10;
            }
            if (buf.length < offset + len) return;
            const payload = buf.subarray(offset, offset + len);
            buf = buf.subarray(offset + len);
            if (opcode === 0x1) handleFrame(payload.toString("utf8"));
            if (opcode === 0x8) { closed = true; socket.end(); }
          }
        });
        socket.on("error", () => {});
      });
      req.on("error", (err) => { if (!connected) reject(err); });
      setTimeout(() => { if (!connected) reject(new Error("Socket.io connect timeout after 15 seconds")); }, 15000).unref();
      req.end();
    });
  }

  test("Socket.io two-company isolation, rate limits across restart, and import bounds", { timeout: 90000 }, async () => {
    const db = new PrismaClient({ datasources: { db: { url: testDbUrl } } });
    const secret = randomBytes(48).toString("hex");
    let port = await pickPort();
    let srv = await startServer(port, secret);
    const call = async (base, p, method = "GET", body, cookie) => {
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
    const sockets = [];
    try {
      const { hashPassword } = require("../dist/password.js");
      const pw = "SecIntPassword123!";
      const pwHash = await hashPassword(pw);

      const compA = await db.company.findFirst({ where: { name: "Bowlful Kitchens Pvt. Ltd." } });
      const hsr = await db.outlet.findFirst({ where: { companyId: compA.id, name: "HSR" } });
      const hsrSecond = await db.outlet.create({ data: { name: "Socket Outlet B", companyId: compA.id } });
      const compB = await db.company.create({ data: { name: "Socket Rival Co" } });
      await db.outlet.create({ data: { name: "Rival Outlet", companyId: compB.id } });
      await db.brandOutletStatus.deleteMany({ where: { outletId: hsr.id } });
      const vegMini = await db.base.findUnique({ where: { name: "Veg Mini" } });
      await db.outletBaseStatus.upsert({
        where: { outletId_baseId: { outletId: hsr.id, baseId: vegMini.id } },
        create: { outletId: hsr.id, baseId: vegMini.id, soldOut: false },
        update: { soldOut: false },
      });

      const mkUser = async (tag, role, companyId, outletId, assignedStation = null) => {
        const email = `sec-${tag.toLowerCase()}-${randomBytes(4).toString("hex")}@example.test`;
        await db.user.create({ data: { name: tag, email, passwordHash: pwHash, role, companyId, outletId, ...(assignedStation ? { assignedStation } : {}) } });
        const login = await call(srv.base, "/auth/login", "POST", { email, password: pw });
        assert.equal(login.status, 200);
        return { email, cookie: login.cookie };
      };

      const adminA = await mkUser("adminA", "ADMIN", compA.id, null);
      const adminB = await mkUser("adminB", "ADMIN", compB.id, null);
      const unassigned = await mkUser("unassigned", "OPERATOR", null, null);
      const stationA = await mkUser("stationA", "STATION", compA.id, hsr.id, "Main Kitchen Station");
      const stationB = await mkUser("stationB", "STATION", compA.id, hsrSecond.id, "Main Kitchen Station");

      // 1. Company and outlet Socket.io real-time isolation.
      const sockA = await connectSocketIO(port, adminA.cookie);
      const sockB = await connectSocketIO(port, adminB.cookie);
      const sockU = await connectSocketIO(port, unassigned.cookie);
      const sockStationA = await connectSocketIO(port, stationA.cookie);
      const sockStationB = await connectSocketIO(port, stationB.cookie);
      sockets.push(sockA, sockB, sockU, sockStationA, sockStationB);

      // Wait briefly for sync:ready on all 3 sockets.
      await new Promise(r => setTimeout(r, 300));
      assert.ok(sockA.events.some(e => e.name === "sync:ready"), "Company A should receive sync:ready");
      assert.ok(sockB.events.some(e => e.name === "sync:ready"), "Company B should receive sync:ready");
      assert.ok(sockU.events.some(e => e.name === "sync:ready"), "Unassigned should receive sync:ready");
      assert.ok(sockStationA.events.some(e => e.name === "sync:ready"), "Outlet A station should receive sync:ready");
      assert.ok(sockStationB.events.some(e => e.name === "sync:ready"), "Outlet B station should receive sync:ready");

      // Create an order in Company A and advance its status to trigger order:updated emission.
      const ord = await call(srv.base, "/orders", "POST", {
        outletId: hsr.id, brand: "Bowlful", source: "DIRECT",
        items: [{ name: "Socket Test Bowl", quantity: 1, prepMinutes: 10, isVeg: true }],
      }, adminA.cookie);
      assert.equal(ord.status, 201);
      assert.equal((await call(srv.base, `/orders/${ord.data.id}/status`, "POST", { status: "READY_TO_PACK" }, adminA.cookie)).status, 200);

      await new Promise(r => setTimeout(r, 400));
      assert.ok(sockA.events.some(e => e.name === "order:updated" && e.payload?.orderId === ord.data.id), "Company A MUST receive its own order:updated event");
      assert.ok(sockStationA.events.some(e => e.name === "order:updated" && e.payload?.orderId === ord.data.id), "Outlet A station MUST receive its own order event");
      assert.equal(sockStationB.events.some(e => e.name === "order:updated" && e.payload?.orderId === ord.data.id), false, "Outlet B station MUST NOT receive Outlet A order events");
      assert.equal(sockB.events.some(e => e.name === "order:updated"), false, "Company B MUST NOT receive Company A order:updated events");
      assert.equal(sockU.events.some(e => e.name === "order:updated"), false, "Unassigned user in 2-company DB MUST NOT receive Company A order:updated events");

      // 2. Menu import payload bounds and malformed JSON handling.
      assert.equal((await call(srv.base, "/imports/menu", "POST", { dishes: [], bases: [] }, adminA.cookie)).status, 400);
      const tooManyDishes = Array.from({ length: 1001 }, (_, i) => ({ sku: `OV-${i}`, brand: "Bowlful", name: `Over ${i}`, isVeg: true, prepMinutes: 10 }));
      assert.equal((await call(srv.base, "/imports/menu", "POST", { fileName: "oversized.xlsx", dishes: tooManyDishes }, adminA.cookie)).status, 400);
      const tooManyBases = Array.from({ length: 1001 }, (_, i) => ({ name: `Base Over ${i}`, isVeg: true }));
      assert.equal((await call(srv.base, "/imports/menu", "POST", { fileName: "oversized-bases.xlsx", bases: tooManyBases }, adminA.cookie)).status, 400);
      const malformedRes = await fetch(srv.base + "/imports/menu", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: adminA.cookie },
        body: "{bad-json",
      });
      assert.equal(malformedRes.status, 400);

      // 3. Auth per-IP rate limit (30/15m: 5 prior mkUser logins + 25 invalid = 30 max) & DB-backed EmailChallenge persistence across restart.
      const limitEmail = `rl-${randomBytes(4).toString("hex")}@example.test`;
      for (let i = 0; i < 25; i++) {
        const res = await call(srv.base, "/login", "POST", { email: limitEmail, password: "wrong-password-123" });
        assert.equal(res.status, 401, `Expected 401 on attempt ${i + 1}, got ${res.status}`);
      }
      const blocked = await call(srv.base, "/login", "POST", { email: limitEmail, password: "wrong-password-123" });
      assert.equal(blocked.status, 429, "31st login attempt within 15m window must return 429");

      // Create an active DB EmailChallenge at sendCount=5 (exhausted 15m window).
      const chalEmail = `otp-rl-${randomBytes(4).toString("hex")}@example.test`;
      const chal = await db.emailChallenge.create({
        data: {
          email: chalEmail, purpose: "reset", sentAt: new Date(), sendWindowAt: new Date(),
          sendCount: 5, expiresAt: new Date(Date.now() + 10 * 60_000), attempts: 0,
        },
      });

      // Restart server to verify in-memory IP limiter reset vs DB EmailChallenge persistence.
      for (const s of sockets) s.close();
      sockets.length = 0;
      srv.child.kill();
      await new Promise(r => setTimeout(r, 400));
      port = await pickPort();
      srv = await startServer(port, secret);

      const afterRestartLogin = await call(srv.base, "/login", "POST", { email: limitEmail, password: "wrong-password-123" });
      assert.equal(afterRestartLogin.status, 401, "In-memory IP limiter resets on restart");

      const persisted = await db.emailChallenge.findUnique({ where: { id: chal.id } });
      assert.equal(persisted.sendCount, 5, "DB-backed EmailChallenge sendCount MUST survive server restart");
      assert.ok(persisted.expiresAt > new Date(), "DB-backed EmailChallenge expiry MUST survive server restart");
    } finally {
      for (const s of sockets) s.close();
      srv.child.kill();
      await db.$disconnect();
    }
  });
}
