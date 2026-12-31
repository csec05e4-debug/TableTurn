# TableTurn Release 1.0 — Submission & Readiness Summary

**Date:** 2026-12-30 (latest GitHub and Render account snapshot)  
**Branch:** `release1/brd-completion` (PR #4 open/draft; no review submissions or inline threads)  
**Latest Verified Branch Commit:** `afa8f4b9e859fc7191708994cc2a53956713043b` (`afa8f4b`) · GitHub Actions **#319 (push)** completed **SUCCESS** on the immediately preceding code commit `c66dfff890cb9020273156b784fc520e813a4947`; all 18 verification steps, including Docker build, passed. Later branch commits through `afa8f4b` are documentation-only.  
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
| Containers / CI / Hosting | Docker, GitHub Actions, Render | **PASS** *(Docker build + GitHub Actions #273/#274 green; Render staging has not yet deployed this branch head)* | `docker build -t tableturn-r1-check .` (`45s`, exit `0`), PR #4 CI, live Render `dep-dcoeqit6e07s73ajchd0` |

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

## 4. Executed Verification Evidence (Latest Confirmed Run: 30 Dec 2026)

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


## 8. Latest Verification and Deployment Gate (30 Dec 2026)

- GitHub Actions run **#319** (`52771013121`) completed **SUCCESS** on code commit `c66dfff890cb9020273156b784fc520e813a4947`; all 18 steps passed: PostgreSQL/Redis initialization, `npm ci`, Prisma generation, TypeScript check, production build, mail/queue tests, migration, repeatable seed, E2E, Dinner-Rush automation, security integration, Week 3 tasks, Release 1.0 workstreams, Docker build, and cleanup. Latest branch head `afa8f4b` contains documentation-only commits after that verified code commit.
- PR #4 has no submitted reviews and no inline review threads. It remains **Draft / open / unmerged**; no merge was performed.
- Render service `tableturn-staging` is configured for auto-deploy on commits from `release1/brd-completion`, but the latest listed live deployment is still commit `4940432` (`dep-dcp9b85g1s2s73bpqhsg`). Do not claim the latest branch head is live until a new deploy reaches `live` and `/api/v1/health` is checked.
- `ENABLE_ORDER_WORKFLOWS` key is present but its value is not exposed by the safe environment listing. Keep the order workflow safety gate intact; do not enable it without written client authorization.
- External blockers remain as listed in `docs/client-blockers.md`: corrected R24 workbook, signed 16-user mapping, operational/client UAT and sign-off, recipient-side OTP inbox proof, thermal printer physical test, image acceptance/source decisions, and staging health/feature-flag verification.


## 9. Latest Verification (30 Dec 2026)

- Latest push CI **#277** completed successfully; all steps passed, including PostgreSQL/Redis initialization, Prisma generation, TypeScript check, production build, mail/queue tests, migrations, repeatable seed, E2E, Dinner-Rush automation, security integration, weekly workstreams, Release 1.0 tests, Docker build and cleanup.
- Current technical implementation supersedes the read-only gap audit made at `214c93b`: station-scoped Socket.io/client sync, outlet-wide transactional sold-out locking and BullMQ menu-import stage/commit processing are now present in the branch. No numeric daily-limit behavior has been invented; it remains outside the confirmed business rules.
- Ananya's 29 Dec 2:49 pm reply says she will answer the separate Release 1.0 items in a separate list. The 30 Dec clarification only resolves the Bowlful Fit/daily-limit point; the promised row-level menu, staff, reporting, UAT and image decisions are still not recorded in the repository evidence.
- PR #4 remains open/draft/unmerged. Render's latest listed live deployment remains commit `4940432`; the latest branch head is not verified live. No manual deployment, merge, migration, or workflow enablement was performed.
