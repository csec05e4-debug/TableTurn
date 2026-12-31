const test = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { mailConfig, sendEmail } = require("../dist/mail.js");

test("Resend sends the configured message and rejects provider failures", async () => {
  const previous = { key: process.env.RESEND_API_KEY, from: process.env.RESEND_FROM, fetch: global.fetch };
  const key = randomBytes(24).toString("hex");
  process.env.RESEND_API_KEY = key;
  process.env.RESEND_FROM = "TableTurn <test@example.test>";
  const originalError = console.error;
  try {
    let checked = false;
    global.fetch = async (url, options) => {
      const body = JSON.parse(options.body);
      checked = url === "https://api.resend.com/emails" && options.headers.Authorization === "Bearer " + key &&
        body.to[0] === "recipient@example.test" && body.from === process.env.RESEND_FROM;
      return { ok: true };
    };
    assert.equal(await sendEmail(mailConfig(), "recipient@example.test", "Test", "Test message"), true);
    assert.ok(checked, "Provider request is correctly formed");
    let logged = "";
    console.error = (...args) => { logged += JSON.stringify(args); };
    global.fetch = async () => ({ ok: false, status: 401 });
    assert.equal(await sendEmail(mailConfig(), "recipient@example.test", "Test", "Test message"), false);
    assert.ok(!logged.includes(key), "Provider errors do not expose credentials");
  } finally {
    global.fetch = previous.fetch;
    console.error = originalError;
    if (previous.key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = previous.key;
    if (previous.from === undefined) delete process.env.RESEND_FROM; else process.env.RESEND_FROM = previous.from;
  }
});

test("Gmail uses the authenticated sender and rejects incomplete credentials", () => {
  const saved = { ...process.env };
  try {
    process.env.MAIL_PROVIDER = "gmail";
    process.env.SMTP_USER = "sender@gmail.com";
    delete process.env.SMTP_PASSWORD;
    assert.equal(mailConfig(), null);
    process.env.SMTP_PASSWORD = "abcd efgh ijkl mnop";
    process.env.RESEND_API_KEY = "unused";
    process.env.RESEND_FROM = "unused@example.test";
    const config = mailConfig();
    assert.equal(config.provider, "smtp");
    assert.equal(config.from, "sender@gmail.com");
  } finally {
    for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key];
    Object.assign(process.env, saved);
  }
});

test("Gmail API composes and submits a MIME message over HTTPS", async () => {
  const savedFetch = global.fetch;
  const calls = [];
  try {
    global.fetch = async (url, options) => {
      calls.push({ url, options });
      return url.includes("oauth2.googleapis.com")
        ? { ok: true, json: async () => ({ access_token: "test-access", expires_in: 3600 }) }
        : { ok: true, json: async () => ({ id: "test-msg", threadId: "test-thread" }) };
    };
    assert.equal(await sendEmail({ provider: "gmail-api", from: "sender@gmail.com", clientId: "test-client",
      clientSecret: "test-secret", refreshToken: "test-refresh" }, "recipient@example.test", "Verify", "Code 123456"), true);
    assert.equal(calls.length, 2);
    assert.equal(calls[1].options.headers.Authorization, "Bearer test-access");
    const mime = Buffer.from(JSON.parse(calls[1].options.body).raw, "base64url").toString();
    assert.match(mime, /From: TableTurn Team <sender@gmail\.com>/);
    assert.match(mime, /To: recipient@example.test/);
    assert.match(mime, /Code 123456/);
  } finally { global.fetch = savedFetch; }
});
