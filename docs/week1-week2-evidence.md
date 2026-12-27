# TableTurn — Week 1 & Week 2 Verification Evidence

> **Status notice:** Historical engineering evidence recorded on **25 December 2026** (reconciled with remote commits `6514fdf` and `2671425` on **27 December 2026**). **For the latest Release 1.0 audit status (27 December 2026), see [release1-final-audit.md](release1-final-audit.md).** No attendance, peer reviews, mentor approvals, or dashboard submissions are fabricated here.

## Reliability Correction (Included in Both `6514fdf` and `8d62594`)
- **File:** `src/auth.ts` (and consolidated in `src/db.ts`)
- **Fix:** Added `txOptions = { maxWait: 10_000, timeout: 15_000 }` to authentication and order transactions to prevent intermittent Prisma `P2028` timeouts observed in local Docker.

## Historical Verification Executed on 25 December 2026 (`tableturn_test_w1w2_verify`)
| Check / Suite | Database / Target | Result |
|---|---|---|
| `npm run check` (`tsc --noEmit && tsc -p web/tsconfig.json --noEmit`) | Local repo | **PASS** (exit `0`) |
| `npm run build` (`tsc && tsc -p tsconfig.seed.json && vite build`) | Local repo | **PASS** (exit `0`) |
| `node --test tests/mail.test.cjs` | Mocked providers | **PASS (`3/3`)** |
| `npx prisma migrate deploy` | Temporary `/tableturn_test_w1w2_verify` | **PASS** (`8/8` migrations) |
| `npm run db:seed` (executed twice) | Temporary `/tableturn_test_w1w2_verify` | **PASS** (`2/2`, exit `0`) |
| `node --test tests/seed.test.cjs` | Temporary `/tableturn_test_w1w2_verify` | **PASS (`1/1`)** |
| `node --test tests/first-slice-e2e.cjs` (headless Edge) | Temporary `/tableturn_test_w1w2_verify` | **PASS (`1/1`)** |
| Disabled mode: `tests/slice.test.cjs`, `tests/orders.test.cjs`, `tests/auth.test.cjs` | Ephemeral server (`ENABLE_ORDER_WORKFLOWS` unset) | **PASS (`4/4`)** |
| Enabled mode: `tests/orders.test.cjs` (perimeter + full workflow) | Temporary `/tableturn_test_w1w2_verify` | **PASS (`2/2`)** |
| Temp DB cleanup | `/tableturn_test_w1w2_verify` | **PASS** (`active_conns = 0`, dropped) |
| Historical Render staging probe (`25 Dec 2026`) | `https://tableturn-staging-8nf4.onrender.com` | **PASS** — `/api/v1/health` `200`, `/api/v1/orders` `404`, `/api/v1/kitchen/tickets` `404` |

## Externally Gated Items (Preserved for Audit Trail)
- LogicVeda attendance, weekly dashboard submissions, mentor check-ins, and peer review must be completed through the authorized portal and participants.
- Current Release 1.0 status, R1–R25 matrix, 60-minute soak test, R24 workbook import report, and remaining external blockers are maintained in [release1-final-audit.md](release1-final-audit.md) and [r24-import-report.md](r24-import-report.md).
