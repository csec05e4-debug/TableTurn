// Requires a migrated, disposable tableturn_test_* database and a production build.
const test = require("node:test");
const assert = require("node:assert/strict");
const net = require("node:net");
const { spawn, execFile } = require("node:child_process");
const { promisify } = require("node:util");
const { randomBytes } = require("node:crypto");
const jwt = require("jsonwebtoken");
const { PrismaClient } = require("@prisma/client");

const url = process.env.TEST_DATABASE_URL;
if (!url || !/^\/tableturn_test_[a-z0-9_]+$/.test(new URL(url).pathname)) {
  throw new Error("TEST_DATABASE_URL must name a disposable tableturn_test_* database.");
}
const db = new PrismaClient({ datasources: { db: { url } } });
const messages = [];
const smtp = net.createServer(socket => {
  socket.setEncoding("utf8");
  socket.write("220 localhost test SMTP\r\n");
  let buffer = "", data = false, body = "";
  socket.on("data", chunk => {
    buffer += chunk;
    while (buffer.includes("\r\n")) {
      const end = buffer.indexOf("\r\n");
      const line = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      if (data) {
        if (line === ".") { messages.push(body); body = ""; data = false; socket.write("250 accepted\r\n"); }
        else body += line + "\n";
      } else if (/^EHLO|^HELO/i.test(line)) socket.write("250 localhost\r\n");
      else if (/^DATA/i.test(line)) { data = true; socket.write("354 continue\r\n"); }
      else if (/^QUIT/i.test(line)) { socket.end("221 bye\r\n"); }
      else socket.write("250 OK\r\n");
    }
  });
});
const listen = server => new Promise(resolve => server.listen(0, "127.0.0.1", () => resolve(server.address().port)));
const close = server => new Promise(resolve => server.close(resolve));

test("isolated authentication and First Slice flows", { timeout: 120000 }, async () => {
  const smtpPort = await listen(smtp);
  const reservation = net.createServer();
  const port = await listen(reservation);
  await close(reservation);
  const secret = randomBytes(48).toString("hex");
  const appEnv = {
    ...process.env, DATABASE_URL: url, PORT: String(port), NODE_ENV: "test", COOKIE_SECURE: "false",
    JWT_SECRET: secret, MAIL_PROVIDER: "smtp", SMTP_HOST: "127.0.0.1", SMTP_PORT: String(smtpPort),
    RESEND_API_KEY: "", RESEND_FROM: "",
    SMTP_FROM: "test@example.test", SMTP_USER: "", SMTP_PASSWORD: "", SMTP_ALLOW_INSECURE: "true",
  };
  let serverErrors = 0;
  const startChild = () => {
    const processHandle = spawn(process.execPath, ["dist/server.js"], {
      env: appEnv, stdio: ["ignore", "ignore", "pipe"],
    });
    processHandle.stderr.on("data", () => { serverErrors++; });
    return processHandle;
  };
  const stopChild = processHandle => new Promise(resolve => {
    if (processHandle.exitCode !== null || processHandle.signalCode !== null) { resolve(); return; }
    processHandle.once("exit", resolve);
    processHandle.kill();
  });
  let child = startChild();
  const base = "http://127.0.0.1:" + port + "/api/v1";
  async function call(path, method = "GET", body, cookie) {
    const response = await fetch(base + path, { method, headers: {
      ...(body ? { "content-type": "application/json" } : {}), ...(cookie ? { cookie } : {}),
    }, body: body ? JSON.stringify(body) : undefined });
    return { status: response.status, data: await response.json(), cookie: response.headers.get("set-cookie")?.split(";")[0] };
  }
  const code = () => {
    const match = messages.at(-1)?.match(/verification code is (\d{6})/);
    assert.ok(!!match, "SMTP message contains a verification code");
    return match[1];
  };
  try {
    for (let i = 0; i < 100; i++) {
      try { if ((await fetch(base + "/health")).ok) break; } catch {}
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.equal((await call("/auth/status")).status, 200);
    assert.equal((await call("/auth/status", "GET", undefined, "tableturn_session=invalid")).data.user, null);
    await promisify(execFile)(process.execPath, ["--test", "tests/auth.test.cjs", "tests/slice.test.cjs"], {
      env: { ...process.env, TEST_API_URL: base },
    });
    const password = randomBytes(24).toString("hex"), replacement = randomBytes(24).toString("hex");
    const email = "first-" + randomBytes(8).toString("hex") + "@example.test";
    const reg = await call("/register", "POST", { name: "Test Operator", email, password, role: "ADMIN" });
    assert.equal(reg.status, 202);
    assert.equal((await call("/login", "POST", { email, password })).status, 401);
    assert.equal((await call("/resend-otp", "POST", { challengeId: reg.data.challengeId })).status, 429);
    assert.equal((await call("/verify-otp", "POST", { challengeId: reg.data.challengeId, code: "invalid" })).status, 400);
    assert.equal((await call("/verify-otp", "POST", { challengeId: reg.data.challengeId, code: code() === "000000" ? "000001" : "000000" })).status, 400);
    const verification = await call("/verify-otp", "POST", { challengeId: reg.data.challengeId, code: code() });
    assert.equal(verification.status, 200);
    assert.equal(verification.data.user.role, "OPERATOR");
    const cookie = verification.cookie;
    const token = cookie.split("=")[1];
    const claims = jwt.verify(token, secret, { algorithms: ["HS256"], issuer: "tableturn", audience: "tableturn-workspace" });
    assert.ok(!!claims.exp && !!claims.jti, "signed token has expiry and identifier");
    assert.equal((await call("/session", "GET", undefined, cookie)).status, 200);
    assert.equal((await call("/users", "GET", undefined, cookie)).status, 403);
    assert.equal((await call("/session", "GET", undefined, "tableturn_session=invalid")).status, 401);
    const expired = jwt.sign({ jti: claims.jti }, secret, { subject: claims.sub, issuer: "tableturn", audience: "tableturn-workspace", expiresIn: -1 });
    assert.equal((await call("/session", "GET", undefined, "tableturn_session=" + expired)).status, 401);
    assert.equal((await call("/verify-otp", "POST", { challengeId: reg.data.challengeId, code: code() })).status, 400);
    const company = await call("/companies", "POST", { name: "Isolated Test Company" }, cookie);
    assert.equal(company.status, 201);
    const bowlfulBrands = await db.brand.findMany({ where: { name: { in: ["Bowlful", "WrapStreet", "Desi Dabba"] } } });
    await db.companyBrand.createMany({ data: bowlfulBrands.map(brand => ({ companyId: company.data.id, brandId: brand.id })) });
    assert.equal((await call("/companies/" + company.data.id, "GET", undefined, cookie)).data.name, "Isolated Test Company");
    const outlets = [];
    for (const name of ["HSR", "Whitefield"]) {
      const outlet = await call("/outlets", "POST", { name, companyId: company.data.id }, cookie);
      assert.equal(outlet.status, 201); outlets.push(outlet.data.id);
      const detail = await call("/outlets/" + outlet.data.id, "GET", undefined, cookie);
      assert.equal(detail.data.company.id, company.data.id);
    }
    await stopChild(child);
    child = startChild();
    let restarted = false;
    for (let i = 0; i < 100; i++) {
      try { if ((await fetch(base + "/health")).ok) { restarted = true; break; } } catch {}
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.ok(restarted, "Application restarted");
    assert.equal((await call("/companies/" + company.data.id, "GET", undefined, cookie)).data.name, "Isolated Test Company");
    for (const outletId of outlets) {
      assert.equal((await call("/outlets/" + outletId, "GET", undefined, cookie)).data.company.id, company.data.id);
    }
    const baseRecord = await call("/veg-mini", "GET", undefined, cookie);
    assert.equal(baseRecord.status, 200);
    assert.deepEqual(baseRecord.data.brands, ["Bowlful", "WrapStreet", "Desi Dabba"]);
    assert.deepEqual(baseRecord.data.items, ["Dal", "Sabzi", "Rice", "Roti"]);
    assert.equal(await db.base.count({ where: { name: "Veg Mini" } }), 1);
    for (const index of [0, 1]) {
      assert.equal((await call("/outlets/" + outlets[index] + "/veg-mini", "PUT", { soldOut: true }, cookie)).status, 200);
      const rows = (await call("/outlets", "GET", undefined, cookie)).data;
      assert.equal(rows.find(o => o.id === outlets[index]).soldOut, true);
      assert.equal(rows.find(o => o.id === outlets[1 - index]).soldOut, false);
      assert.equal((await call("/outlets/" + outlets[index] + "/veg-mini", "PUT", { soldOut: false }, cookie)).status, 200);
    }
    assert.equal((await call("/logout", "POST", {}, cookie)).status, 200);
    assert.equal((await call("/session", "GET", undefined, cookie)).status, 401);
    assert.equal((await call("/login", "POST", { email, password: "incorrect" })).status, 401);
    const login = await call("/login", "POST", { email, password });
    assert.equal(login.status, 200);
    const forgot = await call("/forgot-password", "POST", { email });
    assert.equal(forgot.status, 202);
    const reset = await call("/verify-otp", "POST", { challengeId: forgot.data.challengeId, code: code() });
    assert.equal(reset.status, 200);
    assert.equal((await call("/reset-password", "POST", { resetToken: reset.data.resetToken, password: replacement, confirmPassword: replacement })).status, 200);
    assert.equal((await call("/session", "GET", undefined, login.cookie)).status, 401);
    assert.equal((await call("/reset-password", "POST", { resetToken: reset.data.resetToken, password: replacement, confirmPassword: replacement })).status, 400);
    assert.equal((await call("/login", "POST", { email, password })).status, 401);
    const activeLogin = await call("/login", "POST", { email, password: replacement });
    assert.equal(activeLogin.status, 200);
    const secondEmail = "second-" + randomBytes(8).toString("hex") + "@example.test";
    const second = await call("/register", "POST", { name: "Second Operator", email: secondEmail, password });
    assert.equal(second.status, 202);
    const secondVerification = await call("/verify-otp", "POST", { challengeId: second.data.challengeId, code: code() });
    assert.equal(secondVerification.status, 200);
    assert.equal(secondVerification.data.user.role, "OPERATOR");
    assert.equal((await call("/logout", "POST", {}, secondVerification.cookie)).status, 200);
    const secondLogin = await call("/login", "POST", { email: secondEmail, password });
    assert.equal(secondLogin.status, 200);
    const secondCompany = await call("/companies", "POST", { name: "Second Isolated Company" }, secondLogin.cookie);
    assert.equal(secondCompany.status, 201);
    assert.equal((await call("/veg-mini", "GET", undefined, secondLogin.cookie)).status, 404);
    const otherBrand = await db.brand.create({ data: { name: "OtherBrand" } });
    await db.companyBrand.create({ data: { companyId: secondCompany.data.id, brandId: otherBrand.id } });
    const secondOutlet = await call("/outlets", "POST", { name: "Other Company Outlet", companyId: secondCompany.data.id }, secondLogin.cookie);
    assert.equal(secondOutlet.status, 201);
    const secondPrivateOrder = await call("/orders", "POST", {
      outletId: secondOutlet.data.id, brand: "OtherBrand", source: "PHONE",
      items: [{ name: "Other company dish", quantity: 1, prepMinutes: 10, isVeg: true, baseName: "Veg Mini" }],
    }, secondLogin.cookie);
    assert.equal(secondPrivateOrder.status, 201);
    assert.equal((await call("/outlets/" + secondOutlet.data.id, "GET", undefined, activeLogin.cookie)).status, 404);
    assert.equal((await call("/orders/" + secondPrivateOrder.data.id, "GET", undefined, activeLogin.cookie)).status, 404);
    assert.equal((await call("/kitchen/tickets/" + secondPrivateOrder.data.tickets[0].id + "/ready", "POST", undefined, activeLogin.cookie)).status, 404);
    const privateOrder = await call("/orders", "POST", {
      outletId: outlets[0], brand: "Bowlful", source: "DIRECT",
      items: [{ name: "Private company order", quantity: 1, prepMinutes: 10, isVeg: true, baseName: "Veg Mini" }],
    }, activeLogin.cookie);
    assert.equal(privateOrder.status, 201);
    assert.equal((await call("/orders/" + privateOrder.data.id, "GET", undefined, secondLogin.cookie)).status, 404);
    assert.equal((await call("/kitchen/tickets/" + privateOrder.data.tickets[0].id + "/ready", "POST", undefined, secondLogin.cookie)).status, 404);
    assert.equal((await call("/companies/" + company.data.id, "GET", undefined, secondLogin.cookie)).status, 404);
    assert.equal((await call("/outlets/" + outlets[0], "GET", undefined, secondLogin.cookie)).status, 404);
    assert.equal((await call("/companies/" + secondCompany.data.id, "GET", undefined, activeLogin.cookie)).status, 404);
    const station = await call("/outlets/" + outlets[0] + "/stations", "POST", { name: "Veg Mini Station" }, activeLogin.cookie);
    assert.equal(station.status, 201);
    const assignedStation = await call("/companies/" + company.data.id + "/staff", "POST", {
      email: secondEmail, role: "STATION", outletIds: [outlets[0]], stationIds: [station.data.id],
    }, activeLogin.cookie);
    assert.equal(assignedStation.status, 201);
    const assignedStationDirectory = await call("/outlets/" + outlets[0] + "/stations", "GET", undefined, secondLogin.cookie);
    assert.ok(assignedStationDirectory.data.some(item => item.id === station.data.id));
    assert.equal((await call("/outlets/" + outlets[0], "GET", undefined, secondLogin.cookie)).status, 200);
    assert.equal((await call("/outlets/" + outlets[1], "GET", undefined, secondLogin.cookie)).status, 404);
    assert.equal((await call("/outlets/" + outlets[0] + "/veg-mini", "PUT", { soldOut: true }, secondLogin.cookie)).status, 404);
    const roleScopedOrders = await call("/orders", "GET", undefined, secondLogin.cookie);
    assert.ok(roleScopedOrders.data.some(order => order.id === secondPrivateOrder.data.id));
    assert.ok(!roleScopedOrders.data.some(order => order.outlet.id === outlets[0]));
    assert.equal((await call("/orders?outletId=" + outlets[0], "GET", undefined, secondLogin.cookie)).status, 404);
    const allowedStationOrder = await call("/orders", "POST", {
      outletId: outlets[0], brand: "Bowlful", source: "DIRECT",
      items: [{ name: "Assigned station dish", quantity: 1, prepMinutes: 10, isVeg: true, baseName: "Veg Mini" }],
    }, activeLogin.cookie);
    assert.equal(allowedStationOrder.status, 201);
    const otherStationOrder = await call("/orders", "POST", {
      outletId: outlets[0], brand: "Bowlful", source: "DIRECT",
      items: [{ name: "Unassigned station dish", quantity: 1, prepMinutes: 10, isVeg: true }],
    }, activeLogin.cookie);
    assert.equal(otherStationOrder.status, 201);
    const stationQueue = await call("/kitchen/tickets", "GET", undefined, secondLogin.cookie);
    assert.ok(stationQueue.data.some(ticket => ticket.id === allowedStationOrder.data.tickets[0].id));
    assert.ok(!stationQueue.data.some(ticket => ticket.id === otherStationOrder.data.tickets[0].id));
    assert.equal((await call("/kitchen/tickets/" + otherStationOrder.data.tickets[0].id + "/ready", "POST", undefined, secondLogin.cookie)).status, 404);
    const viewerAssignment = await call("/companies/" + company.data.id + "/staff", "POST", {
      email: secondEmail, role: "VIEWER", outletIds: [outlets[0]], stationIds: [],
    }, activeLogin.cookie);
    assert.equal(viewerAssignment.status, 201);
    const viewerOrders = await call("/orders", "GET", undefined, secondLogin.cookie);
    assert.ok(!viewerOrders.data.some(order => order.id === allowedStationOrder.data.id));
    assert.equal((await call("/orders/" + allowedStationOrder.data.id, "GET", undefined, secondLogin.cookie)).status, 404);
    assert.equal((await call("/outlets/" + outlets[0] + "/stations", "GET", undefined, secondLogin.cookie)).status, 404);
    const shiftLeadAssignment = await call("/companies/" + company.data.id + "/staff", "POST", {
      email: secondEmail, role: "SHIFT_LEAD", outletIds: [outlets[0]], stationIds: [],
    }, activeLogin.cookie);
    assert.equal(shiftLeadAssignment.status, 201);
    const shiftLeadOrders = await call("/orders", "GET", undefined, secondLogin.cookie);
    assert.ok(shiftLeadOrders.data.some(order => order.id === allowedStationOrder.data.id));
    assert.equal((await call("/orders", "POST", {
      outletId: outlets[0], brand: "Bowlful", source: "DIRECT",
      items: [{ name: "Station must not create", quantity: 1, prepMinutes: 10, isVeg: true, baseName: "Veg Mini" }],
    }, secondLogin.cookie)).status, 403);
    const orderDeskAssignment = await call("/companies/" + company.data.id + "/staff", "POST", {
      email: secondEmail, role: "ORDER_DESK", outletIds: [outlets[0]], stationIds: [],
    }, activeLogin.cookie);
    assert.equal(orderDeskAssignment.status, 201);
    assert.ok((await call("/orders", "GET", undefined, secondLogin.cookie)).data.some(order => order.id === allowedStationOrder.data.id));
    assert.ok(!(await call("/kitchen/tickets", "GET", undefined, secondLogin.cookie)).data.some(ticket => ticket.order?.outlet?.name === "HSR" || ticket.order?.outlet?.name === "Whitefield"), "Order Desk cannot read kitchen tickets in its assigned company");
    const deskCreatedOrder = await call("/orders", "POST", {
      outletId: outlets[0], brand: "Bowlful", source: "PHONE",
      items: [{ name: "Order Desk role test", quantity: 1, prepMinutes: 8, isVeg: true, baseName: "Veg Mini" }],
    }, secondLogin.cookie);
    assert.equal(deskCreatedOrder.status, 201);
    assert.equal((await call("/kitchen/tickets/" + deskCreatedOrder.data.tickets[0].id + "/ready", "POST", undefined, secondLogin.cookie)).status, 404);

    const headChefAssignment = await call("/companies/" + company.data.id + "/staff", "POST", {
      email: secondEmail, role: "HEAD_CHEF", outletIds: [outlets[0]], stationIds: [],
    }, activeLogin.cookie);
    assert.equal(headChefAssignment.status, 201);
    assert.ok((await call("/kitchen/tickets", "GET", undefined, secondLogin.cookie)).data.some(ticket => ticket.id === deskCreatedOrder.data.tickets[0].id));
    assert.equal((await call("/kitchen/tickets/" + deskCreatedOrder.data.tickets[0].id + "/ready", "POST", undefined, secondLogin.cookie)).status, 404);

    const stationAgain = await call("/companies/" + company.data.id + "/staff", "POST", {
      email: secondEmail, role: "STATION", outletIds: [outlets[0]], stationIds: [station.data.id],
    }, activeLogin.cookie);
    assert.equal(stationAgain.status, 201);
    assert.equal((await call("/kitchen/tickets/" + deskCreatedOrder.data.tickets[0].id + "/ready", "POST", undefined, secondLogin.cookie)).status, 200);
    const packerAssignment = await call("/companies/" + company.data.id + "/staff", "POST", {
      email: secondEmail, role: "PACKER", outletIds: [outlets[0]], stationIds: [],
    }, activeLogin.cookie);
    assert.equal(packerAssignment.status, 201);
    assert.ok((await call("/orders", "GET", undefined, secondLogin.cookie)).data.some(order => order.id === deskCreatedOrder.data.id));
    assert.equal((await call("/orders", "POST", {
      outletId: outlets[0], brand: "Bowlful", source: "DIRECT",
      items: [{ name: "Packer cannot create", quantity: 1, prepMinutes: 5, isVeg: true }],
    }, secondLogin.cookie)).status, 403);
    const packed = await call("/orders/" + deskCreatedOrder.data.id + "/pack-item", "POST", {
      itemId: deskCreatedOrder.data.items[0].id,
      orderNumber: deskCreatedOrder.data.orderNumber,
      brandName: "Bowlful",
    }, secondLogin.cookie);
    assert.equal(packed.status, 200);
    assert.equal(packed.data.status, "PACKED");
    const handedOver = await call("/orders/" + deskCreatedOrder.data.id + "/handover", "POST", {
      code: deskCreatedOrder.data.handoverCode,
    }, secondLogin.cookie);
    assert.equal(handedOver.status, 200);
    assert.equal(handedOver.data.order.status, "HANDED_OVER");
    assert.equal((await call("/companies/" + company.data.id, "GET", undefined, activeLogin.cookie)).status, 200);
    assert.equal((await call("/outlets/" + outlets[1] + "/stations", "POST", { name: "Admin managed station" }, activeLogin.cookie)).status, 201);
    const expiredEmail = "expired-" + randomBytes(8).toString("hex") + "@example.test";
    const expiredChallenge = await call("/register", "POST", { name: "Expired Test", email: expiredEmail, password });
    const expiredCode = code();
    const wrongCode = expiredCode === "000000" ? "000001" : "000000";
    for (let i = 0; i < 5; i++) {
      assert.equal((await call("/verify-otp", "POST", { challengeId: expiredChallenge.data.challengeId, code: wrongCode })).status, 400);
    }
    assert.equal((await call("/verify-otp", "POST", { challengeId: expiredChallenge.data.challengeId, code: expiredCode })).status, 400);
    await db.emailChallenge.update({ where: { id: expiredChallenge.data.challengeId }, data: { expiresAt: new Date(0), sentAt: new Date(0), attempts: 0 } });
    assert.equal((await call("/verify-otp", "POST", { challengeId: expiredChallenge.data.challengeId, code: expiredCode })).status, 400);
    assert.equal((await call("/resend-otp", "POST", { challengeId: expiredChallenge.data.challengeId })).status, 200);
    assert.equal((await call("/verify-otp", "POST", { challengeId: expiredChallenge.data.challengeId, code: code() })).status, 200);
    assert.equal(messages.length, 5);
    const { hashPassword } = require("../dist/password.js");
    const adminEmail = "admin-" + randomBytes(8).toString("hex") + "@example.test";
    await db.user.create({ data: { email: adminEmail, name: "Test Administrator", role: "ADMIN", passwordHash: await hashPassword(password) } });
    const admin = await call("/login", "POST", { email: adminEmail, password });
    assert.equal(admin.status, 200);
    const users = await call("/users", "GET", undefined, admin.cookie);
    const secondUser = users.data.find(u => u.email === secondEmail);
    assert.ok(secondUser);
    assert.equal((await call("/users/" + secondUser.id + "/role", "PATCH", { role: "ADMIN" }, secondLogin.cookie)).status, 403);
    assert.equal((await call("/users/" + secondUser.id + "/role", "PATCH", { role: "ADMIN" }, admin.cookie)).status, 200);
    assert.equal((await call("/users/" + secondUser.id + "/role", "PATCH", { role: "OPERATOR" }, admin.cookie)).status, 200);
    if (process.env.EDGE_PATH) {
      await require("./browser-verified.cjs").runBrowser({ origin: "http://127.0.0.1:" + port, getCode: code });
    }
    const limitedEmail = "limit-" + randomBytes(8).toString("hex") + "@example.test";
    const limited = await call("/register", "POST", { name: "Limit Test", email: limitedEmail, password });
    assert.equal(limited.status, 202);
    for (let i = 1; i < 5; i++) {
      await db.emailChallenge.update({ where: { id: limited.data.challengeId }, data: { sentAt: new Date(0) } });
      assert.equal((await call("/resend-otp", "POST", { challengeId: limited.data.challengeId })).status, 200);
    }
    await db.emailChallenge.update({ where: { id: limited.data.challengeId }, data: { sentAt: new Date(0) } });
    assert.equal((await call("/resend-otp", "POST", { challengeId: limited.data.challengeId })).status, 429);
    await db.emailChallenge.update({ where: { id: limited.data.challengeId }, data: { sendWindowAt: new Date(0) } });
    assert.equal((await call("/resend-otp", "POST", { challengeId: limited.data.challengeId })).status, 200);
    const count = messages.length;
    const unknown = await call("/forgot-password", "POST", { email: "unknown-" + randomBytes(8).toString("hex") + "@example.test" });
    assert.equal(unknown.status, 202);
    assert.equal(messages.length, count);
    assert.equal((await call("/verify-otp", "POST", { challengeId: unknown.data.challengeId, code: "000000" })).status, 400);
    assert.equal(serverErrors, 0, "No backend error output during the test");
  } finally {
    await stopChild(child);
    await close(smtp);
    await db.$disconnect();
  }
});
