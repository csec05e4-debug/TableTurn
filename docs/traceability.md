# Release 1.0 Traceability (`release1/brd-completion`)

Source: **Bowlful BRD v1.0, `LV/DEL/BRD/2026-144`** (14 December 2026), §§1–16 and Annexures A/B.  
Last reconciled: **2026-12-30**. Implementation commit `72389ee640adf6c5447e32e4b37f2d6aad11ed60` passed GitHub Actions run **#325**. The subsequent documentation-reconciliation head `7162da6f381ed6c663a9d60e34f5ea077747407e` passed GitHub Actions run **#335** (all 18 verification steps, including checks, build, migrations, repeatable seed, E2E, security integration, weekly workstream tests, UAT automation, and Docker build). Any commits after that SHA require their own CI result. This does not establish a newer Render deployment or client acceptance.  
**Excluded / Deferred Scope:** **Bowlful Fit (`D-40`–`D-42`)** and **Combo Offers (`CR-001`)** remain strictly outside January Release 1.0.  
**Client Acceptance Pack:** See [`docs/release1-client-acceptance-pack.md`](release1-client-acceptance-pack.md) and [`docs/dinner-rush-uat-guide.md`](dinner-rush-uat-guide.md).

---

## Requirements Matrix (`R1–R25`)

| Ref | Requirement | Implementation | Test / Verification Evidence | Status |
|---|---|---|---|---|
| **R1** | Individual login tied to one kitchen & role (8 roles) | `src/auth.ts`, `src/permissions.ts`, `src/api.ts` | `tests/auth.test.cjs`, `tests/release1.test.cjs` (`3c`); official staff roster pending | **Verified (code)** / **Client-blocked (roster)** |
| **R2** | Shared brands; kitchen can stop a brand for the day | `src/catalog.ts`, `web/src/release1.tsx` | `tests/release1.test.cjs`, `tests/uat-dinner-rush.test.cjs` (Scenario 4) | **Verified Complete** |
| **R3** | Multi-company isolation without data mixing | `src/permissions.ts`, `src/api.ts`, `src/catalog.ts`, `src/imports.ts`, `src/orders.ts`, `src/realtime.ts` | `tests/release1.test.cjs` (`3b`, `3c`, `6b`, `7b`, `7c`), `tests/security-integration.test.cjs` (two-company Socket.io) | **Verified Complete** |
| **R4** | Brand dishes, prices, packaging, veg flag, bases | `src/catalog.ts` (`POST /dishes`), `prisma/schema.prisma` | `tests/release1.test.cjs` (higher-app-price, negative price `400`, race-safe `BO-RACE-1`) | **Verified Complete** |
| **R5** | One station per base, shared across brands | `src/catalog.ts` (`/stations`), `Base` unique `name` | `tests/seed.test.cjs`, `tests/release1.test.cjs` (outlet scope `404`) | **Verified Complete** |
| **R6** | Veg flag consistent with all linked bases | `src/catalog.ts` (`POST /dishes` create & update) | `tests/release1.test.cjs` (`badVeg` + `3d` existing-dish update) | **Verified Complete** |
| **R7** | Dish prep time for promised-ready calculations | `src/orders.ts` (`POST /orders`) | `tests/release1.test.cjs`, `tests/uat-dinner-rush.test.cjs` (Scenario 1) | **Verified Complete** |
| **R8** | Available brand-specific guest ordering/menu page | `src/api.ts` (`GET /public/outlets/:id/menu`), `web/src/release1.tsx` | `tests/release1.test.cjs`, CDP visual QA (`14` screenshots), `15/15` dish image SHA-256 parity | **Verified Complete** |
| **R9** | Order desk entry (direct/phone/app, `< 30s`) | `src/orders.ts`, `web/src/operations.tsx` | `tests/orders.test.cjs`, `tests/uat-dinner-rush.test.cjs` (Scenario 1); timed human UX UAT pending | **Verified (code/API)** |
| **R10** | Reject duplicate app order number per app | `Order @@unique([source, appOrderNo])`, `src/orders.ts` | `tests/orders.test.cjs`, `tests/uat-dinner-rush.test.cjs` (Scenario 1) | **Verified Complete** |
| **R11** | Four-digit rider handover code (hashed at rest) | `src/orders.ts` (CSPRNG + HMAC-SHA256, masked `••xx`) | `tests/orders.test.cjs`, `tests/uat-dinner-rush.test.cjs` (Scenario 3) | **Verified Complete** |
| **R12** | Server calculates totals (ignores client totals) | `src/orders.ts` (`POST /orders`) | `tests/release1.test.cjs`, `tests/uat-dinner-rush.test.cjs` (Scenario 1) | **Verified Complete** |
| **R13** | Station tickets grouped by base & promised time | `src/orders.ts` (`GET /kitchen/tickets`), `web/src/operations.tsx` (station filter + `STATION` lock) | `tests/uat-dinner-rush.test.cjs` (Scenario 2), `tests/weekly-tasks.test.cjs` | **Verified Complete** |
| **R14** | Parts ready independently, then order ready | `src/orders.ts` (`POST /kitchen/tickets/:id/ready`) | `tests/orders.test.cjs`, `tests/uat-dinner-rush.test.cjs` (Scenario 2) | **Verified Complete** |
| **R15** | Amber within 5 minutes, red when overdue | `src/orders.ts` (`computePromise`), `web/src/operations.tsx` | `tests/release1.test.cjs`, `tests/uat-dinner-rush.test.cjs` (Scenario 5) | **Verified Complete** |
| **R16** | Updates `< 2s` & reconnect catch-up | `src/realtime.ts` (`station:` room targeting, `sync:ready` cursor), `web/src/operations.tsx` (`socket.io-client`) | `tests/security-integration.test.cjs`, `tests/weekly-tasks.test.cjs` (`< 2000ms` delivery, station isolation, disconnect/reconnect recovery) | **Verified Complete** |
| **R17** | Packing view with prominent brand & packaging | `src/orders.ts` (`serializeOrder().label`), `web/src/operations.tsx` | `tests/orders.test.cjs`, `tests/uat-dinner-rush.test.cjs` (Scenario 2) | **Verified Complete** |
| **R18** | Validate order, dish & brand before packing | `src/orders.ts` (`POST /orders/:id/pack-item` `FOR UPDATE`) | `tests/orders.test.cjs`, `tests/uat-dinner-rush.test.cjs` (Scenario 2 + concurrent cancel race) | **Verified Complete** |
| **R19** | Correct rider code only; 3-strike lock + Shift Lead alert | `src/orders.ts`, `src/realtime.ts` | `tests/release1.test.cjs` (`HANDOVER_LOCKED` audit event + `423`), `tests/uat-dinner-rush.test.cjs` (Scenario 3) | **Verified Complete** |
| **R20** | Record ready-to-handover duration | `src/orders.ts`, `src/reports.ts` | `tests/orders.test.cjs`, `tests/uat-dinner-rush.test.cjs` (Scenario 3) | **Verified Complete** |
| **R21** | Sold-out shared base removes linked dishes per outlet | `src/api.ts` (`/veg-mini`, `/bases/:baseId/status`), `src/catalog.ts`, `src/orders.ts` (`FOR UPDATE` tx lock) | `tests/release1.test.cjs`, `tests/uat-dinner-rush.test.cjs` (Scenario 4), `tests/weekly-tasks.test.cjs` (concurrent multi-brand burst) | **Verified Complete (sold-out behavior)**; numeric daily-limit enforcement is not part of the Bowlful Fit request and is not a Release 1.0 requirement. |
| **R22** | Manual delivery-app switch-off list | `src/catalog.ts` (`GET /outlets/:id/switch-off-list`), `web/src/release1.tsx` | `tests/release1.test.cjs` (`6b` tenant isolation), `tests/uat-dinner-rush.test.cjs` (Scenario 4) | **Verified Complete** |
| **R23** | Daily summary report by kitchen & brand | `src/reports.ts` (`GET /reports/day`), `web/src/release1.tsx` | `tests/release1.test.cjs`; cancelled-order counting & UTC/IST rules await client decision | **Verified (code)** / **Rule decision pending** |
| **R24** | Controlled menu & base load with row report | `src/imports.ts`, `src/importProcessor.ts`, `src/queue.ts` (BullMQ `202` + sync fallback, `FAILED` on exhausted retries) | `tests/weekly-tasks.test.cjs` (live Redis BullMQ), `docs/r24-import-report.md`; `22` rows held for client | **Engine verified** / **Client-blocked (22 rows)** |
| **R25** | Repeated import does not duplicate records | `src/importProcessor.ts` (`FOR UPDATE` + `skipDuplicates`), `prisma/seed.ts` | `tests/release1.test.cjs` (`7b`, `7c`), `tests/weekly-tasks.test.cjs` (concurrent repeat BullMQ), `tests/seed.test.cjs` | **Verified Complete** |

---

## Other BRD Obligations

| Area | Status |
| --- | --- |
| **§9 Printing (Bag labels & Station slips)** | **Implemented:** Bag labels (`Print labels` in `PackingPage`) and Station slips (`Print slips` in `OrdersPage`) with dedicated `@media print` styles in `web/src/style.css`. Physical printer UAT pending. |
| **§10 Security, OTP & Backup/Restore** | **Verified:** scrypt, JWT cookie, CSRF origin check, `EmailChallenge` DB rate limits across restarts (`tests/security-integration.test.cjs`), UTF-8 21-table backup restore + double seed verified. Recipient inbox proof for `TableTurn Team` sender pending. |
| **§12 #9 Five Dinner-Rush UAT scenarios** | **Automated PASS** (`tests/uat-dinner-rush.test.cjs`, runs in CI); **human client UAT sign-off pending** (`docs/dinner-rush-uat-guide.md`). |
| **D-32 Late-rider policy** | **Client Accepted** (26 Dec 2026) & **Verified** (`15m` reheat, `30m` Shift Lead decision, cancelled-order suppression in `src/orders.ts` & `src/queue.ts`). |
| **§5.2, D-40–D-42, CR-001** | **Deferred / Out of Scope:** Bowlful Fit (`Kadai masala` excluded), Combo Offers, aggregator APIs, online payments, live rider tracking, raw inventory. |
| **Annexure A Stack, Docker & CI** | **Verified:** React 18 + Vite + TS (`socket.io-client`), Node 22 + Express + TS, PostgreSQL + Prisma (`10` migrations), Redis + BullMQ, Socket.io, non-root `Dockerfile`, GitHub Actions CI green (**#161** & **#162** `success` with live `postgres:16-alpine` + `redis:7-alpine`). |
