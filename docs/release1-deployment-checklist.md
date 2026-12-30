# TableTurn Release 1.0 — Deployment & Go-Live Checklist

**Branch:** `release1/brd-completion` · PR #4 is the source of truth for the current head SHA and required checks.  
**Latest implementation CI evidence:** code commit `72389ee640adf6c5447e32e4b37f2d6aad11ed60` (`72389ee`) · GitHub Actions run **#325** (`pull_request`) **`success`**. Documentation-only commits followed; run #325 does not certify those later documentation commits. Re-check PR #4 head and required checks immediately before merge.  
**PR #4:** Open Draft (`release1/brd-completion` → `main`) — **do NOT merge or deploy until all gates below pass.**

---

## Gate 1 — Client Acceptance & Approvals (Required Before Production)
- [ ] Re-check current PR #4 head and green checks before any merge; current head and checks are recorded above.
- [ ] All `22` unresolved R24 menu rows and systemic `VEG/NV` / `LIVE` conflicts signed off (`docs/release1-client-acceptance-pack.md` §1 & §6).
- [ ] Official Bowlful Kitchens staff roster supplied (`docs/release1-client-acceptance-pack.md` §2). *Do not promote local dev accounts.*
- [ ] Written rules received for `src/reports.ts`: (a) cancelled-order counting and (b) **IST (`+05:30`) vs UTC** day boundaries.
- [ ] Recipient inbox proof captured for registration & forgot-password OTP (`From: TableTurn Team <...>`).
- [ ] All 5 Dinner-Rush UAT scenarios executed and signed off by client (`docs/dinner-rush-uat-guide.md`).
- [ ] Physical printer UAT passed for Bag Labels (`PackingPage` → `Print labels`) and Station Slips (`OrdersPage` → `Print slips`).
- [ ] Written client sign-off authorizing `ENABLE_ORDER_WORKFLOWS=true` in target environment.

---

## Gate 2 — Infrastructure & Backup Pre-Checks

**Live account snapshot checked 30 Dec 2026:** Render service `tableturn-staging` is configured for auto-deploy from `release1/brd-completion`, but latest listed live deploy remains `dep-dcp9b85g1s2s73bpqhsg` at commit `49404328fadd2f09a059c33071e2e6f1da612255`. No deploy of current PR head is listed. Do not deploy or migrate staging without explicit release/deployment authorization. Environment values are not exposed by the safe listing; keep order workflows gated.
- [ ] **Render PostgreSQL (`tableturn-db`, `dpg-dclajl40916s73de4fcg-a`):**
  - Free-tier database **expires `2027-01-21T16:48:20Z`**.
  - Take a fresh UTF-8 `pg_dump` backup and upgrade to a persistent plan **before `2027-01-21`** (target: on or before `2027-01-14`).
  - Verify backup restoration against a **disposable** PostgreSQL database (never production or `/tableturn`).
- [ ] **Render Web Service (`tableturn-staging`, `srv-dci0ue49v7es73a78i8g`):**
  - Render service snapshot: branch `release1/brd-completion`, auto-deploy enabled, Free plan; last verified live deploy is commit `4940432` (`dep-dcp9b85g1s2s73bpqhsg`).
  - The `ENABLE_ORDER_WORKFLOWS` variable key exists, but the safe environment listing exposes names only, not values. Verify `/api/v1/health` reports `orderWorkflowsEnabled: false`; keep workflows disabled until written client authorization. Do not assume the variable is unset.
  - Note: Free tier spins down with `SIGTERM` after ~15 min idle — upgrade to an always-on plan before live operations.
- [ ] **Render Redis (`tableturn-redis`, `red-dcoepmdckfvc738g73vg`):**
  - Free tier has `persistenceMode: off`. Optional: upgrade to persistent plan for disk-backed BullMQ queues (`reconcileMissedD32Reminders()` already provides PostgreSQL recovery on restart).
- [ ] **Environment variables verified (names only — never commit values):**
  - `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET` (≥ 32 bytes), `MAIL_PROVIDER=gmail-api`, `SMTP_USER`, `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `APP_ORIGIN` / `ALLOWED_ORIGINS`, `ENABLE_ORDER_WORKFLOWS`.

---

## Gate 3 — Release Deployment Steps (After Written Approval)
1. Approve and merge PR `#4` (`release1/brd-completion` → `main`) — never force-push or bypass branch protection.
2. Trigger deploy on target Render service (Docker runtime runs `npm run db:deploy && npm run db:seed:compiled && npm start` as non-root `USER node`).
3. Confirm deploy logs report:
   - `9 migrations found in prisma/migrations` (no unexpected failures)
   - `TableTurn API listening on port 10000`
   - `Redis/BullMQ queue initialized.`

---

## Gate 4 — Post-Deploy Smoke Checks
- [ ] `GET /api/v1/health` returns **`HTTP 200 OK`** with `status: "ok"`, expected `orderWorkflowsEnabled`, and `queue.connected: true`.
- [ ] If `ENABLE_ORDER_WORKFLOWS` is unset/false: `GET /api/v1/orders` returns **`404`**.
- [ ] If `ENABLE_ORDER_WORKFLOWS=true`: unauthenticated `GET /api/v1/orders` returns **`401 Unauthorized`**.
- [ ] Public guest menu (`GET /api/v1/public/outlets/:id/menu`) returns **`200`** with `Bowlful → WrapStreet → Desi Dabba` order and zero held SKUs (`BO110`, `DE133`, `DE140`).
- [ ] Login / registration OTP / forgot-password OTP routes respond cleanly with zero 5xx errors in Render logs.

---

## Rollback Plan
1. In Render Dashboard, roll back web service to the previous known-good deploy (`dep-dcp9b85g1s2s73bpqhsg` / commit `4940432` or prior approved tag).
2. If disabling order workflows urgently, unset `ENABLE_ORDER_WORKFLOWS` and redeploy — `/orders` and `/kitchen/tickets` immediately return `404` without dropping any tables or data.
3. Database migrations are additive; **never** run `DROP`/`TRUNCATE`/`prisma migrate reset` in production. Restore from verified UTF-8 `pg_dump` only into a fresh recovery database if data recovery is required.

---

## Go-Live Sign-Off
- **Release Approver (Client):** `___________________________` · Date: `______________`
- **Engineering Approver:** `________________________________` · Date: `______________`
- **Deployed Commit SHA / Deploy ID:** `______________________________________________`
