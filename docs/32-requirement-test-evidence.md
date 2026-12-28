# TableTurn 32-Requirement Test & Verification Evidence

**Branch:** `release1/brd-completion`  
**Audit date:** 2026-12-27  
**Policy:** Every result below reflects an actually executed command, probe, or verification run. No test is claimed PASS without execution evidence.

---

## 1. Latest Execution After "TableTurn — Culinary Motion" Redesign (2026-12-27)

Modified/added files: `web/index.html`, `web/src/style.css`, `web/src/release1.tsx`, `web/src/dishImages.ts`, `web/public/images/dishes/*.jpg` (13 files, all verified `1344×756` JPEG).

| Command / Probe | Exit Code | Output Summary |
|---|---:|---|
| `npm run check` (`tsc --noEmit && tsc -p web/tsconfig.json --noEmit`) | `0` | Clean — zero TypeScript errors across backend and frontend |
| `npm run build` (`tsc && tsc -p tsconfig.seed.json && vite build`) | `0` | `dist/index.html 0.98 kB` (`0.52 kB` gzip), `dist/assets/index-7Fd8bUPe.css 28.35 kB` (`6.94 kB` gzip), `dist/assets/index-CYiVvaam.js 204.70 kB` (`62.49 kB` gzip), built in `2.05s` |
| Local route probes (`dist/server.js`, `127.0.0.1:10000`) | `0` | `/login` `200`, `/register` `200`, `/forgot-password` `200`, `/images/dishes/chole-rice-bowl-bo104.jpg` `200` |
| `node --test tests/slice.test.cjs tests/orders.test.cjs tests/mail.test.cjs` (local `dist/server.js`, `ENABLE_ORDER_WORKFLOWS` unset) | `0` | **PASS (6/6)** — `954.49ms` (default-off `404` gate + `401` auth + mail sender verified) |
| Image mapping validation script | `0` | `mappedCount: 13`, `pendingCount: 5` (`DE131`, `DE133`, `DE140`, `WR120`, `WR122`), `unresolvedMapped: 0`; all 13 match byte-for-byte in `web/public/images/dishes/` and `web/dist/images/dishes/` |
| Pixel-dimension check (`System.Drawing.Image`) | `0` | All `13` JPEGs verified at **`1344×756`** (16:9; **NOT native 4K `3840×2160`**) |
| Read-only DB count check (`psql -U tableturn -d tableturn`) | `0` | All `21` tables verified intact (`User: 16`, `Company: 1`, `Outlet: 2`, `Base: 1`, `Brand: 3`, `BrandBase: 3`, `OutletBaseStatus: 2`, `Session: 13`, `EmailChallenge: 3`, `_prisma_migrations: 9`) |

---

## 2. Backend, Queue, Security & Workflow Test Suites (Disposable PostgreSQL + Redis)

| Suite / Command | Disposable Infra | Exit Code | Result |
|---|---|---:|---|
| `node --test --test-concurrency=1 tests/orders.test.cjs tests/release1.test.cjs tests/seed.test.cjs tests/first-slice-e2e.cjs tests/mail.test.cjs` *(fresh run 2026-12-27, `ENABLE_ORDER_WORKFLOWS=true`, port `10000`)* | `tableturn_test_ops_final` (dropped after run) | `0` | **PASS (8/8)** in `35.10s` — covers auth/First Slice, mail, order desk, shared station, packing, rider handover, cancellation, R19 lock, isolation, roles, catalog, pricing, D-32, imports, reports, guest menu, seed |
| `node --test tests/auth.test.cjs tests/slice.test.cjs tests/orders.test.cjs tests/mail.test.cjs` *(after `b36cfb9` BO110 exclusion, `ENABLE_ORDER_WORKFLOWS` unset)* | Local read-only `dist/server.js` | `0` | **PASS (`7/7`, `2,807.14ms`)** — confirms `/api/v1/health` returns `"orderWorkflowsEnabled":false`, `404` gate, `401` auth, invalid creds rejected, and sanitized Gmail accepted messageId log |
| GitHub Actions runs **#133** (`push`) & **#134** (`pull_request`) (`release1/brd-completion` @ `86d9194`) | CI disposable Postgres `tableturn_test_ci` | `0` | **SUCCESS** — both `verify` jobs passed `npm ci`, Prisma generate, `npm run check`, `npm run build`, `tests/mail.test.cjs`, `db:deploy`, double `db:seed && test:seed`, `test:e2e`, and `docker build` |
| Five dinner-rush UAT scenarios (`BRD §12 #9`) | Automated disposable DB (`tests/uat-dinner-rush.test.cjs`) + client UAT guide (`docs/dinner-rush-uat-guide.md`) | `0` | **AUTOMATED PASS (11.57s) / HUMAN CLIENT SIGN-OFF PENDING** — executes all 5 scenarios end-to-end on disposable DB; does **not** replace human client UAT sign-off |
| `node --test tests/queue.test.cjs` *(prior clean run)* | `tableturn_test_gapclose` + `tableturn-redis-gapclose` | `0` | **PASS (3/3)** |
| `node verify_d32_recovery.cjs` *(prior clean run)* | `tableturn_test_final_d32` + `tableturn-redis-final` (AOF) | `0` | **PASS** — DB-level idempotency across Redis outage, `FLUSHDB`, reconnect & retry; never auto-executes order actions |
| `docker build -t tableturn-r1-check .` | Local Docker (`node:22-alpine`) | `0` | **PASS** (`1m 03s`) |

---

## 3. R24/R25 Original Workbook Verification

- **File:** `docs/source/BOWLFUL_BRANDS_MENU_09DEC (1).xlsx` (`9,781` bytes)
- **SHA-256:** `9B035EF851D77695EDDC985A7BA3FCA1B678E6C1DB1107ECEFE44FB7CF3FE971`
- **Results (`tableturn_test_r24_v3`):** `64` rows staged → **`41 VALID`** (`18` dishes + `23` bases + seeded `Veg Mini` = `24` bases), **`9 WARNING`** (`8` dishes + `Kadai masala` D-40 exclusion), **`14 ERROR`**.
- **Idempotency (R25):** Commit #2 imported `0` (`64` skipped). Full workbook re-import batch #2 kept dishes `18 → 18` and bases `24 → 24` (`0` duplicates).
- **Detailed report:** [`docs/r24-import-report.md`](r24-import-report.md).

---

## 4. Browser Interactive & Visual Verification ("TableTurn — Culinary Motion", 2026-12-27)

- **Script:** `cdp_culinary_motion.cjs` driving real headless Google Chrome (CDP over native WebSocket) against disposable `tableturn_test_ui_cm` (dropped cleanly after capture; `/tableturn` untouched).
- **Bundle verified:** `dist/index.html 0.98 kB`, `dist/assets/index-DUQCsq0a.css 28.54 kB` (`7.01 kB` gzip), `dist/assets/index-C2vl81Hs.js 204.90 kB` (`62.54 kB` gzip), built in `1.46s`.
- **Result:** **`pass: true`**, `loggedIn: true`, `14` PNG screenshots captured & visually inspected across desktop (`1440×900`), tablet (`1024×768`), and mobile (`390×844`).
- **Errors & overflow:** `consoleErrors: []`, `pageExceptions: []`, `failedResponses: []` (HTTP `≥ 400`), **`0` horizontal overflows across all 13 viewport checks**.
- **Image audit (Guest Menu):** All 6 rendered dish cards `complete: true` — 5 local `1344×756` food JPEGs (`WR116`, `BO104`, `DE138`, `BO106`, `DE130`) + 1 `/tableturn.svg` graceful fallback (`DE131`, `150×150`).
- **Reduced motion:** Emulated `prefers-reduced-motion: reduce` verified live (`matches: true`, `scrollBehavior: "auto"`, `btnTransition: "1e-05s"`).
- **Visual defects found during screenshot inspection & fixed + re-verified:**
  1. `DE131` square fallback logo cropped under `object-fit: cover` → added `.is-fallback` (`object-fit: contain; padding: 30px; radial espresso backdrop`).
  2. Mobile `Veg` badge pill rendered translucent mid-scroll due to `backdrop-filter: blur(6px)` → switched to solid `#fffdf9` high-contrast badge.
  3. `StationsPage` displayed `"1 stations"` → fixed singular/plural copy (`"1 station"`).
- **Feature-flagged navigation (`src/server.ts` + `web/src/main.tsx`):**
  - `/api/v1/health` now exposes `orderWorkflowsEnabled: process.env.ENABLE_ORDER_WORKFLOWS === "true"`.
  - When `ENABLE_ORDER_WORKFLOWS=true`, the sidebar exposes **`Orders`**, **`Packing`**, and **`Handover`** with all existing RBAC and backend checks preserved. Live Chrome CDP screenshots verified: [05-packing-desktop.png](C:/Users/SVC/.gemini/antigravity/brain/e31c88ca-5d6c-479f-aea3-ecbb96c06692/screenshots/05-packing-desktop.png) and [06-handover-desktop.png](C:/Users/SVC/.gemini/antigravity/brain/e31c88ca-5d6c-479f-aea3-ecbb96c06692/screenshots/06-handover-desktop.png) (`pass: true`, `0` console/page/network errors, `0` horizontal overflows).
  - When `ENABLE_ORDER_WORKFLOWS` is unset, `/api/v1/health` returns `"orderWorkflowsEnabled":false`, tabs remain hidden, and `node --test tests/slice.test.cjs tests/orders.test.cjs tests/mail.test.cjs` passes **`6/6` (exit `0`, `437.14ms`)**.

---

## 5. Performance & Load Evidence

- **R9 API latency:** `43ms` (target `< 30,000ms`).
- **Burst test (150 orders, 10 concurrent workers):** `154` orders stored, `0` errors, `6,528ms` (`22.98 orders/sec`), `p50: 134ms`, `p95: 2,253ms`, `max: 2,350ms`.
- **Sustained 60-minute soak test (`soak_v3.cjs` on `tableturn_test_soak_v3` + `tableturn-redis-soak-v3`):**
  - Window: `2026-12-27T06:14:45.205Z` → `2026-12-27T07:14:45.256Z` (`3,600.05s` = `60.00 min`).
  - Result: **`151/151` succeeded**, **`0` errors (`0.00%`)**, `151.00 orders/hr`.
  - Latency: `min: 45ms`, `p50: 84ms`, `p95: 4,260ms`, `p99: 4,688ms`, `max: 5,483ms` (12 periodic slow requests at exact `312.00 ± 0.01s` cadence; empty `stderr`).
  - DB integrity: `orders: 151`, `orderItems: 151`, `stationTickets: 151`.
  - Redis health: `connected: true` start → end (`tableturn-ops`).

---

## 6. Live Render Staging Probes

- **URL:** `https://tableturn-staging-8nf4.onrender.com`
- **Service:** `srv-dci0ue49v7es73a78i8g` | **Deploy:** `dep-dcoeqit6e07s73ajchd0` (`live`, commit `19045d9`)
- **Redis:** `tableturn-redis` (`red-dcoepmdckfvc738g73vg`, `singapore`, `free`, `noeviction`)
- **Observed HTTP responses:**
  - `/api/v1/health`: **`200`** (`queue: {"configured":true,"connected":true,"queueName":"tableturn-ops"}`)
  - `/api/v1/auth/status`: **`200`**
  - `/login`, `/register`, `/forgot-password`: **`200`**
  - `/api/v1/orders`, `/api/v1/kitchen/tickets`: **`404`** (default-off safety gate preserved)
  - `/api/v1/companies`, `/api/v1/outlets`, `/api/v1/stations`, `/api/v1/reports/day`: **`401`** (auth enforced)
  - `POST /api/v1/register` *(authorized test mailbox, address redacted)*: **`202`** (zero Gmail API errors in Render logs; recipient inbox receipt not independently inspected).
