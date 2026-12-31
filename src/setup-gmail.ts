import { createServer } from "node:http";
import { randomBytes, createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";

async function main() {
  const clientId = process.env.GMAIL_CLIENT_ID?.trim();
  const clientSecret = process.env.GMAIL_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) throw new Error("Set GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET privately in .env first.");
  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  let redirect = "", used = false;
  const server = createServer(async (req, res) => {
    const url = new URL(req.url || "/", redirect);
    if (req.method !== "GET" || url.pathname !== "/oauth/callback" || url.searchParams.get("state") !== state || used) {
      res.writeHead(400).end("Invalid request."); return;
    }
    used = true;
    try {
      const code = url.searchParams.get("code");
      if (!code) throw new Error("Authorization was declined.");
      const response = await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: new URLSearchParams({
        client_id: clientId, client_secret: clientSecret, code, code_verifier: verifier,
        redirect_uri: redirect, grant_type: "authorization_code",
      }), signal: AbortSignal.timeout(15000) });
      const data = await response.json() as { refresh_token?: string };
      if (!response.ok || !data.refresh_token || !/^[A-Za-z0-9_./-]+$/.test(data.refresh_token)) throw new Error("Token exchange failed.");
      const contents = await readFile(".env", "utf8");
      const line = "GMAIL_REFRESH_TOKEN=" + data.refresh_token;
      const updated = /^GMAIL_REFRESH_TOKEN=.*$/m.test(contents)
        ? contents.replace(/^GMAIL_REFRESH_TOKEN=.*$/m, line) : contents.trimEnd() + "\n" + line + "\n";
      await writeFile(".env", updated, { mode: 0o600 });
      res.writeHead(200, { "Content-Type": "text/plain", "Cache-Control": "no-store" }).end("Gmail authorization saved. You can close this tab.");
      console.log("Gmail authorization saved privately in .env.");
    } catch {
      res.writeHead(400, { "Cache-Control": "no-store" }).end("Authorization failed. Return to the terminal.");
      console.error("Gmail authorization failed. Check the OAuth configuration and retry.");
      process.exitCode = 1;
    } finally { clearTimeout(timer); server.close(); }
  });
  const timer = setTimeout(() => { console.error("Authorization timed out."); process.exitCode = 1; server.close(); }, 300000);
  server.listen(0, "127.0.0.1", () => {
    redirect = `http://127.0.0.1:${(server.address() as AddressInfo).port}/oauth/callback`;
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.search = new URLSearchParams({ client_id: clientId, redirect_uri: redirect, response_type: "code",
      scope: "https://www.googleapis.com/auth/gmail.send", access_type: "offline", prompt: "consent",
      state, code_challenge: challenge, code_challenge_method: "S256" }).toString();
    console.log("Open this link and authorize the sender Gmail account:\n" + url.toString());
  });
}
void main().catch(error => { console.error(error instanceof Error ? error.message : "Setup failed."); process.exitCode = 1; });
