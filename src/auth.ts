import { Router, Request, Response, RequestHandler } from "express";
import { Prisma, UserRole } from "@prisma/client";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";
import { db, txOptions } from "./db";
import { hashPassword, verifyPassword } from "./password";
import { mailConfig, sendEmail } from "./mail";

const router = Router();
const issuer = "tableturn";
const audience = "tableturn-workspace";
const lifetime = 8 * 60 * 60;
const codeLifetime = 10 * 60_000;
const cooldown = 60_000;
const cookieName = "tableturn_session";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const route = (fn: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => { void fn(req, res).catch(next); };

function secret() {
  const value = process.env.JWT_SECRET;
  if (!value || Buffer.byteLength(value) < 32) throw new Error("Authentication is not configured.");
  return value;
}
function setCookie(res: Response, token: string, age: number) {
  const secure = process.env.COOKIE_SECURE === "true" ||
    (process.env.COOKIE_SECURE !== "false" && process.env.NODE_ENV === "production");
  res.append("Set-Cookie", cookieName + "=" + token + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + age + (secure ? "; Secure" : ""));
}
function cookieToken(req: Request) {
  return req.headers.cookie?.split(";").map(p => p.trim()).find(p => p.startsWith(cookieName + "="))?.slice(cookieName.length + 1);
}
function codeHash(id: string, code: string) {
  return createHmac("sha256", secret()).update("otp:" + id + ":" + code).digest("hex");
}
function sameHash(a: string, b: string) {
  return /^[a-f0-9]{64}$/.test(a) && /^[a-f0-9]{64}$/.test(b) &&
    timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}
function emailValue(value: unknown) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}
function passwordValue(value: unknown): value is string {
  return typeof value === "string" && value.length >= 12 && value.length <= 1024;
}
const limits = new Map<string, { count: number; until: number }>();
function limited(req: Request, res: Response, action: string, max: number) {
  const key = action + ":" + (req.ip || req.socket.remoteAddress || "unknown");
  const now = Date.now(), old = limits.get(key);
  const entry = old && old.until > now ? old : { count: 0, until: now + 15 * 60_000 };
  if (entry.count >= max) { res.status(429).json({ error: "Too many attempts. Try again later." }); return true; }
  entry.count++; limits.set(key, entry);
  return false;
}
setInterval(() => {
  for (const [key, entry] of limits) if (entry.until <= Date.now()) limits.delete(key);
}, 15 * 60_000).unref();

async function issueSession(user: { id: string }, tx: Prisma.TransactionClient) {
  const jti = randomBytes(32).toString("hex");
  const token = jwt.sign({}, secret(), { algorithm: "HS256", subject: user.id, jwtid: jti, issuer, audience, expiresIn: lifetime });
  await tx.session.create({ data: { tokenHash: hash(jti), userId: user.id, expiresAt: new Date(Date.now() + lifetime * 1000) } });
  return token;
}
export const authenticate: RequestHandler = (req, res, next) => {
  void (async () => {
    const token = cookieToken(req);
    let claims: jwt.JwtPayload | null = null;
    try {
      const decoded = jwt.verify(token || "", secret(), { algorithms: ["HS256"], issuer, audience });
      if (typeof decoded !== "string") claims = decoded;
    } catch { /* Invalid or expired tokens are rejected. */ }
    if (!claims?.sub || !claims.jti || !claims.exp || !/^[a-f0-9]{64}$/.test(claims.jti)) {
      res.status(401).json({ error: "Please sign in." }); return;
    }
    const session = await db.session.findUnique({ where: { tokenHash: hash(claims.jti) }, include: { user: true } });
    if (!session || session.userId !== claims.sub || session.expiresAt <= new Date()) {
      res.status(401).json({ error: "Please sign in." }); return;
    }
    const singleCompany = session.user.companyId
      ? false
      : (await db.company.findMany({ select: { id: true }, take: 2 })).length <= 1;
    res.locals.user = {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      role: session.user.role,
      companyId: session.user.companyId,
      outletId: session.user.outletId,
      assignedStation: session.user.assignedStation,
      singleCompany,
    };
    res.locals.sessionHash = session.tokenHash;
    next();
  })().catch(next);
};
// A public status check keeps anonymous visitors off protected endpoints.
router.get("/auth/status", route(async (req, res) => {
  const token = cookieToken(req);
  let claims: jwt.JwtPayload | null = null;
  if (token) {
    try {
      const decoded = jwt.verify(token, secret(), { algorithms: ["HS256"], issuer, audience });
      if (typeof decoded !== "string") claims = decoded;
    } catch { /* An invalid cookie represents a signed-out visitor. */ }
  }
  if (!claims?.sub || !claims.jti || !claims.exp || !/^[a-f0-9]{64}$/.test(claims.jti)) {
    if (token) setCookie(res, "", 0);
    res.json({ user: null }); return;
  }
  const session = await db.session.findUnique({ where: { tokenHash: hash(claims.jti) }, include: { user: true } });
  if (!session || session.userId !== claims.sub || session.expiresAt <= new Date()) {
    setCookie(res, "", 0); res.json({ user: null }); return;
  }
  res.json({
    user: {
      name: session.user.name,
      email: session.user.email,
      role: session.user.role,
      companyId: session.user.companyId,
      outletId: session.user.outletId,
      assignedStation: session.user.assignedStation,
    },
  });
}));
export const logout: RequestHandler = route(async (_req, res) => {
  await db.session.deleteMany({ where: { tokenHash: res.locals.sessionHash } });
  setCookie(res, "", 0);
  res.json({ ok: true });
});

async function sendCode(email: string, purpose: string, data: { name?: string; passwordHash?: string }) {
  const mail = mailConfig();
  if (!mail) return { error: "Email delivery is temporarily unavailable. Contact workspace support.", status: 503 } as const;
  secret();
  const exists = purpose !== "reset" || !!await db.user.findUnique({ where: { email }, select: { id: true } });
  const code = exists ? randomInt(0, 1_000_000).toString().padStart(6, "0") : null;
  const result = await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${purpose + ":" + email}))::text`;
    const old = await tx.emailChallenge.findUnique({ where: { email_purpose: { email, purpose } } });
    if (old?.codeHash && old.expiresAt > new Date() && Date.now() - old.sentAt.getTime() < cooldown) return null;
    const windowActive = old && Date.now() - old.sendWindowAt.getTime() < 15 * 60_000;
    if (windowActive && old.sendCount >= 5) return null;
    const id = old?.id || randomBytes(24).toString("hex");
    const values = { ...data, name: data.name ?? null, passwordHash: data.passwordHash ?? null,
      codeHash: code ? codeHash(id, code) : null, resetHash: null, sentAt: new Date(),
      sendCount: windowActive ? old.sendCount + 1 : 1, sendWindowAt: windowActive ? old.sendWindowAt : new Date(),
      expiresAt: new Date(Date.now() + codeLifetime), attempts: 0 };
    await tx.emailChallenge.upsert({ where: { email_purpose: { email, purpose } },
      create: { id, email, purpose, ...values }, update: values });
    return id;
  }, txOptions);
  if (!result) return { error: "Too many requests. Wait before requesting another code.", status: 429 } as const;
  if (code) {
    const delivered = await sendEmail(mail, email,
      purpose === "register" ? "Verify your TableTurn email" : "Reset your TableTurn password",
      "Your TableTurn verification code is " + code + ". It expires in 10 minutes. If you did not request it, ignore this email.");
    if (!delivered) {
      await db.emailChallenge.updateMany({ where: { id: result, codeHash: codeHash(result, code) }, data: { codeHash: null } });
      return { error: "Email delivery is temporarily unavailable. Please try again later.", status: 503 } as const;
    }
  }
  return { id: result } as const;
}

router.post("/register", route(async (req, res) => {
  if (limited(req, res, "register", 20)) return;
  const email = emailValue(req.body?.email);
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const password = req.body?.password;
  if (!email || !name || name.length > 100 || !passwordValue(password)) {
    res.status(400).json({ error: "Enter a name, valid email and a password of 12–1024 characters." }); return;
  }
  if (await db.user.findUnique({ where: { email }, select: { id: true } })) {
    res.status(409).json({ error: "An account already exists. Please log in.", code: "ACCOUNT_EXISTS" }); return;
  }
  const existingChallenge = await db.emailChallenge.findUnique({
    where: { email_purpose: { email, purpose: "register" } },
    select: { id: true, sentAt: true, sendWindowAt: true, sendCount: true, expiresAt: true, codeHash: true },
  });
  const result = await sendCode(email, "register", { name, passwordHash: await hashPassword(password) });
  if ("error" in result && result.status) {
    if (result.status === 429 && existingChallenge) {
      const windowActive = Date.now() - existingChallenge.sendWindowAt.getTime() < 15 * 60_000;
      const inCooldown = Date.now() - existingChallenge.sentAt.getTime() < cooldown;
      const canResendLater = !windowActive || existingChallenge.sendCount < 5;
      if (existingChallenge.codeHash && existingChallenge.expiresAt > new Date() && (inCooldown || canResendLater)) {
        const retryAfter = inCooldown ? Math.ceil((cooldown - (Date.now() - existingChallenge.sentAt.getTime())) / 1000) : undefined;
        res.status(429).json({
          error: "This email has a pending verification. Enter the code sent to your email or resend a new code.",
          code: "VERIFICATION_PENDING",
          challengeId: existingChallenge.id,
          ...(retryAfter && retryAfter > 0 ? { retryAfter } : {}),
        });
        return;
      }
    }
    res.status(result.status).json({ error: result.error }); return;
  }
  res.status(202).json({ challengeId: result.id });
}));
router.post("/forgot-password", route(async (req, res) => {
  if (limited(req, res, "forgot", 20)) return;
  const email = emailValue(req.body?.email);
  if (!email) { res.status(400).json({ error: "Enter a valid email address." }); return; }
  const result = await sendCode(email, "reset", {});
  if ("error" in result && result.status) { res.status(result.status).json({ error: result.error }); return; }
  res.status(202).json({ challengeId: result.id });
}));
router.post("/resend-otp", route(async (req, res) => {
  if (limited(req, res, "resend", 20)) return;
  const old = typeof req.body?.challengeId === "string" ? await db.emailChallenge.findUnique({ where: { id: req.body.challengeId } }) : null;
  if (!old || !["register", "reset"].includes(old.purpose) || old.resetHash) {
    res.status(400).json({ error: "Start the verification process again." }); return;
  }
  const result = await sendCode(old.email, old.purpose, { name: old.name ?? undefined, passwordHash: old.passwordHash ?? undefined });
  if ("error" in result && result.status) { res.status(result.status).json({ error: result.error }); return; }
  res.json({ challengeId: result.id });
}));
router.post("/verify-otp", route(async (req, res) => {
  if (limited(req, res, "verify", 60)) return;
  const id = req.body?.challengeId, code = req.body?.code;
  if (typeof id !== "string" || typeof code !== "string" || !/^\d{6}$/.test(code)) {
    res.status(400).json({ error: "Enter the six-digit verification code." }); return;
  }
  const result = await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT "id" FROM "EmailChallenge" WHERE "id" = ${id} FOR UPDATE`;
    const item = await tx.emailChallenge.findUnique({ where: { id } });
    if (!item || !item.codeHash || item.expiresAt <= new Date() || item.attempts >= 5) return { error: true } as const;
    if (!sameHash(item.codeHash, codeHash(id, code))) {
      await tx.emailChallenge.update({ where: { id }, data: { attempts: { increment: 1 } } });
      return { error: true } as const;
    }
    if (item.purpose === "register" && item.name && item.passwordHash) {
      if (await tx.user.findUnique({ where: { email: item.email } })) return { error: true } as const;
      const user = await tx.user.create({ data: { email: item.email, name: item.name, passwordHash: item.passwordHash, role: UserRole.OPERATOR } });
      const token = await issueSession(user, tx);
      await tx.emailChallenge.delete({ where: { id } });
      return {
        user: {
          name: user.name,
          email: user.email,
          role: user.role,
          companyId: user.companyId,
          outletId: user.outletId,
          assignedStation: user.assignedStation,
        },
        token,
      } as const;
    }
    if (item.purpose === "reset") {
      const resetToken = randomBytes(32).toString("hex");
      await tx.emailChallenge.update({ where: { id }, data: {
        codeHash: null, resetHash: hash(resetToken), expiresAt: new Date(Date.now() + codeLifetime),
      } });
      return { resetToken } as const;
    }
    return { error: true } as const;
  }, txOptions);
  if ("error" in result) { res.status(400).json({ error: "Code is invalid, expired or no longer usable." }); return; }
  if ("token" in result && result.token) { setCookie(res, result.token, lifetime); res.json({ user: result.user }); return; }
  res.json({ resetToken: result.resetToken });
}));
router.post("/reset-password", route(async (req, res) => {
  if (limited(req, res, "reset", 30)) return;
  const token = req.body?.resetToken, password = req.body?.password;
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token) || !passwordValue(password) || password !== req.body?.confirmPassword) {
    res.status(400).json({ error: "Enter a valid reset request and a password of 12–1024 characters." }); return;
  }
  const passwordHash = await hashPassword(password);
  const ok = await db.$transaction(async tx => {
    const resetHash = hash(token);
    await tx.$queryRaw`SELECT "id" FROM "EmailChallenge" WHERE "resetHash" = ${resetHash} FOR UPDATE`;
    const item = await tx.emailChallenge.findUnique({ where: { resetHash } });
    if (!item || item.purpose !== "reset" || item.expiresAt <= new Date()) return false;
    const user = await tx.user.findUnique({ where: { email: item.email } });
    if (!user) return false;
    await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
    await tx.session.deleteMany({ where: { userId: user.id } });
    await tx.emailChallenge.delete({ where: { id: item.id } });
    return true;
  }, txOptions);
  if (!ok) { res.status(400).json({ error: "Reset request has expired or is invalid." }); return; }
  res.json({ ok: true });
}));
router.post(["/login", "/auth/login"], route(async (req, res) => {
  if (limited(req, res, "login", 30)) return;
  const email = emailValue(req.body?.email), password = req.body?.password;
  if (!email || typeof password !== "string" || password.length > 1024) {
    res.status(401).json({ error: "Invalid email or password." }); return;
  }
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !await verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: "Invalid email or password." }); return;
  }
  const token = await db.$transaction(async tx => {
    // Serialize login with password resets so an old password cannot create a session after revocation.
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${user.id} FOR UPDATE`;
    const current = await tx.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
    if (!current || current.passwordHash !== user.passwordHash) return null;
    return issueSession(user, tx);
  }, txOptions);
  if (!token) { res.status(401).json({ error: "Invalid email or password." }); return; }
  setCookie(res, token, lifetime);
  res.json({
    user: {
      name: user.name,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
      outletId: user.outletId,
      assignedStation: user.assignedStation,
    },
  });
}));
export const authRouter = router;
