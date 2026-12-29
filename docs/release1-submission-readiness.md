# TableTurn Release 1.0 — Submission & Readiness Summary

**Date:** 2026-12-29  
**Branch:** `release1/brd-completion` (PR #4 open/draft)  
**Latest Verified Code Commit:** `3a074331f5b2cab4d5a8f4a0bca9851f7d311fd3` (`3a07433`) · GitHub Actions **#255 (push)** and **#256 (pull_request)** both passed.  
**Privacy:** Zero personal/test emails, passwords, hashes, tokens, or secrets.

---

## 1. Required Technology Stack Verification

| Layer | Technology | Status | Evidence |
|---|---|---|---|
| Frontend | React 18 + TypeScript + Vite | **PASS** | `web/src/*`, `vite build` (`dist/assets/index-CF8k3i9s.js` `204.98 kB`, CSS `28.54 kB`) |
| Backend | Node.js 22 + TypeScript + Express | **PASS** | `Dockerfile` (`node:22-alpine`), `src/*.ts` |
| Database | PostgreSQL + Prisma (`6.19.0`) | **PASS** | `prisma/schema.prisma`, `9` migrations, `21` tables preserved in local `tableturn` |
| Queue / Cache | Redis + BullMQ (`bullmq`, `ioredis`) | **PASS** | `src/queue.ts`, `verify_d32_recovery.cjs`, Render `tableturn-redis` live |
| Realtime | Socket.io (`4.8.4`) | **PASS** | `src/realtime.ts`, room-isolated tenant events verified |
| Containers / CI / Hosting | Docker, GitHub Actions, Render | **PASS** *(Docker build + GitHub Actions #255/#256 green; Render staging live on previous approved deploy)* | `docker build -t tableturn-r1-check .` (`45s`, exit `0`), PR #4 CI, live Render `dep-dcoeqit6e07s73ajchd0` |

---

## 2. BRD Release 1.0 Compliance Summary (`R1`–`R25` + Key Decisions)

Full 32-row table: [`docs/32-requirement-audit.md`](32-requirement-audit.md).

- **`24` `VERIFIED COMPLETE`:** `R1`, `R2`, `R4`–`R18`, `R20`–`R23`, `R25`, **`D-32`** (`CLIENT ACCEPTED` 26 Dec 2026, 7:50 PM — Ananya Rao), Stack/Docker/CI/Load/Backup.
- **`3` `FIXED AND VERIFIED`:** `R3` (tenant isolation), `R19` (3rd-wrong lock + Shift Lead alert; unlock not required by BRD), Order Cancellation (`POST /orders/:id/cancel`).
- **`2` `PARTIAL`:** Email Sender Name (MIME verified; live recipient inbox receipt pending), Dish Image Assets (`15/18` committed at `1344×756` JPEG non-4K incl. `WR120`, `DE131`, `WR122`; `BO110` & `DE133` held; `DE140` conditional `LIVE=N`).
- **`2` `BLOCKED BY CLIENT`:** `R24` (`22` unresolved menu rows + workbook-wide `VEG/NV` & `LIVE` conflicts), Official Bowlful Kitchens staff roster.
- **`1` `DEFERRED BY CLIENT`:** Bowlful Fit (`D-40`–`D-42`, `Kadai masala` excluded) & Combo Offers (`CR-001`) — strictly outside January Release 1.0.

---

## 3. LogicVeda Deliverable Status

| Deliverable | Status | Evidence / Note |
|---|---|---|
| Core First Slice & Release 1.0 Engineering | **Complete** | `src/*`, `web/src/*`, **Culinary Motion** theme, `8/8` E2E + `7/7` disabled-mode safety tests |
| BRD Compliance & Evidence Matrix | **Complete** | [`docs/32-requirement-audit.md`](32-requirement-audit.md), [`docs/32-requirement-test-evidence.md`](32-requirement-test-evidence.md) |
| Client Clarification Tracker (Forward-Ready) | **Complete** | [`docs/consolidated-client-clarifications.md`](consolidated-client-clarifications.md) *(40/40 `ALL_BRANDS` rows verified)* |
| Bowlful Fit / `D-41` Separate Draft | **Complete (draft)** | [`docs/d41-and-bowlful-fit-reply.md`](d41-and-bowlful-fit-reply.md) *(overlap & release date held honestly)* |
| Menu / Image Mapping & Preservation Reports | **Complete** | [`docs/menu-image-mapping.md`](menu-image-mapping.md), [`docs/data-preservation-report.md`](data-preservation-report.md) |
| Verified UTF-8 Local DB Rollback Backup | **Complete** | `safety-backup/tableturn_before_cleanup_utf8.sql` (`43,206` bytes; disposable restore exit `0`) |
| Attendance / Peer Reviews / Demo Video / Client UAT | **Pending External** | **Never fabricated** — requires real team/client sign-off |

---

## 4. Executed Verification Evidence (Latest Confirmed Runs)

- `npm run check && npm run build`: **PASS (`exit 0`, `vite build` `778ms`)**
- `docker build -t tableturn-r1-check .`: **PASS (`exit 0`, `45s`)**
- Disposable-DB sequential E2E (`tableturn_test_ops_final`, `ENABLE_ORDER_WORKFLOWS=true`, port `10000`): **PASS (`8/8`, `46.06s`)**
- Default-off safety suite (`tests/auth.test.cjs`, `tests/slice.test.cjs`, `tests/orders.test.cjs`, `tests/mail.test.cjs`): **PASS (`7/7`, `3,378.80ms`)**, `/api/v1/health` returns `"orderWorkflowsEnabled":false`
- Local `tableturn` DB preservation: **21 tables intact** (`Base: 1`, `Brand: 3`, `BrandBase: 3`, `Company: 1`, `EmailChallenge: 3`, `Outlet: 2`, `OutletBaseStatus: 2`, `Session: 13`, `User: 16`, `_prisma_migrations: 9`)
- Dish imagery audit: **`15/18` committed `1344×756` JPEGs (`WR120`, `DE131`, `WR122` completed & visually verified)**; `BO110` & `DE133` held; `DE140` conditional (`LIVE=N`)

---

## 5. Exact Remaining External Blockers & Owners

| # | Blocker | Owner | Evidence Required to Close |
|---:|---|---|---|
| 1 | `VEG/NV` & `LIVE` flags across `ALL_BRANDS` (incl. `BO110`, `DE133`, `DE140`, & `6` committed veg-named rows) | Ananya Rao (Client) | Written row-by-row confirmation |
| 2 | `22` unresolved R24 menu rows (duplicate SKUs, prep formats, blank packaging/app prices) | Ananya Rao (Client) | Written corrected values |
| 3 | Official Bowlful Kitchens staff roster | Ananya Rao (Client) | Signed roster (Name, Official Email, Outlet, Role, Station) |
| 4 | Five dinner-rush UAT scenarios (`BRD §12 #9`) + `ENABLE_ORDER_WORKFLOWS=true` sign-off | Client + Team 14 | Executed UAT results & written authorization |
| 5 | Recipient-side live OTP inbox receipt (`TableTurn Team` header) | Authorized inbox owner | Screenshot / confirmation of received registration & reset emails |
| 6 | Optional native 4K (`3840×2160`) upgrade for `15` `1344×756` assets (`WR120`, `DE131`, `WR122` completed) | Client brand/design | Supply licensed native 4K photography if strict `3840×2160` is required |
| 7 | Bowlful Fit (`10` less-oil bases, recipe checks, effort overlap, owners) | Team 14 internal archive / Client | Original outgoing message & confirmed staffing (outside January Release 1.0) |
