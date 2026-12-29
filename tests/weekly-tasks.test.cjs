const test = require("node:test");
const assert = require("node:assert/strict");
const net = require("node:net");
const { spawn } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const { PrismaClient } = require("@prisma/client");
const { io: ioClient } = require("socket.io-client");

const testDbUrl = process.env.TEST_DATABASE_URL;
const testRedisUrl = process.env.TEST_REDIS_URL;

if (testDbUrl && /^\/tableturn_test_[a-z0-9_]+$/.test(new URL(testDbUrl).pathname)) {
  async function startServer(port, secret, extraEnv = {}) {
    const child = spawn(process.execPath, ["dist/server.js"], {
      env: {
        ...process.env,
        DATABASE_URL: testDbUrl,
        PORT: String(port),
        NODE_ENV: "test",
        COOKIE_SECURE: "false",
        JWT_SECRET: secret,
        ENABLE_ORDER_WORKFLOWS: "true",
        ...extraEnv,
      },
      stdio: "ignore",
    });
    const base = `http://127.0.0.1:${port}/api/v1`;
    for (let i = 0; i < 80; i++) {
      try {
        const res = await fetch(base + "/health");
        if (res.ok) return { child, base, port, health: await res.json() };
      } catch {}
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

  function connectClient(port, cookie) {
    return new Promise((resolve, reject) => {
      const socket = ioClient(`http://127.0.0.1:${port}`, {
        path: "/socket.io",
        transports: ["websocket"],
        reconnection: false,
        extraHeaders: { Cookie: cookie },
      });
      const events = [];
      const timer = setTimeout(() => {
        socket.disconnect();
        reject(new Error("socket.io-client connect timeout"));
      }, 5000);
      timer.unref();
      socket.onAny((name, payload) => {
        events.push({ name, payload, receivedAt: Date.now() });
      });
      socket.on("connect", () => {
        clearTimeout(timer);
        resolve({ socket, events });
      });
      socket.on("connect_error", (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  function waitForEvent(events, predicate, timeoutMs = 2000) {
    const started = Date.now();
    return new Promise((resolve, reject) => {
      const check = () => {
        const hit = events.find(predicate);
        if (hit) { resolve(hit); return; }
        if (Date.now() - started >= timeoutMs) {
          reject(new Error(`Timed out after ${timeoutMs}ms waiting for event`));
          return;
        }
        setTimeout(check, 20);
      };
      check();
    });
  }

  test("Weekly tasks: station-scoped real-time (<2s), reconnect recovery, concurrent sold-out locking", { timeout: 90000 }, async () => {
    const db = new PrismaClient({ datasources: { db: { url: testDbUrl } } });
    const secret = randomBytes(48).toString("hex");
    const port = await pickPort();
    const srv = await startServer(port, secret);
    const sockets = [];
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
    const mkUser = async (tag, role, companyId, outletId, assignedStation = null) => {
      const { hashPassword } = require("../dist/password.js");
      const email = `${tag.toLowerCase()}-${randomBytes(4).toString("hex")}@example.test`;
      const password = "StrongPassword123!";
      const passwordHash = await hashPassword(password);
      await db.user.create({ data: { name: tag, email, passwordHash, role, companyId, outletId, assignedStation } });
      const login = await fetch(srv.base + "/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      assert.equal(login.status, 200);
      return { email, cookie: login.headers.get("set-cookie").split(";")[0] };
    };

    try {
      const compA = await db.company.create({ data: { name: "WT Kitchen A" } });
      const compB = await db.company.create({ data: { name: "WT Kitchen B" } });
      const hsr = await db.outlet.create({ data: { name: "WT HSR", companyId: compA.id } });
      const wf = await db.outlet.create({ data: { name: "WT Whitefield", companyId: compA.id } });
      const rivalOutlet = await db.outlet.create({ data: { name: "WT Rival Outlet", companyId: compB.id } });
      const vegMini = await db.base.upsert({
        where: { name: "Veg Mini" },
        create: { name: "Veg Mini", items: ["Paneer", "Rice"], isVeg: true, station: "Veg Mini Station" },
        update: {},
      });
      const sharedCurry = await db.base.create({
        data: { name: `WT Curry ${randomBytes(3).toString("hex")}`, items: ["Gravy"], isVeg: true, station: "Curry Station" },
      });
      const bowlful = await db.brand.upsert({ where: { name: "Bowlful" }, create: { name: "Bowlful" }, update: {} });
      const wrapstreet = await db.brand.upsert({ where: { name: "WrapStreet" }, create: { name: "WrapStreet" }, update: {} });
      const dishBowl = await db.dish.create({
        data: {
          companyId: compA.id, brandId: bowlful.id, sku: `WTB-${randomBytes(3).toString("hex")}`,
          name: "WT Curry Bowl", isVeg: true, prepMinutes: 12, sitePricePaise: 19900, approved: true,
          bases: { create: [{ baseId: sharedCurry.id, partName: "gravy", station: "Curry Station" }] },
        },
      });
      const dishWrap = await db.dish.create({
        data: {
          companyId: compA.id, brandId: wrapstreet.id, sku: `WTW-${randomBytes(3).toString("hex")}`,
          name: "WT Curry Wrap", isVeg: true, prepMinutes: 10, sitePricePaise: 17900, approved: true,
          bases: { create: [{ baseId: sharedCurry.id, partName: "gravy", station: "Curry Station" }] },
        },
      });
      await db.outletBaseStatus.upsert({
        where: { outletId_baseId: { outletId: hsr.id, baseId: vegMini.id } },
        create: { outletId: hsr.id, baseId: vegMini.id, soldOut: false },
        update: { soldOut: false },
      });

      const adminA = await mkUser("wtadminA", "ADMIN", compA.id, null);
      const adminB = await mkUser("wtadminB", "ADMIN", compB.id, null);
      const vegUser = await mkUser("wtveg", "STATION", compA.id, hsr.id, "Veg Mini Station");
      const curryUser = await mkUser("wtcurry", "STATION", compA.id, hsr.id, "Curry Station");

      // ── Task 1: Station-specific real-time delivery within 2 seconds ──
      const vegConn = await connectClient(port, vegUser.cookie);
      const curryConn = await connectClient(port, curryUser.cookie);
      const rivalConn = await connectClient(port, adminB.cookie);
      sockets.push(vegConn.socket, curryConn.socket, rivalConn.socket);

      // Verify station-locked user cannot switch subscription to another station.
      vegConn.socket.emit("station:subscribe", { station: "Curry Station" });
      const subAck = await waitForEvent(vegConn.events, e => e.name === "station:subscribed", 2000);
      assert.equal(subAck.payload.station, "Veg Mini Station", "Station-locked user must stay pinned to assigned station");

      const createStartedAt = Date.now();
      const firstOrder = await call("/orders", "POST", {
        outletId: hsr.id, brand: "Bowlful", source: "DIRECT",
        items: [{ name: "Veg Mini Bowl", quantity: 1, prepMinutes: 10, isVeg: true, baseName: "Veg Mini" }],
      }, adminA.cookie);
      assert.equal(firstOrder.status, 201);
      const firstTicketId = firstOrder.data.tickets[0].id;

      const vegTicketEvt = await waitForEvent(
        vegConn.events,
        e => e.name === "ticket:updated" && e.payload?.ticketId === firstTicketId,
        2000,
      );
      const latencyMs = vegTicketEvt.receivedAt - createStartedAt;
      assert.ok(latencyMs < 2000, `Expected real-time ticket update < 2000ms, got ${latencyMs}ms`);

      await new Promise(r => setTimeout(r, 250));
      assert.equal(
        curryConn.events.some(e => e.name === "ticket:updated" && e.payload?.ticketId === firstTicketId),
        false,
        "Unrelated Curry Station must NOT receive Veg Mini ticket updates",
      );
      assert.equal(
        rivalConn.events.some(e => e.name === "ticket:updated" || e.name === "order:updated"),
        false,
        "Company B must NOT receive Company A ticket/order updates",
      );

      // Server-side authorization check: Veg Mini station user querying ?station=Curry Station still only sees Veg Mini.
      const forcedQuery = await call("/kitchen/tickets?station=Curry%20Station", "GET", undefined, vegUser.cookie);
      assert.equal(forcedQuery.status, 200);
      assert.ok(forcedQuery.data.every(t => t.station === "Veg Mini Station"));

      // ── Task 2: Disconnect → mutate while disconnected → reconnect → recover ──
      vegConn.socket.disconnect();
      await new Promise(r => setTimeout(r, 150));

      // Mark first ticket ready and create a brand-new ticket while Veg Mini screen is disconnected.
      assert.equal((await call(`/kitchen/tickets/${firstTicketId}/ready`, "POST", undefined, adminA.cookie)).status, 200);
      const missedOrder = await call("/orders", "POST", {
        outletId: hsr.id, brand: "WrapStreet", source: "DIRECT",
        items: [{ name: "Missed Veg Mini Wrap", quantity: 2, prepMinutes: 11, isVeg: true, baseName: "Veg Mini" }],
      }, adminA.cookie);
      assert.equal(missedOrder.status, 201);
      const missedTicketId = missedOrder.data.tickets[0].id;

      // Reconnect and recover authoritative active tickets after sync:ready cursor arrives.
      const vegReconn = await connectClient(port, vegUser.cookie);
      sockets.push(vegReconn.socket);
      const readyEvt = await waitForEvent(vegReconn.events, e => e.name === "sync:ready", 2000);
      assert.ok(typeof readyEvt.payload?.latestSeq === "number" && readyEvt.payload.latestSeq >= 2, "sync:ready should include advancing seq cursor");

      const recovered = await call("/kitchen/tickets", "GET", undefined, vegUser.cookie);
      assert.equal(recovered.status, 200);
      const ids = recovered.data.map(t => t.id);
      assert.equal(new Set(ids).size, ids.length, "Recovered ticket list must not contain duplicates");
      assert.ok(ids.includes(missedTicketId), "Missed ticket created during disconnect MUST be recovered");
      assert.equal(ids.includes(firstTicketId), false, "Ticket marked ready during disconnect must NOT stay active");
      assert.ok(recovered.data.every(t => t.station === "Veg Mini Station"), "Recovery must stay station-authorized");

      // ── Task 3: Concurrency-safe outlet-wide sold-out across shared bases & brands ──
      // Mark the dish-linked shared base sold out at HSR only.
      const sellOut = await call(`/outlets/${hsr.id}/bases/${sharedCurry.id}/status`, "PUT", { soldOut: true }, adminA.cookie);
      assert.equal(sellOut.status, 200);
      assert.equal(sellOut.data.soldOut, true);

      // Simultaneous orders across multiple brands (Bowlful + WrapStreet) and both dishId & baseName paths at HSR must ALL return 409.
      const hsrBurst = await Promise.all([
        call("/orders", "POST", { outletId: hsr.id, brand: "Bowlful", source: "DIRECT", items: [{ dishId: dishBowl.id, name: dishBowl.name, quantity: 1, prepMinutes: 12, isVeg: true }] }, adminA.cookie),
        call("/orders", "POST", { outletId: hsr.id, brand: "WrapStreet", source: "DIRECT", items: [{ dishId: dishWrap.id, name: dishWrap.name, quantity: 1, prepMinutes: 10, isVeg: true }] }, adminA.cookie),
        call("/orders", "POST", { outletId: hsr.id, brand: "Bowlful", source: "DIRECT", items: [{ name: "Manual Curry Bowl", quantity: 1, prepMinutes: 12, isVeg: true, baseName: sharedCurry.name }] }, adminA.cookie),
        call("/orders", "POST", { outletId: hsr.id, brand: "WrapStreet", source: "DIRECT", items: [{ dishId: dishWrap.id, name: dishWrap.name, quantity: 2, prepMinutes: 10, isVeg: true }] }, adminA.cookie),
      ]);
      for (const res of hsrBurst) {
        assert.equal(res.status, 409, `Expected 409 for sold-out shared base at HSR, got ${res.status}`);
      }

      // Same shared base at Whitefield MUST still accept orders (outlet-wide isolation).
      const wfOrder = await call("/orders", "POST", {
        outletId: wf.id, brand: "Bowlful", source: "DIRECT",
        items: [{ dishId: dishBowl.id, name: dishBowl.name, quantity: 1, prepMinutes: 12, isVeg: true }],
      }, adminA.cookie);
      assert.equal(wfOrder.status, 201, "Whitefield must remain unaffected by HSR sold-out status");

      // Re-open HSR shared base, then race simultaneous orders against a sold-out toggle (zero 500s, clean serialization).
      assert.equal((await call(`/outlets/${hsr.id}/bases/${sharedCurry.id}/status`, "PUT", { soldOut: false }, adminA.cookie)).status, 200);
      const raceResults = await Promise.all([
        call(`/outlets/${hsr.id}/bases/${sharedCurry.id}/status`, "PUT", { soldOut: true }, adminA.cookie),
        call("/orders", "POST", { outletId: hsr.id, brand: "Bowlful", source: "DIRECT", items: [{ dishId: dishBowl.id, name: dishBowl.name, quantity: 1, prepMinutes: 12, isVeg: true }] }, adminA.cookie),
        call("/orders", "POST", { outletId: hsr.id, brand: "WrapStreet", source: "DIRECT", items: [{ dishId: dishWrap.id, name: dishWrap.name, quantity: 1, prepMinutes: 10, isVeg: true }] }, adminA.cookie),
      ]);
      assert.equal(raceResults[0].status, 200);
      for (const r of raceResults.slice(1)) {
        assert.ok(r.status === 201 || r.status === 409, `Expected serialized 201 or 409, got ${r.status}`);
      }
      // After toggle has completed, no further order may bypass sold-out.
      const afterToggle = await call("/orders", "POST", {
        outletId: hsr.id, brand: "Bowlful", source: "DIRECT",
        items: [{ dishId: dishBowl.id, name: dishBowl.name, quantity: 1, prepMinutes: 12, isVeg: true }],
      }, adminA.cookie);
      assert.equal(afterToggle.status, 409);

      // Keep unused rivalOutlet clean check
      assert.equal((await call(`/outlets/${rivalOutlet.id}/bases/${sharedCurry.id}/status`, "PUT", { soldOut: true }, adminA.cookie)).status, 404);
    } finally {
      for (const s of sockets) s.disconnect();
      srv.child.kill();
      await db.$disconnect();
    }
  });

  if (testRedisUrl) {
    test("Weekly task 4: BullMQ menu-import worker stages, reports row-by-row, commits idempotently", { timeout: 60000 }, async () => {
      const db = new PrismaClient({ datasources: { db: { url: testDbUrl } } });
      const secret = randomBytes(48).toString("hex");
      const port = await pickPort();
      const srv = await startServer(port, secret, { REDIS_URL: testRedisUrl });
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
      const pollBatch = async (id, targetStatuses, cookie) => {
        for (let i = 0; i < 60; i++) {
          const res = await call(`/imports/${id}`, "GET", undefined, cookie);
          assert.equal(res.status, 200);
          if (targetStatuses.includes(res.data.status)) return res.data;
          await new Promise(r => setTimeout(r, 150));
        }
        throw new Error(`Batch ${id} did not reach ${targetStatuses.join("/")}`);
      };

      try {
        // Wait for BullMQ/Redis connection to become ready.
        let connected = false;
        for (let i = 0; i < 40; i++) {
          const h = await (await fetch(srv.base + "/health")).json();
          if (h.queue?.connected) { connected = true; break; }
          await new Promise(r => setTimeout(r, 150));
        }
        assert.equal(connected, true, "Expected server BullMQ queue to connect to TEST_REDIS_URL");

        const { hashPassword } = require("../dist/password.js");
        const comp = await db.company.create({ data: { name: "BullMQ Import Co" } });
        const email = `bmq-${randomBytes(4).toString("hex")}@example.test`;
        const password = "StrongPassword123!";
        const passwordHash = await hashPassword(password);
        await db.user.create({ data: { name: "BMQ Admin", email, passwordHash, role: "ADMIN", companyId: comp.id } });
        const login = await fetch(srv.base + "/auth/login", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        assert.equal(login.status, 200);
        const cookie = login.headers.get("set-cookie").split(";")[0];
        await db.brand.upsert({ where: { name: "Bowlful" }, create: { name: "Bowlful" }, update: {} });

        const sku = `BMQ-${randomBytes(3).toString("hex").toUpperCase()}`;
        const payload = {
          fileName: "bullmq-test.xlsx",
          dishes: [
            { sku, brand: "Bowlful", name: "BullMQ Valid Bowl", isVeg: true, prepMinutes: 12, packagingCode: "PKG-B", sitePricePaise: 15000, zomatoPricePaise: 18000, swiggyPricePaise: 18000, bases: ["Veg Mini"] },
            { sku: `${sku}-W`, brand: "Bowlful", name: "BullMQ Warn Bowl", isVeg: true, prepMinutes: 10, bases: ["Veg Mini"] },
            { sku: "", brand: "Unknown", name: "", isVeg: true, prepMinutes: "bad" },
          ],
        };

        const stagedRes = await call("/imports/menu", "POST", payload, cookie);
        assert.equal(stagedRes.status, 202, "Expected 202 Accepted when BullMQ is connected");
        assert.equal(stagedRes.data.queued, true);
        assert.ok(String(stagedRes.data.jobId).startsWith("menu-stage-"));

        const staged = await pollBatch(stagedRes.data.id, ["STAGED", "FAILED"], cookie);
        assert.equal(staged.status, "STAGED");
        assert.equal(staged.totalRows, 3);
        assert.equal(staged.validRows, 1);
        assert.equal(staged.warningRows, 1);
        assert.equal(staged.errorRows, 1);
        assert.equal(staged.rows.length, 3);

        // Commit via real BullMQ worker.
        const commitRes = await call(`/imports/${staged.id}/commit`, "POST", undefined, cookie);
        assert.equal(commitRes.status, 202);
        assert.equal(commitRes.data.queued, true);
        const committed = await pollBatch(staged.id, ["COMMITTED", "FAILED"], cookie);
        assert.equal(committed.status, "COMMITTED");
        assert.equal(committed.importedRows, 1);

        // Repeated commit on same batch is idempotent (0 new imports).
        const recommit = await call(`/imports/${staged.id}/commit`, "POST", undefined, cookie);
        assert.equal(recommit.status, 200);
        assert.equal(recommit.data.imported, 0);

        // Two identical repeat imports staged and committed concurrently produce zero duplicate dishes.
        const [b1Res, b2Res] = await Promise.all([
          call("/imports/menu", "POST", { ...payload, fileName: "repeat-1.xlsx" }, cookie),
          call("/imports/menu", "POST", { ...payload, fileName: "repeat-2.xlsx" }, cookie),
        ]);
        const [b1, b2] = await Promise.all([
          pollBatch(b1Res.data.id, ["STAGED", "FAILED"], cookie),
          pollBatch(b2Res.data.id, ["STAGED", "FAILED"], cookie),
        ]);
        await Promise.all([
          call(`/imports/${b1.id}/commit`, "POST", undefined, cookie),
          call(`/imports/${b2.id}/commit`, "POST", undefined, cookie),
        ]);
        await Promise.all([
          pollBatch(b1.id, ["COMMITTED", "FAILED"], cookie),
          pollBatch(b2.id, ["COMMITTED", "FAILED"], cookie),
        ]);
        const dishes = await db.dish.findMany({ where: { sku } });
        assert.equal(dishes.length, 1, "Repeated concurrent BullMQ imports must never duplicate dishes");
      } finally {
        srv.child.kill();
        await db.$disconnect();
      }
    });
  }
}
