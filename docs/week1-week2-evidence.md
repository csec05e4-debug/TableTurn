# TableTurn — Week 1 & Week 2 Verification Evidence

> **Status notice:** Strictly factual evidence recorded on **25 December 2026** on branch `safety/hold-unapproved-orders` (base commit `a1fb70b319912e9b1d546597e4abcd4b377adb14`). **No attendance, peer reviews, mentor approvals, client approvals, or dashboard submissions are fabricated here.**

## Client Scope Gate (25 December 2026)
- Per `docs/decisions.md` (`D-39`), **Design Document v1.3 was not accepted / not openable**, and **First Slice & Week 2 remain ON HOLD** pending directly accessible design documentation (PDFs) and separate written client approval.
- Unapproved order/kitchen workflows stay **disabled (`404`) by default** unless `ENABLE_ORDER_WORKFLOWS=true`.
- Historical 19 December 2026 confirmations are preserved strictly as historical record and do **not** override the 25 December 2026 hold.

## Engineering Defect Fixed (Permitted Reliability Fix)
- **File:** `src/auth.ts`
- **Issue:** Prisma default interactive transaction timeouts (`maxWait: 2000ms`, `timeout: 5000ms`) caused intermittent `P2028` errors observed earlier in local Docker logs (`sendCode`, `/verify-otp`, `/reset-password`, `/login`).
- **Fix:** Added `const txOptions = { maxWait: 10_000, timeout: 15_000 };` and passed it to all four `db.$transaction(...)` calls in `src/auth.ts`. No features, schemas, or approval gates changed. *(Uncommitted locally, awaiting your review/push instruction.)*

## Verification Executed on 25 December 2026
| Check / Suite | Database / Target | Result |
|---|---|---|
| `npm run check` (`tsc --noEmit && tsc -p web/tsconfig.json --noEmit`) | Local repo | **PASS** (exit `0`) |
| `npm run build` (`tsc && tsc -p tsconfig.seed.json && vite build`) | Local repo | **PASS** (exit `0` — `index-DHKljwot.js`, `index-z0T4-dHO.css`) |
| `node --test tests/mail.test.cjs` | Mocked providers | **PASS (`3/3`)** |
| `npx prisma migrate deploy` | Temporary `/tableturn_test_w1w2_verify` | **PASS** (`8/8` migrations) |
| `npm run db:seed` (executed twice) | Temporary `/tableturn_test_w1w2_verify` | **PASS** (`2/2`, exit `0`) |
| `node --test tests/seed.test.cjs` | Temporary `/tableturn_test_w1w2_verify` | **PASS (`1/1`, `2214.85ms`)** |
| `node --test tests/first-slice-e2e.cjs` (headless Edge) | Temporary `/tableturn_test_w1w2_verify` | **PASS (`1/1`, `30122.15ms`)** |
| Disabled mode: `tests/slice.test.cjs`, `tests/orders.test.cjs`, `tests/auth.test.cjs` | Ephemeral server (`ENABLE_ORDER_WORKFLOWS` unset) | **PASS (`4/4`)** — First Slice `401`, `/orders` & `/kitchen/tickets` **`404`**, invalid auth rejected |
| Enabled mode: `tests/orders.test.cjs` (perimeter + full workflow) | Temporary `/tableturn_test_w1w2_verify` (`ENABLE_ORDER_WORKFLOWS=true`) | **PASS (`2/2`, `13766.37ms`)** |
| Temp DB cleanup | `/tableturn_test_w1w2_verify` | **PASS** (`active_conns = 0`, dropped) |
| Live Render staging probe (`https://tableturn-staging-8nf4.onrender.com`) | Production staging | **PASS** — `/api/v1/health` `200`, `/api/v1/auth/status` `200`, `/api/v1/orders` **`404`**, `/api/v1/kitchen/tickets` **`404`**, `/` `/login` `/register` `200` |

## Externally Blocked / Pending Tasks (Not Completed)
1. **Week 2 held implementation:** Multi-company tenant isolation (`companyId`/`tenantId` scoping & cross-company `404`), company/outlet user membership, outlet/station authorization guards, normalized `Station` model (24 bases), BRD §6 roles, Redis/BullMQ, Socket.io. *Blocked by: 25 Dec 2026 hold + separate written approval.*
2. **Menu workbook import (`40` dishes / `24` bases):** *Blocked by: `BOWLFUL_BRANDS_MENU_09DEC.xlsx` not in repo (`docs/source/` empty) + client conflict resolutions (`BO102`, `BO103`, `BO114`, `WR125`, blanks, veg flags, station aliases, prep formats, thali mappings).*
3. **Open client decisions:** `D-32` (Shift Lead 30-min action & handover lock release), 15/30-min timer start event, Bowlful Fit (original assessment, exact less-oil bases, nutrition supplier/approver/deadline, verbatim 5 assumptions), Combo Offers (`CR-001`), official brand logos/colors.
4. **External manual/review actions:** PR #2 review & merge (https://github.com/csec05e4-debug/TableTurn/pull/2), `main` branch protection review, Render Dashboard log check for live `gmail-api` OTP inbox delivery & live Company/Outlet counts, LogicVeda attendance/peer review/mentor dashboard submissions.
