# TableTurn Release 1.0 — Final Client Acceptance Pack

**Prepared for:** Bowlful Kitchens Pvt. Ltd. (Ananya Rao) via Gowthami Nimmagalla (LogicVeda Team 14)  
**Date:** 2026-12-29 (latest verification)  
**Repository / Branch:** `csec05e4-debug/TableTurn` · `release1/brd-completion` (latest branch head at verification: `bed5538c7bba8e640c75854039d099b62224fd60`)  
**PR #4:** Open Draft (`release1/brd-completion` → `main`) · CI run **#277** (`push`) completed **SUCCESS** on `bed5538`; preceding PR CI **#274** also completed **SUCCESS** on the immediately preceding code/docs head. All 18 verification steps, including Docker build, passed (`postgres:16-alpine` + `redis:7-alpine`).  
**Deployment Checklist:** See [`docs/release1-deployment-checklist.md`](release1-deployment-checklist.md).  
**Privacy note:** Contains **zero** personal/test email addresses, passwords, hashes, tokens, or secrets.  
**Scope note:** **Bowlful Fit (`D-40`–`D-42`)** and **Combo Offers (`CR-001`)** remain strictly **outside January Release 1.0** and are not requested for approval in this pack.

---

## Executive Readiness Summary

- **Completed and verified (engineering/codebase):** `R1–R23` (code), `R24` BullMQ import engine (with retry exhaustion `FAILED` guard & sync fallback), `R25` idempotency, `D-32` late-rider + BullMQ recovery, `R19` 3-strike lock + Shift Lead alert, app-provided 4-digit handover codes, station-scoped Socket.io real-time updates with client-side snapshot re-sync on `sync:ready`, outlet-specific room isolation (same station name across two outlets in one company), transactional `FOR UPDATE` outlet-wide shared-base sold-out locking, closed-day immutable snapshots + audited adjustments (`ReportsPage`), configurable Happy Hour (`ENABLE_HAPPY_HOUR` disabled by default, `ADMIN` UI), `§9` printable Bag Labels & Station Slips, Culinary Motion UI, `15/18` dish images (`1344×756` JPEG, **not native 4K**), `npm run check`, `npm run build`, Docker build, and CI run **#277** (`push`) and **#274** (`pull_request`) completed **`success`** on the latest verified code/docs heads.
- **Awaiting client decisions/data:** `22` unresolved R24 rows + systemic `VEG/NV` & `LIVE` conflicts (incl. `BO110`, `DE133`, `DE140`), official staff roster, `src/reports.ts` cancelled-order & **IST (`+05:30`) vs UTC** rules, **numeric daily-limit semantics**, **Happy Hour values** (schedule, dishes, discount), `1344×756` vs native 4K image decision, and staging `ENABLE_ORDER_WORKFLOWS` / `tableturn-db` upgrade approval (`2027-01-21` expiry).
- **Awaiting human UAT/evidence:** Recipient OTP / `TableTurn Team` inbox receipt, human execution & sign-off of the 5 Dinner-Rush UAT scenarios (`docs/dinner-rush-uat-guide.md`), and physical printer UAT (`Print labels` / `Print slips`).
- **Deferred scope (outside January Release 1.0):** **Bowlful Fit (`D-40`–`D-42`, `Kadai masala` excluded)** and **Combo Offers (`CR-001`)**.
- **Already Resolved (No Action Needed):** `D-32` timer start/stop & four Shift Lead outcomes (*Client Accepted, 26 Dec 2026, 7:50 PM*), BRD `R19` lock + Shift Lead alert scope (no unlock workflow required by BRD), and BRD §15 four open points.
- **Status:** **NOT ready for production go-live** until the pending client decisions, human UAT/evidence, and deployment gates close.

---

## 1. All `22` Unresolved R24 Menu Rows (`ALL_BRANDS`)

**Source workbook:** `docs/source/BOWLFUL_BRANDS_MENU_09DEC (1).xlsx` (SHA-256 `9B035EF851D77695EDDC985A7BA3FCA1B678E6C1DB1107ECEFE44FB7CF3FE971`).  
**Current import status:** `40` dishes = `18 IMPORTED` + **`22` held** (`8 WARNING`, `14 ERROR`). `24` bases = `23 IMPORTED` + `1 WARNING` (`Kadai masala` row 16, excluded per `D-40`).  
**Please supply exact confirmed values for every row below (never guessed by Team 14):**

| Row | SKU | Brand | Dish | Site / App (₹) | `PREP_TIME` | `PACKAGING` | `VEG/NV` | `LIVE` | Issue Category | Exact Client Decision Needed |
|---:|---|---|---|---|---|---|---|---|---|---|
| 2 | `DE132` | Desi Dabba | Rajma Chawal Dabba | `179` / `188` | `12` | *(blank)* | **`Non-Veg`** | `N` | Missing packaging + `VEG/NV` | Packaging code + confirm `Veg` vs `Non-Veg` + `LIVE` |
| 6 | `DE135` | Desi Dabba | Butter Chicken Dabba | `269` / `279` | **`0:12`** | *(blank)* | `non veg` | `Y` | Prep format + missing packaging | Integer prep minutes + packaging code |
| 7 | `BO107` | Bowlful | Ghee Rice Chicken Sukka Bowl | `279` / `289` | `12 min` | *(blank)* | `non veg` | `N` | Missing packaging | Packaging code + confirm `LIVE` |
| 8 | `BO105` | Bowlful | Chicken Biryani Bowl | `269` / `282` | **`0:12`** | `bowl 750ml` | `non veg` | `Y` | Prep format | Integer prep minutes |
| 9 | **`BO102`** | Bowlful | Paneer Makhani Rice Bowl | `229` / `239` | **`10-12`** | `BWL750` | `veg` | `Y` | **Duplicate SKU** + prep format | Unique SKU + integer prep minutes |
| 10 | **`BO102`** | Bowlful | Thai Green Curry Bowl | `259` / `269` | `12 min` | `bowl 750ml` | **`NV`** | `Y` | **Duplicate SKU** + `VEG/NV` | Unique SKU + confirm `Veg` vs `Non-Veg` |
| 11 | `WR127` | WrapStreet | Peri Peri Fries | `129` / `139` | **`10-12`** | `box` | `veg` | `Y` | Prep format | Integer prep minutes |
| 13 | `WR123` | WrapStreet | Peri Peri Chicken Wrap | `219` / *(blank)* | `15 mins` | *(blank)* | `NV` | `N` | Blank app price + missing packaging | Zomato/Swiggy app prices + packaging code + `LIVE` |
| 17 | **`BO103`** | Bowlful | Rajma Chawal Bowl | `189` / `199` | **`0:12`** | `bowl 750ml` | `veg` | `N` | **Duplicate SKU** + prep format | Unique SKU + integer prep minutes + `LIVE` |
| 19 | `DE137` | Desi Dabba | Curd Rice Dabba | `129` / *(blank)* | `12m` | *(blank)* | **`NV`** | `Y` | Blank app price + missing packaging + `VEG/NV` | App prices + packaging code + confirm `Veg` vs `Non-Veg` |
| 21 | **`BO103`** | Desi Dabba | Veg Mini Thali | `199` / `209` | `18` | `3 comp tray` | **`Non-Veg`** | `Y` | **Duplicate SKU** + `VEG/NV` | Unique SKU + confirm `Veg` vs `Non-Veg` |
| 23 | `BO113` | Bowlful | Kadai Chicken Bowl | `259` / `272` | `12 min` | *(blank)* | `Non-Veg` | `Y` | Missing packaging | Packaging code |
| 27 | `WR118` | WrapStreet | Chilli Paneer Wrap | `189` / `189` | `12 min` | *(blank)* | `veg` | `N` | Missing packaging | Packaging code + confirm `LIVE` |
| 31 | `BO101` | Bowlful | Butter Chicken Rice Bowl | `249` / `261` | `12` | *(blank)* | `non veg` | `Y` | Missing packaging | Packaging code |
| 32 | **`BO114`** | Bowlful | Egg Curry Rice Bowl | `199` / `209` | `15 mins` | `BWL-750` | `NV` | `Y` | **Duplicate SKU** | Unique SKU |
| 33 | **`WR125`** | WrapStreet | Loaded Fries | `149` / `149` | **`10-12`** | `box` | **`Non-Veg`** | `Y` | **Duplicate SKU** + prep + `VEG/NV` | Unique SKU + integer prep minutes + confirm `Veg` vs `Non-Veg` |
| 34 | **`WR125`** | WrapStreet | Mushroom Pepper Wrap | `179` / *(blank)* | `12m` | `WS-BOX` | **`Non-Veg`** | `N` | **Duplicate SKU** + blank app price + `VEG/NV` | Unique SKU + app prices + confirm `Veg` vs `Non-Veg` + `LIVE` |
| 35 | **`BO114`** | WrapStreet | Cold Coffee | `119` / `129` | `15 mins` | `BTL-300` | **`Non-Veg`** | `Y` | **Duplicate SKU** + `VEG/NV` | Unique SKU + confirm `Veg` vs `Non-Veg` (beverage flagged `Non-Veg`) |
| 36 | `WR117` | WrapStreet | Paneer Tikka Wrap | `189` / *(blank)* | **`10-12`** | `foil+bag` | `Veg` | `N` | Blank app price + prep format | App prices + integer prep minutes + `LIVE` |
| 37 | `DE136` | Desi Dabba | Paneer Makhani Dabba | `249` / `249` | **`10-12`** | `DD-3CP` | `Veg` | `N` | Prep format | Integer prep minutes + confirm `LIVE` |
| 39 | `WR121` | WrapStreet | Aloo Tikki Wrap | `139` / `149` | `12 min` | *(blank)* | `Veg` | `Y` | Missing packaging | Packaging code |
| 40 | `DE134` | Desi Dabba | Dal Khichdi Dabba | `159` / *(blank)* | **`0:12`** | `DD-5CP` | **`Non-Veg`** | `Y` | Blank app price + prep + `VEG/NV` | App prices + integer prep minutes + confirm `Veg` vs `Non-Veg` |

> **Systemic `VEG/NV` & `LIVE` note on already-imported dishes:** See Section 6 below and [`docs/consolidated-client-clarifications.md`](consolidated-client-clarifications.md) §1A–§1B for imported rows carrying `Non-Veg`/`NV` or `LIVE = N` flags.

---

## 2. Official Bowlful Kitchens Staff Roster Format Required

`0/16` accounts in the local development database are confirmed client staff. **Do not promote or use local test accounts as production staff.**  
Please supply the authoritative roster via an approved private channel (**do not send passwords**):

| # | Full Name | Official Email | Company | Outlet (`HSR` / `Whitefield`) | Station *(if `STATION` role)* | BRD Role (`ADMIN`, `HEAD_CHEF`, `SHIFT_LEAD`, `ORDER_DESK`, `STATION`, `PACKER`, `VIEWER`, `OPERATOR`) |
|---:|---|---|---|---|---|---|
| 1 | *To be provided* | *To be provided* | `Bowlful Kitchens Pvt. Ltd.` | *HSR / Whitefield* | *Station / N/A* | *Role* |

---

## 3. Daily-Report & Daily-Limit Business-Rule Questions

No written client decision currently exists in project records for these three behaviors:

1. **Cancelled-Order Counting (`src/reports.ts`):** Currently, cancelled orders (`lateDecision === "CANCELLED"`) are included in `totalOrders` and `lateOrders` (with `totalPaise = 0` where zeroed).
   - **Decision needed:** `[ ]` Exclude cancelled orders from `totalOrders` & `lateOrders` **OR** `[ ]` Keep included and add a separate `cancelledOrders` count?
2. **Day Boundary Time Zone (`src/reports.ts`):** Currently, `GET /reports/day?date=YYYY-MM-DD` filters by **UTC** (`T00:00:00.000Z`–`T23:59:59.999Z`).
   - **Decision needed:** `[ ]` Keep **UTC** **OR** `[ ]` Switch day boundaries to **IST (`+05:30`)**?
3. **Numeric Daily Limits (R21 scope):** Outlet-wide boolean `soldOut` is implemented with transactional `FOR UPDATE` row locking across all linked shared bases and brands (`PUT /outlets/:id/bases/:baseId/status`). No numeric daily-limit definition exists in local BRD/workbook records.
   - **Decision needed:** `[ ]` Boolean `soldOut` only for Release 1.0 **OR** `[ ]` Add numeric daily limit defining **measure** (order count / dish quantity / base portion cap), **reset timezone**, and **per-outlet vs per-brand scope**.

---

## 4. OTP & `TableTurn Team` Recipient Inbox Receipt Evidence

- **Backend status:** `src/mail.ts` formats sender display name as `TableTurn Team <...>` and passes `tests/mail.test.cjs` (`3/3 PASS`).
- **Evidence still needed:** From an **authorized test inbox**, supply a screenshot or redacted email header showing:
  - `From: TableTurn Team <...>` (no personal sender name exposed)
  - Received timestamp & subject (`Verify your TableTurn email` / `Reset your TableTurn password`)
  - Confirmation that the 6-digit OTP code arrived and succeeded on `/verify-otp` (redact OTP code, tokens, and secrets before sharing).

---

## 5. Five Human Dinner-Rush UAT Scenarios (`BRD §12 #9`) & Sign-Off

**Automated status:** `tests/uat-dinner-rush.test.cjs` executes all 5 scenarios end-to-end on disposable PostgreSQL and **passes in CI runs `#255` & `#256`**.  
**Important:** Automated passing does **not** replace human client UAT execution and sign-off (or physical printer UAT for `Print labels` / `Print slips`). Full step-by-step instructions are in [`docs/dinner-rush-uat-guide.md`](dinner-rush-uat-guide.md).

| # | Scenario | BRD Refs | Result (Human UAT) | Tester / Timestamp |
|---:|---|---|---|---|
| 1 | Multi-brand order entry (`< 30s`), server-side totals, `+3` min buffer, duplicate app-order rejection (`409`) | `R9–R12` | `[ ] PASS  [ ] FAIL` | `______________` |
| 2 | Shared `Veg Mini` station queue grouping, independent readiness, brand-specific packing validation (`400` on mismatch) | `R5, R13–R14, R17–R18` | `[ ] PASS  [ ] FAIL` | `______________` |
| 3 | 4-digit rider handover code, `readyToHandoverSec`, 3rd-wrong lockout (`423 HANDOVER_LOCKED`) & Shift Lead alert | `R19–R20` | `[ ] PASS  [ ] FAIL` | `______________` |
| 4 | Per-outlet sold-out `Veg Mini` propagation, switch-off list isolation & daily brand-day stop (`409`) | `R2, R8, R21–R22` | `[ ] PASS  [ ] FAIL` | `______________` |
| 5 | Late-rider `D-32` (`15m` reheat, `30m` Shift Lead decision) & mandatory-note cancellation suppressing `D-32` | `R15, D-32` | `[ ] PASS  [ ] FAIL` | `______________` |

**Client UAT Sign-Off:**
- Representative Name / Role: `______________________________`
- Date / Signature: `________________________________________`
- Approved to enable `ENABLE_ORDER_WORKFLOWS=true`? `[ ] YES  [ ] NO`

---

## 6. Dish Image Resolution Decision & Held SKU Clarifications

- **Committed assets (`15 / 18` confirmed `IMPORTED` SKUs):** `BO104`, `BO106`, `BO109`, `BO111`, `BO112`, `BO115`, `DE130`, `DE131`, `DE138`, `DE139`, `WR116`, `WR119`, `WR120`, `WR122`, `WR124`.
- **Verified dimensions:** Every committed asset is **`1344×756` (16:9) JPEG** — **NOT native 4K (`3840×2160`)**. All `15` match SHA-256 byte-for-byte in `web/public/images/dishes/` and `web/dist/images/dishes/`.
- **Resolution decision needed:** `[ ]` Accept `1344×756` JPEG for Release 1.0 **OR** `[ ]` Client to supply licensed native `3840×2160` photos.
- **Held / Conditional SKUs (`0` mapped in `web/src/dishImages.ts`):**

| Row | SKU | Dish | Workbook `VEG/NV` | Workbook `LIVE` | Decision Needed |
|---:|---|---|---|---|---|
| 16 | `BO110` | Chilli Paneer Bowl | **`Non-Veg`** | **`N`** | Confirm `Veg` vs `Non-Veg` and `LIVE` (`chilli-paneer-bowl-bo110.jpg` held untracked) |
| 29 | `DE133` | Chole Kulche Dabba | **`Non-Veg`** | `Y` | Confirm `Veg` vs `Non-Veg` (`Chole` flagged `Non-Veg`) |
| 41 | `DE140` | Masala Chaas | `Veg` | **`N`** | Confirm whether `DE140` should remain hidden (`LIVE = N`) or be activated |

---

## 7. Render Staging Deployment Authorization & Database Upgrade Timeline

| Resource | ID / Current State | Operational Decision / Action Required |
| --- | --- | --- |
| **Render Staging Web Service** (`tableturn-staging`) | `srv-dci0ue49v7es73a78i8g` · Free tier · Singapore · currently live on commit **`4940432`** (behind `18e3335`) | (1) Confirm whether existing **`ENABLE_ORDER_WORKFLOWS=true`** on staging should remain `true` for UAT or be turned off. (2) Authorize deploying commit **`18e3335`** (or later approved head). |
| **Render Free-Tier Spin-Down** | Free tier stops with `SIGTERM` after ~15 min idle | Optional: approve upgrade to an always-on paid instance before UAT/production use. |
| **Render PostgreSQL** (`tableturn-db`) | `dpg-dclajl40916s73de4fcg-a` · Postgres `16.16` · **Free tier** | **CRITICAL DATE:** Scheduled to expire **`2027-01-21T16:48:20Z`**. Approve backup/export and upgrade to a persistent plan **before 2027-01-21** (recommended target: on or before **2027-01-14**). |
| **Render Redis** (`tableturn-redis`) | `red-dcoepmdckfvc738g73vg` · Redis `8.1.13` · `persistenceMode: off` | Optional: approve upgrade to a persistent plan for disk-backed BullMQ queues (PostgreSQL `reconcileMissedD32Reminders()` already covers restart recovery). |
| **PR #4 Merge Authorization** | Open Draft (`release1/brd-completion` → `main`), CI **#147/#148 `success`** | Written approval required before marking ready, merging into protected `main`, or deploying production. |


## 8. Latest Client Reply and Engineering Verification

- Ananya's latest saved reply (29 Dec 2026, 2:49 pm) says the R24 rows, staff roster, daily-report decisions, Dinner-Rush UAT scenarios and dish images are separate Release 1.0 matters and that she will answer them in a separate list. The saved correspondence available in this project archive does not include that promised decision list. No row values, staff identities, report rules or image approval have been inferred.
- The 29 Dec technical audit performed at commit `214c93b` is historical and superseded by subsequent implementation commits. Current branch contains station-scoped Socket.io subscriptions/client sync, transactional outlet-wide shared-base sold-out locking, and BullMQ menu-import stage/commit processors. Latest CI #277 completed successfully, including all verification steps and Docker build.
- Human acceptance remains separate from automated CI: client-run Dinner-Rush UAT, physical printer verification, recipient-side OTP proof and written client sign-off are still required.
- Render service auto-deploy is enabled, but the latest listed live deployment remains commit `4940432`; do not claim the branch head is live until a matching deploy is observed and health/feature-flag behavior is checked. Keep order workflows gated until written UAT authorization.
