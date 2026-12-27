import nodemailer from "nodemailer";

export type MailConfig =
  | { provider: "resend"; key: string; from: string }
  | { provider: "gmail-api"; from: string; clientId: string; clientSecret: string; refreshToken: string }
  | { provider: "smtp"; from: string; transport: ReturnType<typeof nodemailer.createTransport> };

export function mailConfig(): MailConfig | null {
  const provider = process.env.MAIL_PROVIDER?.trim().toLowerCase();
  if (provider && !["gmail", "gmail-api", "smtp", "resend"].includes(provider)) return null;
  if (provider === "gmail-api") {
    const from = process.env.SMTP_USER?.trim(), clientId = process.env.GMAIL_CLIENT_ID?.trim();
    const clientSecret = process.env.GMAIL_CLIENT_SECRET?.trim(), refreshToken = process.env.GMAIL_REFRESH_TOKEN?.trim();
    if (!from || !/^[^\s@]+@gmail\.com$/i.test(from) || !clientId || !clientSecret || !refreshToken) return null;
    return { provider: "gmail-api", from, clientId, clientSecret, refreshToken };
  }
  if (provider === "gmail") {
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASSWORD?.replace(/\s/g, "");
    if (!user || !/^[^\s@]+@gmail\.com$/i.test(user) || !pass || !/^[a-z0-9]{16}$/i.test(pass)) return null;
    return { provider: "smtp", from: user, transport: nodemailer.createTransport({
      host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass },
      connectionTimeout: 10000, socketTimeout: 15000,
    }) };
  }
  const key = process.env.RESEND_API_KEY?.trim(), resendFrom = process.env.RESEND_FROM?.trim();
  if (provider === "resend") return key && resendFrom ? { provider: "resend", key, from: resendFrom } : null;
  const host = process.env.SMTP_HOST?.trim(), port = Number(process.env.SMTP_PORT);
  const from = process.env.SMTP_FROM?.trim(), user = process.env.SMTP_USER, pass = process.env.SMTP_PASSWORD;
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535 || !from || (!!user !== !!pass)) {
    return !provider && key && resendFrom ? { provider: "resend", key, from: resendFrom } : null;
  }
  const secure = port === 465;
  return { provider: "smtp", from, transport: nodemailer.createTransport({
    host, port, secure, requireTLS: !secure && !(process.env.NODE_ENV !== "production" && process.env.SMTP_ALLOW_INSECURE === "true"),
    ...(user && pass ? { auth: { user, pass } } : {}),
    connectionTimeout: 10000, socketTimeout: 15000,
  }) };
}

export function mailConfigurationStatus() {
  if (process.env.MAIL_PROVIDER?.trim().toLowerCase() === "gmail-api") return "Set SMTP_USER, GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET and GMAIL_REFRESH_TOKEN.";
  if (process.env.MAIL_PROVIDER?.trim().toLowerCase() === "gmail") return "Set SMTP_USER to your Gmail address and SMTP_PASSWORD to its 16-character Google App Password.";
  if (process.env.RESEND_API_KEY && !process.env.RESEND_FROM) return "Resend sender is missing.";
  return "Set MAIL_PROVIDER=gmail, SMTP_USER and SMTP_PASSWORD, or configure a valid SMTP or Resend sender.";
}

let cachedToken: { credential: string; token: string; until: number } | undefined;
async function gmailAccessToken(config: Extract<MailConfig, { provider: "gmail-api" }>) {
  const credential = config.clientId + ":" + config.refreshToken;
  if (cachedToken?.credential === credential && cachedToken.until > Date.now()) return cachedToken.token;
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret,
      refresh_token: config.refreshToken, grant_type: "refresh_token" }), signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("Gmail token refresh rejected");
  const data = await response.json() as { access_token?: string; expires_in?: number };
  if (!data.access_token || !data.expires_in) throw new Error("Invalid Gmail token response");
  cachedToken = { credential, token: data.access_token, until: Date.now() + Math.max(0, data.expires_in - 60) * 1000 };
  return data.access_token;
}

export function formatSender(from: string): string {
  const trimmed = from.trim();
  if (trimmed.includes("<") && trimmed.includes(">")) return trimmed;
  return `TableTurn Team <${trimmed}>`;
}

export async function sendEmail(config: MailConfig, to: string, subject: string, text: string): Promise<boolean> {
  const sender = formatSender(config.from);
  try {
    if (config.provider === "gmail-api") {
      const token = await gmailAccessToken(config);
      const composer = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: "windows" });
      const message = await composer.sendMail({ from: sender, to, subject, text });
      if (!Buffer.isBuffer(message.message)) throw new Error("Gmail MIME composition failed");
      const raw = message.message.toString("base64url");
      const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
        method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ raw }), signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        console.error("Email provider rejected delivery", { provider: "gmail-api", status: response.status });
        return false;
      }
      const accepted = await response.json().catch(() => ({})) as { id?: string; threadId?: string };
      console.info("Email provider accepted message", {
        provider: "gmail-api",
        messageId: typeof accepted.id === "string" ? accepted.id : null,
        threadId: typeof accepted.threadId === "string" ? accepted.threadId : null,
      });
    } else if (config.provider === "resend") {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST", headers: { Authorization: "Bearer " + config.key, "Content-Type": "application/json" },
        body: JSON.stringify({ from: sender, to: [to], subject, text }),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        console.error("Email provider rejected delivery", { provider: "resend", status: response.status,
          category: response.status === 401 ? "invalid_credentials" : response.status === 403 ? "sender_or_domain_restricted" : response.status === 429 ? "rate_limited" : "provider_rejection" });
        return false;
      }
    } else {
      const result = await config.transport.sendMail({ from: sender, to, subject, text });
      if (!result.accepted?.length) return false;
    }
    return true;
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
    const safeCode = /^(EAUTH|ECONNECTION|ETIMEDOUT|ESOCKET|EENVELOPE|EMESSAGE|ETLS|ENOTFOUND|ECONNREFUSED)$/.test(code) ? code : "connection_or_delivery";
    console.error("Email delivery failed", { provider: config.provider, category: safeCode });
    return false;
  }
}
