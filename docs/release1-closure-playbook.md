# TableTurn Release 1.0 — Project Closure Playbook

**Baseline verified commit:** `e83ea4e08fcfc51bdd276cdf1856d0fff833baa2` (CI **#346** & **#347** `success`)  
**Scope guardrail:** Does **not** include Bowlful Fit (`D-40`–`D-42`), Combo Offers (`CR-001`), or numeric daily limits.  
**Privacy guardrail:** Never store passwords, tokens, OTP values, or unverified personal emails in Git.

---

## 1. Safe Import Procedure — Corrected R24 Menu Workbook (`22` Held Rows)
**Current safeguard:** [src/importProcessor.ts](../src/importProcessor.ts) assigns `approved: status === "VALID"` (lines 79, 121) and skips every row where `row.status !== "VALID" || !row.approved` (line 208). Held `WARNING`/`ERROR` rows cannot enter `Dish`.

1. Receive client-approved corrected workbook covering duplicate SKUs (`BO102`, `BO103`, `BO114`, `WR125`), blank `PRICE_APPS`, blank `PACKAGING`, ambiguous `PREP_TIME` (`0:12`, `10-12`), `VEG/NV` conflicts (`BO110`, `DE133`, etc.), `LIVE` flags (`DE140`), and `Kadai masala` (`WR124`, `BO113`).
2. Save the approved source file under `docs/source/` (do **not** commit client source workbooks to Git) and record its SHA-256.
3. Stage via **`POST /api/v1/imports/menu`** (max `1000` rows/sheet; returns `202` queued BullMQ job when Redis is connected, or `201` sync fallback).
4. Poll **`GET /api/v1/imports/:id`** until `status === "STAGED"`. Verify `errorRows === 0` and every `WARNING` is explicitly reviewed.
5. Commit via **`POST /api/v1/imports/:id/commit`** (`202` queued or `200` sync). Wait for `COMMITTED`.
6. Re-commit the same batch once to verify idempotency (`imported: 0`). Save JSON report summary to `docs/evidence/menu-import/`.

---

## 2. Official 16-Person Staff Onboarding & Role Assignment
**Guardrail:** `prisma/seed.ts` creates only the env-configured bootstrap `ADMIN` when none exists. Do **not** convert local dev/QA accounts into client staff.

1. Receive the official roster CSV/JSON (columns: `name,email,company,outlet,role,station` — **no passwords**).
2. Validate read-only before onboarding:
   ```powershell
   node scripts/validate-staff-roster.mjs path\to\official-roster.json
   ```
3. Confirm exit code `0` (`0` duplicate emails, valid BRD roles, valid outlets `HSR`/`Whitefield`, `station` present for `STATION` role, no `password` column).
4. Have each staff member register via email OTP (or provision via approved admin flow), then assign `role`, `companyId`, `outletId`, and `assignedStation` via `PATCH /api/v1/users/:id/role`.
5. Verify an unassigned user (`companyId = null`) fails closed in multi-company mode (`assertCompanyScope` in `src/permissions.ts`).
6. Archive sign-off (redacting personal contact details) in `docs/evidence/staff-roster/`.

---

## 3. Reporting Configuration & Verification (Awaiting Written Rules)
**Pending client confirmation:**
- Timezone / business-date boundary: `UTC` (current default) vs `IST` (`Asia/Kolkata`, `+05:30`).
- Cancelled orders: include in `totalOrders`/`lateOrders` (current default) vs exclude.

Once confirmed in writing:
1. Query `GET /api/v1/reports/day?date=YYYY-MM-DD&tz=<UTC|Asia/Kolkata>` (group) and with `&outletId=<ID>` (per outlet).
2. Verify an order placed at `23:45 IST` (`18:15 UTC`) lands in the confirmed business date.
3. Verify `POST /api/v1/reports/day/close` succeeds once (`201`), duplicate/concurrent close returns `409`, and `POST /api/v1/reports/closed-days/:id/adjustments` appends an audit row without mutating the original snapshot.
4. Save redacted verification output in `docs/evidence/reports/`.

---

## 4. Five Human Dinner-Rush UAT Scripts & Evidence Template
Follow step-by-step actions in [docs/dinner-rush-uat-guide.md](dinner-rush-uat-guide.md) on the approved staging URL and record evidence in `docs/evidence/uat/`:

| # | Scenario | Tester | Timestamp (IST) | Result | Screenshot / File |
|---:|---|---|---|---|---|
| 1 | Direct, Phone, Zomato/Swiggy order entry, server totals & duplicate app order `409` | `____` | `____` | `[ ] PASS [ ] FAIL` | `uat-s1.png` |
| 2 | Multi-station tickets (`< 2s` live update), disconnect/reconnect recovery, brand/order packing checks | `____` | `____` | `[ ] PASS [ ] FAIL` | `uat-s2.png` |
| 3 | Valid 4-digit handover code (incl. app code), masked `••xx`, 3-strike lock (`423`) + Shift Lead alert | `____` | `____` | `[ ] PASS [ ] FAIL` | `uat-s3.png` |
| 4 | Outlet-specific shared-base sold-out propagation (`HSR` blocked, `Whitefield` open) & switch-off list | `____` | `____` | `[ ] PASS [ ] FAIL` | `uat-s4.png` |
| 5 | Amber (`≤ 5m`) / Red (overdue) badges & `D-32` 15m/30m reminders (no auto-cancel/release) | `____` | `____` | `[ ] PASS [ ] FAIL` | `uat-s5.png` |

---

## 5. Physical Printer Test Procedure & Expected Output
Save photos (mask any sensitive customer details) in `docs/evidence/printer/`.

1. **Bag Label (`Packing → Print labels`):**
   - [ ] Correct brand name (`Bowlful`, `WrapStreet`, `Desi Dabba`).
   - [ ] Exact order number and item quantities + `VEG` / `NON-VEG` indicators.
   - [ ] Only **last two digits** of handover code printed (`••xx`).
   - [ ] Packed timestamp and `packedBy` operator name legible.
   - [ ] Zero clipped text, overlap, or blank extra pages.
2. **Station Slip (`Orders → Print slips`):**
   - [ ] Correct station name, base name, brand pill, dish name, quantity, and promised time.
   - [ ] Buttons and nav hidden under `@media print`.

---

## 6. Separate OTP Recipient-Inbox Verification Procedures
Save redacted screenshots (never show live OTP codes or tokens) in `docs/evidence/otp/`.

### A. Registration OTP
1. Submit a real inbox on `/register` with name + strong password.
2. Confirm email arrives promptly with sender display name **`TableTurn Team`**.
3. Verify the 6-digit code completes registration (creates user + session).
4. Re-submit the same OTP → must be rejected (single-use replay prevention).
5. Request >5 sends in 15 min → must return rate-limit `429`.

### B. Forgot-Password OTP
1. Submit the registered email on `/forgot-password`.
2. Confirm email arrives with sender display name **`TableTurn Team`**.
3. Verify OTP → reset password with issued reset token.
4. Confirm old password fails (`401`) and new password logs in (`200`).
5. Re-use the same OTP/reset token → must be rejected.

---

## 7. Staging Backup, Migration, Rollback & `tableturn-db` Expiry Plan
- **Current staging commit:** `49404328fadd2f09a059c33071e2e6f1da612255` (`HTTP 200`, `orderWorkflowsEnabled: true`, Redis `connected: true`).
- **Pending migration:** `prisma/migrations/20261229120000_closed_days_and_happy_hour/migration.sql` (purely additive: adds `ClosedDaySnapshot`, `ClosedDayAdjustment`, `HappyHourRule`, and 3 defaulted/nullable `Order` columns).
- **Render PostgreSQL expiry:** Free-tier `tableturn-db` (`dpg-dclajl40916s73de4fcg-a`) **expires `2027-01-21`**.

### Pre-Upgrade & Deployment Checklist (Requires Written Authorization)
1. **Backup first:** Take a fresh UTF-8 `pg_dump` backup and verify non-empty table counts + restore into a disposable DB before upgrading or deploying.
2. **Upgrade `tableturn-db`** from Free tier to a persistent Render PostgreSQL plan (before `2027-01-21`) and verify `DATABASE_URL` points to the upgraded instance.
3. **Deploy** approved `release1/brd-completion` commit (runs `prisma migrate deploy && npm run db:seed:compiled && npm start`).
4. **Smoke tests:**
   - `GET /api/v1/health` → `200`, `status: "ok"`, `queue.connected: true`.
   - Confirm login, `/outlets`, `/kitchen/tickets`, `/reports/day`, and `/imports/:id` respond cleanly (`200`/`401` when unauthenticated).
   - Confirm `ENABLE_HAPPY_HOUR` remains unset/false until client approves Happy Hour values.
5. **Rollback:** In Render Dashboard, roll back the web service to previous healthy deploy (`dep-dcp9b85g1s2s73bpqhsg` / `4940432`). Additive tables/columns remain safe and non-breaking for `4940432`.

---

## 8. PR #4 Final Review & Release Checklist
- [ ] Latest commit CI (`push` + `pull_request`) green across all `22` steps.
- [ ] All `4` sections above (`R24`, staff roster, reporting rules, daily-limit decision) confirmed in writing.
- [ ] Human Dinner-Rush UAT (`5/5`), printer test, and both OTP inbox proofs archived in `docs/evidence/`.
- [ ] `tableturn-db` upgraded before `2027-01-21` and fresh backup verified.
- [ ] Explicit client & owner approval received to mark PR #4 Ready for Review, merge to `main`, deploy, and tag `v1.0.0`.
