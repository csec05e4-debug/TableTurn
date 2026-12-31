const { spawn } = require("node:child_process");
const { mkdtemp, readFile, rm } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const path = require("node:path");
const { randomBytes } = require("node:crypto");
const assert = require("node:assert/strict");

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(check) {
  for (let i = 0; i < 300; i++) {
    try { const result = await check(); if (result) return result; } catch {}
    await sleep(200);
  }
  throw new Error("Browser check timed out.");
}

exports.runBrowser = async function ({ origin, getCode }) {
  const profile = await mkdtemp(path.join(tmpdir(), "tableturn-browser-"));
  const browser = spawn(process.env.EDGE_PATH, [
    "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--remote-debugging-port=0", "--user-data-dir=" + profile, "about:blank",
  ], { windowsHide: true, stdio: "ignore" });
  let ws;
  const exceptions = [];
  const failedResponses = [];
  try {
    const port = await until(async () => (await readFile(path.join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]);
    const target = await until(async () => (await (await fetch("http://127.0.0.1:" + port + "/json/list")).json()).find(t => t.type === "page"));
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
    let sequence = 0;
    const waiting = new Map();
    ws.onmessage = event => {
      const data = JSON.parse(event.data);
      if (data.method === "Runtime.exceptionThrown") exceptions.push(true);
      if (data.method === "Runtime.consoleAPICalled" && data.params?.type === "error") exceptions.push(true);
      if (data.method === "Network.responseReceived" && data.params?.response?.status >= 400) failedResponses.push(data.params.response.status);
      const pending = waiting.get(data.id);
      if (!pending) return;
      waiting.delete(data.id);
      if (data.error) pending.reject(new Error("Browser command failed.")); else pending.resolve(data.result);
    };
    const command = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++sequence;
      waiting.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
    const evaluate = async expression => {
      const result = await command("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) throw new Error("Browser evaluation failed.");
      return result.result.value;
    };
    const wait = expression => until(() => evaluate(expression));
    await command("Runtime.enable");
    await command("Network.enable");
    const submit = async values => evaluate(`(() => {
      const values = ${JSON.stringify(values)};
      for (const [name, value] of Object.entries(values)) document.querySelector('[name="' + name + '"]').value = value;
      document.querySelector('.auth-submit').click();
      return true;
    })()`);
    await command("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await command("Page.navigate", { url: origin + "/register" });
    await wait("!!document.querySelector('[name=confirmPassword]')");
    const email = "browser-" + randomBytes(12).toString("hex") + "@example.test";
    const password = randomBytes(24).toString("hex"), replacement = randomBytes(24).toString("hex");
    await submit({ name: "Browser Operator", email, password, confirmPassword: password });
    await wait("!!document.querySelector('[name=code]')");
    await submit({ code: getCode() });
    await wait("document.querySelector('main h1')?.textContent === 'Dashboard'");
    await wait("!!document.querySelector('.network-brand')");
    await command("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
    assert.equal(await evaluate("document.documentElement.scrollWidth <= innerWidth"), true);
    await evaluate("document.querySelector('[aria-label=\"Sign out\"]').click()");
    await wait("!!document.querySelector('a[href=\"/forgot-password\"]')");
    await evaluate("document.querySelector('a[href=\"/forgot-password\"]').click()");
    await wait("document.querySelector('h2')?.textContent === 'Forgot password'");
    await submit({ email });
    await wait("!!document.querySelector('[name=code]')");
    await submit({ code: getCode() });
    await wait("document.querySelector('h2')?.textContent === 'Set a new password'");
    await submit({ password: replacement, confirmPassword: replacement });
    await wait("document.querySelector('h2')?.textContent === 'Password updated'");
    await evaluate("document.querySelector('a[href=\"/login\"]').click()");
    await wait("document.querySelector('h2')?.textContent === 'Welcome back'");
    await submit({ email, password: replacement });
    await wait("document.querySelector('main h1')?.textContent === 'Dashboard'");
    for (const page of ["Companies", "Outlets", "Brands", "Shared base"]) {
      await evaluate(`Array.from(document.querySelectorAll('nav button')).find(b => b.textContent.trim() === ${JSON.stringify(page)}).click()`);
      await wait(`document.querySelector('main h1')?.textContent === ${JSON.stringify(page)}`);
    }
    const navigate = async page => {
      await evaluate(`Array.from(document.querySelectorAll('nav button')).find(b => b.textContent.trim() === ${JSON.stringify(page)}).click()`);
      await wait(`document.querySelector('main h1')?.textContent === ${JSON.stringify(page)}`);
    };
    const company = "Browser Company " + randomBytes(4).toString("hex");
    await navigate("Companies");
    await wait("!!document.querySelector('.page-heading .primary:not(:disabled)')");
    await evaluate("document.querySelector('.page-heading .primary').click()");
    await wait("!!document.querySelector('dialog [name=name]')");
    await evaluate(`document.querySelector('dialog [name=name]').value = ${JSON.stringify(company)}; document.querySelector('dialog form button.primary').click()`);
    await wait(`Array.from(document.querySelectorAll('.directory-link')).some(b => b.textContent === ${JSON.stringify(company)})`);
    await evaluate(`Array.from(document.querySelectorAll('.directory-link')).find(b => b.textContent === ${JSON.stringify(company)}).click()`);
    await wait("!!document.querySelector('dialog .detail-body h2')");
    await evaluate("document.querySelector('dialog .actions button').click()");
    await navigate("Outlets");
    const names = ["Browser HSR " + randomBytes(3).toString("hex"), "Browser Whitefield " + randomBytes(3).toString("hex")];
    for (const name of names) {
      await wait("!!document.querySelector('.page-heading .primary:not(:disabled)')");
      await evaluate("document.querySelector('.page-heading .primary').click()");
      await wait("!!document.querySelector('dialog [name=companyId]')");
      await evaluate(`(() => {
        document.querySelector('dialog [name=name]').value = ${JSON.stringify(name)};
        const select = document.querySelector('dialog [name=companyId]');
        select.value = Array.from(select.options).find(o => o.textContent === ${JSON.stringify(company)}).value;
        document.querySelector('dialog form button.primary').click();
      })()`);
      await wait(`Array.from(document.querySelectorAll('.directory-link')).some(b => b.textContent === ${JSON.stringify(name)})`);
    }
    const switchFor = name => `Array.from(document.querySelectorAll('.outlet-row')).find(r => r.querySelector('.directory-link')?.textContent === ${JSON.stringify(name)})?.querySelector('[role=switch]')`;
    await evaluate(`${switchFor(names[0])}.click()`);
    await wait(`${switchFor(names[0])}?.getAttribute('aria-checked') === 'true'`);
    assert.equal(await evaluate(`${switchFor(names[1])}?.getAttribute('aria-checked')`), "false");
    await evaluate(`${switchFor(names[1])}.click()`);
    await wait(`${switchFor(names[1])}?.getAttribute('aria-checked') === 'true'`);
    assert.equal(await evaluate(`${switchFor(names[0])}?.getAttribute('aria-checked')`), "true");
    assert.equal(exceptions.length, 0, "No uncaught browser exceptions or console errors");
    assert.equal(failedResponses.length, 0, "No failed browser network responses");
  } finally {
    ws?.close();
    browser.kill();
    await new Promise(resolve => { if (browser.exitCode !== null) resolve(); else browser.once("exit", resolve); });
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
};
