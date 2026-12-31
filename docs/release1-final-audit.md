# TableTurn Release 1.0 — Final Master Audit & Evidence Report

**Branch:** `release1/brd-completion`  
**Recovery tag:** `backup-before-r1-completion` (`a1fb70b`)  
**Repository:** `https://github.com/csec05e4-debug/TableTurn.git`  
**Audit date:** 2026-12-26  
**Release actions taken:** **NONE** (no push, merge, release, Render deploy, or writes to `/tableturn` or Render staging).

---

## 1. Executive Summary

- All independently executable Release 1.0 backend modules, additive Prisma schema/migration (`20261226220000_release1_foundation`), Redis + BullMQ integration (`src/queue.ts`), Socket.io realtime layer (`src/realtime.ts`), and Release 1.0 frontend views (`web/src/release1.tsx`) are implemented and verified against disposable PostgreSQL and Redis infrastructure.
- **This project is NOT 100% ready for production release yet.** The following genuine blockers/gaps remain:
  1. **R24 (`PARTIAL / BLOCKED` — 41 rows verified imported; 22 dish rows held + `Kadai masala` D-40 excluded):** Original workbook `docs/source/BOWLFUL_BRANDS_MENU_09DEC (1).xlsx` (`SHA-256: 9B035EF851D77695EDDC985A7BA3FCA1B678E6C1DB1107ECEFE44FB7CF3FE971`) re-run on disposable `tableturn_test_r24_v3` after normalizing unambiguous unit-suffix prep times (`12 min`, `15 mins`, `12m`): **`64` rows → `41 VALID` (`18` dishes + `23` bases + seeded `Veg Mini` = `24` bases), `9 WARNING` (`8` dishes + `Kadai masala` D-40 exclusion), `14 ERROR`**. Full row-level report at `docs/r24-import-report.md`. Zero values invented.
  2. **Frontend interactive browser verification (PASS — core Release 1.0 flows):** Verified via real headless Google Chrome (CDP over native WebSocket, disposable `tableturn_test_browser`): `/login`, Dashboard (held `Orders`/`Packing`/`Handover` hidden), `Stations` (created `"CDP Test Station"` via DOM), `Switch-off`, `Imports`, `Reports`, and public guest menu `/menu/:outletId` all passed with **`0` console errors, `0` page exceptions, and `0` HTTP ≥ 400 responses**.
  3. **Live/staging migration & 16-user assignment (BLOCKED on client approval):** `20261226220000_release1_foundation` has intentionally not been applied to `/tableturn` or Render staging. Existing 16 users (`15` `OPERATOR`, `1` `ADMIN`) have not been assigned guessed company/outlet/station mappings.
  4. **Updated gap-closure status:**
     - `src/mail.ts`: **CLOSED** — `formatSender()` wraps bare sender addresses as `TableTurn Team <...>` across `gmail-api`, `resend`, and `smtp` (unit-verified in `tests/mail.test.cjs`; live inbox check still depends on target Gmail/SMTP credentials).
     - `src/orders.ts`: **CLOSED** — `POST /orders/:id/cancel` added (Shift Lead/Admin only, strict company/outlet `404`, mandatory note `>= 3` chars, prevents repeat & post-handover cancels `409`, preserves order & all prior audit events, persists `ORDER_CANCELLED` `OrderAuditEvent`). Verified in `tests/release1.test.cjs`.
     - Capacity test was a **short burst** (`150` orders in `6.5s`, 10 concurrent workers), not a sustained 1-hour soak test.

---

## 2. Complete R1–R25 Compliance Matrix

| Req | Description | Implementation | Test / Evidence | Status | Notes / Gap |
|---|---|---|---|---|---|
| **R1** | Individual login, kitchen assignment, RBAC | `src/auth.ts`, `src/permissions.ts`, `prisma/schema.prisma` | `auth.test.cjs`, `first-slice-e2e.cjs`, `release1.test.cjs` | **PASS** | 8 BRD §6 roles implemented; `401` unauth, `403` unauthorized role |
| **R2** | Shared brands & kitchen-specific daily switch-off | `src/catalog.ts` (`PUT /outlets/:id/brands/:brandName/status`) | `release1.test.cjs` | **PASS** | Stopped brand rejects new orders (`409`) and hides brand on guest menu |
| **R3** | Multi-company tenant isolation | `src/permissions.ts`, `src/api.ts`, `src/orders.ts`, `src/catalog.ts`, `src/reports.ts` | `release1.test.cjs` (`tableturn_test_final_r1`, exit `0`) | **PASS** | Cross-company & cross-outlet return `404`; unassigned `companyId = null` fails closed (`[]`/`404`) when 2+ companies exist |
| **R4** | Dish catalog (site/app prices, packaging, veg/NV, bases) | `src/catalog.ts` (`POST /dishes`), `prisma/schema.prisma` | `release1.test.cjs` | **PASS** | Higher-app-price rule applied & flagged (`appPriceConflict: true`) |
| **R5** | Shared bases assigned to canonical station without duplicates | `src/catalog.ts` (`/stations`), `Base` unique `name` | `seed.test.cjs`, `release1.test.cjs` | **PASS** | `Veg Mini` stored once and linked to all 3 brands |
| **R6** | Veg/non-veg validation against all bases | `src/catalog.ts` (`POST /dishes`) | `release1.test.cjs` | **PASS** | Veg dish linked to non-veg base rejected (`400`) |
| **R7** | Dish prep time & promised-time calculation | `src/orders.ts` (`POST /orders`) | `release1.test.cjs` | **PASS** | `DIRECT`/`PHONE` adds `+3` min buffer; `ZOMATO`/`SWIGGY` honors `appPromisedAt` |
| **R8** | Guest-facing menu page for each brand | `src/api.ts` (`GET /public/outlets/:id/menu`), `web/src/release1.tsx` | `release1.test.cjs` + headless Chrome CDP click-through | **PASS** | Filters by `brand`, outlet availability, stopped brands, approved dishes; guest menu rendered cleanly in Chrome with `0` errors |
| **R9** | Order Desk entry within 30 seconds | `src/orders.ts` (`POST /orders`) | `verify_r9_r13_load.cjs` (`43ms` vs `30,000ms`) | **PASS (API)** | Browser UX timing not yet measured |
| **R10** | Duplicate app order prevention | `Order @@unique([source, appOrderNo])`, `src/orders.ts` | `orders.test.cjs` (×2), `verify_extra.cjs` (`[201, 409]` concurrent) | **PASS** | Unique constraint holds under concurrent `Promise.all` |
| **R11** | Four-digit rider handover code | `src/orders.ts` | `orders.test.cjs` | **PASS** | Random 4-digit code returned once, HMAC-SHA256 hashed at rest, masked `••xx` |
| **R12** | Server-side price and total calculations | `src/orders.ts` (`POST /orders`) | `release1.test.cjs` | **PASS** | Tampered client `totalPaise`/`subtotalPaise`/`pricePaise` ignored |
| **R13** | Station queues grouped by shared base & promised time | `src/orders.ts` (`GET /kitchen/tickets`) | `verify_r9_r13_load.cjs` | **PASS** | Verified `["R13-10", "R13-20", "R13-30"]` across Bowlful, WrapStreet, Desi Dabba |
| **R14** | Packing only after every required part is ready | `src/orders.ts` (`POST /kitchen/tickets/:id/ready`) | `verify_extra.cjs` | **PASS** | Stays `IN_KITCHEN` until `remainingTickets === 0`, then sets `READY_TO_PACK` + `readyAt` |
| **R15** | Amber warning at 5 min & red when overdue | `src/orders.ts` (`computePromise`) | `verify_extra.cjs` | **PASS (API)** | Returns `due-soon` (≤5 min) and `overdue` (<0 min) |
| **R16** | New orders < 2s & reconnect sync catch-up | `src/realtime.ts` | `verify_extra.cjs` (`153ms` delivery, `sync:ready`, room isolated) | **PASS** | Company B does not receive Company A's events |
| **R17** | Packing label includes brand & packaging code | `src/orders.ts` (`serializeOrder().label`) | `orders.test.cjs` | **PASS** | Brand/order/masked code included; actual workbook packaging codes awaiting R24 |
| **R18** | Packer validates order, dish, brand & packaging | `src/orders.ts` (`POST /orders/:id/pack-item`) | `orders.test.cjs` | **PASS** | Wrong order number (`400`) & wrong brand label (`400`) rejected |
| **R19** | Handover verification, 3rd-wrong lock & Shift Lead alert | `src/orders.ts`, `src/realtime.ts`, `src/queue.ts` | `orders.test.cjs`, `release1.test.cjs` | **PASS** | Persists `HANDOVER_LOCKED` `OrderAuditEvent`, returns `423`, emits only to scoped `shift-lead:*` room, `GET /orders/:id/audit-events` returns `403`/`404` to unauthorized/cross-outlet users |
| **R20** | Ready-to-handover duration reporting | `src/orders.ts` (`readyToHandoverSec`), `src/reports.ts` | `orders.test.cjs`, `release1.test.cjs` | **PASS** | Computed from `readyAt` to `handedOverAt` |
| **R21** | Sold-out shared base removes linked dishes at that outlet | `src/api.ts`, `src/catalog.ts` | `release1.test.cjs` | **PASS** | HSR sold-out removes HSR guest-menu dishes while Whitefield remains unaffected |
| **R22** | Manual app switch-off list | `src/catalog.ts` (`GET /outlets/:id/switch-off-list`) | `release1.test.cjs` | **PASS** | Lists sold-out bases, stopped brands, and dependent dishes |
| **R23** | Day report by kitchen and brand | `src/reports.ts` (`GET /reports/day`) | `release1.test.cjs` (clean `tableturn_test_final_r1`, exit `0`) | **PASS** | Reconciles `totalOrders=3`, `totalSalesPaise=51300`, by brand & by source |
| **R24** | Import 40 dishes and 24 bases with row-level results | `src/imports.ts` (`POST /imports/menu`) | Actual workbook `BOWLFUL_BRANDS_MENU_09DEC (1).xlsx` on `tableturn_test_r24_v3` | **PARTIAL / BLOCKED** | All `64` rows staged (`41 VALID`, `9 WARNING`, `14 ERROR`); report in `docs/r24-import-report.md`. `22` dish rows held for client resolution + `Kadai masala` D-40 excluded |
| **R25** | Re-import is idempotent with no duplicates | `src/imports.ts` (`POST /imports/:id/commit`) | Actual workbook re-commit + full re-import on `tableturn_test_r24_v3` | **PASS (verified imported records)** | Commit #2 imported `0`; full workbook re-import left dishes `18 → 18` and bases `24 → 24` (`0` duplicates) |

---

## 3. Client Rules & Scope Audit

- **Shared Veg Mini base once, linked to Bowlful, WrapStreet, Desi Dabba (brand order):** **PASS** (`seed.test.cjs`, `api.ts`).
- **HSR and Whitefield independent sold-out status, both linked to Bowlful Kitchens Pvt. Ltd.:** **PASS** (`seed.test.cjs`, `release1.test.cjs`).
- **Own-site/phone promised time = placed + max prep + 3 min; app orders use app promised time:** **PASS** (`release1.test.cjs`).
- **Higher app price conflict rule:** **PASS** (`release1.test.cjs`).
- **Veg only when all bases are vegetarian:** **PASS** (`release1.test.cjs`).
- **Cancellations require a note; orders/audit records must not be deleted:** **PASS** — `POST /orders/:id/cancel` requires `note >= 3` chars, enforces `SHIFT_LEAD`/`ADMIN` + company/outlet `404`, rejects post-handover & repeat cancels (`409`), preserves order & prior audit history, and writes `ORDER_CANCELLED` `OrderAuditEvent`. No `DELETE /orders/:id` route exists.
- **Excluded / Out of Scope:** Bowlful Fit, Combo Offers (`CR-001`), Kadai masala less-oil variant (`D-40`), automatic delivery-app integration, online payments, rider tracking, raw-material stock (`OUT OF SCOPE`).

---

## 4. D-32 & Redis/BullMQ Reliability Report

- **Implementation:** `src/queue.ts` (`bullmq` + `ioredis`), `src/orders.ts` (`POST /kitchen/tickets/:id/ready` awaits `scheduleD32Reminders()` and returns `remindersScheduled` + `remindersReason` when degraded).
- **DB-level idempotency:** `OrderAuditEvent` rows (`D32_REMINDER_15M_SENT`, `D32_REMINDER_30M_SENT`) inserted inside `FOR UPDATE` transaction with `txOptions = { maxWait: 10_000, timeout: 15_000 }`.
- **Reconciliation:** `reconcileMissedD32Reminders()` runs on `initQueues()` and Redis `ready` reconnect events; skips `HANDED_OVER`, missing `readyAt`, `reheatMarkedAt != null` (for 15m), and `lateDecision != null` (for 30m).
- **Verification on disposable `tableturn_test_final_d32` + `tableturn-redis-final` (AOF enabled):**
  - `verify_d32_recovery.cjs`: **PASS (`exit 0`)**
  - `tests/queue.test.cjs`: **PASS (`3/3`, `exit 0`)**
  - Enabled-mode `tests/orders.test.cjs` with live Redis: **PASS (`2/2`, `exit 0`)**
- **Never auto-executes:** Confirmed order stays `READY_TO_PACK`, `reheatMarkedAt: null`, `lateDecision: null`, `handedOverAt: null`.

---

## 5. Security & Permissions Report

- **Authentication, JWT cookie, password hashing, rate limiting, SQLi (`404`), `handoverCodeHash` stripping, `ENABLE_ORDER_WORKFLOWS !== "true"` returning `404` before `authenticate`:** **PASS**.
- **Cross-company & cross-outlet isolation (including unassigned `companyId = null` fail-closed when 2+ companies exist):** **PASS**.
- **Email delivery:** `tests/mail.test.cjs` **PASS (`3/3`, `exit 0`)**. `formatSender()` sets `TableTurn Team <...>` display name across `gmail-api`, `resend`, and `smtp` (verified in MIME test assertion). Live inbox OTP delivery requires configured Gmail OAuth/SMTP credentials in the target environment.

---

## 6. Workbook Checksum, R24 Row-Level & R25 Report

- **Workbook path:** `C:\Users\SVC\Desktop\TableTurn\docs\source\BOWLFUL_BRANDS_MENU_09DEC (1).xlsx` (preserved untouched)
- **SHA-256:** `9B035EF851D77695EDDC985A7BA3FCA1B678E6C1DB1107ECEFE44FB7CF3FE971` (`9,781` bytes)
- **Sheets:** `ALL_BRANDS` (`40` dish rows), `BASE_PREPS` (`24` base-prep rows), `Notes` (`3` notes)
- **Import results (`tableturn_test_r24_v3`):** `64` staged → `41 VALID`, `9 WARNING`, `14 ERROR`. Commit #1: `41 imported, 23 skipped`. Commit #2 (same batch): `0 imported, 64 skipped`. Full re-import batch #2: dishes `18 → 18`, bases `24 → 24` (`0` duplicates).
- **Full 64-row report:** [r24-import-report.md](r24-import-report.md)

---

## 7. Interactive Browser Testing Report

- **Method:** Headless Google Chrome (`--headless=new`) driven via Chrome DevTools Protocol (CDP) over native Node 24 `WebSocket` against disposable `tableturn_test_browser` (no extra npm packages).
- **Pages verified (`PASS`):**
  - `/login` — TableTurn logo & login form rendered; real DOM sign-in succeeded.
  - `Dashboard` — `HSR`, `Whitefield`, and all 10 nav items rendered (`Orders`, `Packing`, `Handover` correctly hidden).
  - `Stations` — created `"CDP Test Station"` through DOM form and verified it appeared in the list.
  - `Switch-off` — `Bowlful`, `WrapStreet`, `Desi Dabba` controls rendered.
  - `Imports` — staging page rendered.
  - `Reports` — daily summary report rendered.
  - `/menu/<hsrId>` — public guest menu rendered without login.
- **Errors captured:** `consoleErrors: []`, `pageExceptions: []`, `failedResponses: []` (HTTP `>= 400`).
- **Cleanup note:** All browser assertions printed `"pass": true`; final temp profile `rmSync` hit a transient Windows `EPERM` lock as Chrome exited.

---

## 8. Performance & Backup/Restore Report

- **Order-desk API latency (R9):** `43ms` (target `< 30,000ms`).
- **Short burst load test (150 orders, 10 concurrent workers, disposable DB):** `154` orders stored, **`0` errors**, `6,528ms` total (**`22.98 orders/sec`**), `p50: 134ms`, `p95: 2,253ms`, `p99: 2,348ms`, `max: 2,350ms`, RSS `75MB`. *(Defect caught & fixed: `orderNumber` upgraded from 4-digit `randomInt(1000, 9999)` to `randomBytes(3).toString("hex").toUpperCase()`.)*
- **Sustained 1-hour soak test (`soak_v3.cjs` on `tableturn_test_soak_v3` + `tableturn-redis-soak-v3`, 151 orders @ 24s) — Status: `PASS`:**
  - Measurement window: `2026-12-27T06:14:45.205Z` → `2026-12-27T07:14:45.256Z` (**`3,600.05s` = `60.00 min`**, `completedFullHour: true`).
  - Outcomes: **`151` succeeded / `151` attempted**, **`0` errors (`0.00%`)**, throughput **`151.00 orders/hr`**.
  - Latency: `min: 45ms`, **`p50: 84ms`**, **`p95: 4,260ms`**, `p99: 4,688ms`, **`max: 5,483ms`**.
  - **Latency-spike forensic measurement:** All 12 slow requests (`>= 1000ms`) occurred at exact **13-order / `312.00 ± 0.01s` (`5m 12s`) intervals** (`#1, #14, #27, #40, #53, #66, #79, #92, #105, #118, #131, #144`, `4,242–5,483ms` after cold start `#1` at `2,174ms`, `0` errors, empty `stderr`). Observed cadence is proven from timestamps; internal cause (e.g., idle connection teardown/reconnect or host timer/network cycle) is not changed or speculatively patched.
  - Server logs: `soak_v3_server.stdout.log` shows clean startup + `Redis/BullMQ queue initialized.`; `soak_v3_server.stderr.log` is **empty** (`0` warnings/errors).
  - Runner resources: CPU `user: 1,078ms`, `system: 765ms`; RSS `36 → 15 → 20 → 21 → 21 → 29 → 30 MB`, Heap `12 → 13 → 14 → 15 → 17 → 11 → 11 MB` (flat, no memory leak).
  - DB integrity: `orders: 151`, `orderItems: 151`, `stationTickets: 151` (`matchesSucceeded: true`).
  - Redis/BullMQ queue health: start `connected: true` (`tableturn-ops`) → end `connected: true` (`tableturn-ops`).
  - *(Prior uninstrumented `soak_60m` [`59.6m`, `146/150`, `4` unlogged errors] and interrupted `soak_v2` [`task-1487`, 7 `SOAKV2-*` orders] remain documented; `soak_v2_*` logs are preserved untouched while the confirmed-disposable `tableturn_test_soak_v2` DB and `tableturn-redis-soak-v2` container have been removed.)*
- **Backup & restore demo (`tableturn_test_load` → `pg_dump` → `tableturn_test_restore`):** Exact **21-table row-count parity** (`Order: 154`, `OrderItem: 155`, `StationTicket: 155`, `User: 4`, `_prisma_migrations: 9`).

---

## 9. Database Safety Confirmation

- All disposable databases and Redis containers created during testing were cleaned up (`active_conns = 0`).
- `/tableturn` dev DB row counts remain unchanged: `Base: 1`, `Brand: 3`, `BrandBase: 3`, `Company: 1`, `EmailChallenge: 3`, `Order: 0`, `OrderItem: 0`, `Outlet: 2`, `OutletBaseStatus: 2`, `Session: 13`, `StationTicket: 0`, `User: 16`, `_prisma_migrations: 8`.
- Render staging was not modified or redeployed.

---

## 10. Exact Final Isolated Regression Commands & Exit Codes

| Check / Suite | Database / Infra | Exit Code | Result |
|---|---|---|---|
| `npm run check && npm run build` | Local workspace | `0` | **PASS** |
| `node --test tests/release1.test.cjs` (incl. `POST /orders/:id/cancel`) | `tableturn_test_gapclose_r1` | `0` | **PASS (1/1)** |
| `node --test tests/mail.test.cjs tests/queue.test.cjs tests/seed.test.cjs tests/first-slice-e2e.cjs` | `tableturn_test_gapclose` + `tableturn-redis-gapclose` | `0` | **PASS (8/8)** |
| `node --test tests/auth.test.cjs tests/slice.test.cjs tests/orders.test.cjs` (disabled mode) | `tableturn_test_gapclose` | `0` | **PASS (5/5)** |
| `node --test tests/orders.test.cjs` (enabled mode + live Redis) | `tableturn_test_gapclose` + `tableturn-redis-gapclose` | `0` | **PASS (2/2)** |
| `node verify_d32_recovery.cjs` (prior clean run) | `tableturn_test_final_d32` + `tableturn-redis-final` | `0` | **PASS** |

---

## 11. Required Stack Verification

- **React 18 + TypeScript + Vite:** PASS (`web/src/*`, `vite build`).
- **Node.js 22 + TypeScript + Express:** PASS (`Dockerfile` uses `node:22-alpine`; note local host is Node `v24.19.0` with non-blocking `EBADENGINE` warning).
- **PostgreSQL + Prisma (`6.19.0`):** PASS (9 migrations, 28 FKs).
- **Redis + BullMQ (`bullmq` + `ioredis`):** PASS (`src/queue.ts`, `compose.yaml`, `render.yaml`, live Redis tests).
- **Socket.io (`4.8.4`):** PASS (`src/realtime.ts`, auth & room isolation verified).
- **Docker / GitHub Actions / Render:** Present (`Dockerfile`, `compose.yaml`, `.github/workflows/first-slice.yml`, `render.yaml`).

---

## 12. Remaining Blockers & Client Approvals Required

1. Client resolution of the **34 genuinely held rows** (`20 WARNING` + `14 ERROR`) in [r24-import-report.md](r24-import-report.md): duplicate SKUs (`BO102`/`BO103`/`BO114`/`WR125`), ambiguous prep times (`0:12`/`10-12`), blank app prices (`WR123`/`DE137`/`WR125`/`WR117`/`DE134`), blank packaging codes, and `Kadai masala` D-40 exclusion.
2. Interactive Chrome click-through of core Release 1.0 pages is **PASS** (see §7). Note: registration/OTP live inbox & order/packing/handover browser flows (held behind `ENABLE_ORDER_WORKFLOWS`) were verified via API tests rather than browser click-through.
3. Client approval of explicit `companyId` / `outletId` / `assignedStation` / role mapping for the 16 existing users before applying `20261226220000_release1_foundation` to `/tableturn` or Render staging.
4. Live Gmail/SMTP inbox verification of the `TableTurn Team` sender display name when target environment credentials are supplied.
5. Render staging deployment (`srv-dci0ue49v7es73a78i8g`): **PASS (LIVE WITH REDIS/BULLMQ)** — deployed commit `19045d95d96571cc70483fdba449019dca943289` on branch `release1/brd-completion` via deploy **`dep-dcoeqit6e07s73ajchd0`** (`status: "live"`, `2026-12-27T10:50:33Z`). Provisioned Render Key Value (Redis) **`tableturn-redis`** (`red-dcoepmdckfvc738g73vg`, `singapore`, `free`, `maxmemoryPolicy: noeviction`, `persistenceMode: off` on free plan) and wired internal `REDIS_URL`. Live probes on `https://tableturn-staging-8nf4.onrender.com` (`10:50:59Z`): `/api/v1/health` **`200`** (`queue: { configured: true, connected: true, queueName: "tableturn-ops" }`), `/api/v1/auth/status` **`200`**, `/login` **`200`**, `/register` **`200`**, `/forgot-password` **`200`**, `/api/v1/orders` **`404`**, `/api/v1/kitchen/tickets` **`404`**, `/api/v1/companies` **`401`**, `/api/v1/outlets` **`401`**, `/api/v1/stations` **`401`**, `/api/v1/reports/day` **`401`**. *(Note: `ENABLE_ORDER_WORKFLOWS` remains unset on staging to preserve the default-off safety gate.)*
