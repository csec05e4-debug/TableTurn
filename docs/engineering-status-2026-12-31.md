# TableTurn Release 1.0 — Engineering Status
**Status date:** 31 December 2026  
**Repository:** https://github.com/csec05e4-debug/TableTurn  
**Release branch:** `release1/brd-completion`  
**Verified baseline commit:** `e7dc5c2bb18bf837d6a810f5216e079c3ed7b3b6`  
**Primary review:** [PR #4](https://github.com/csec05e4-debug/TableTurn/pull/4) (`open`, `draft: true`, `mergeable_state: clean`)

> This is an engineering evidence snapshot, not client acceptance, a production release, or permission to deploy.

## Verified engineering evidence
- **Contradiction resolved:** Prior "waiting for `task-3427`" messages were intermediate progress updates before completion; `task-3427` subsequently finished with `exit 0` (`npm run check`, `npm run build` `1.34s`, `8/8 PASS`, `0 FAIL` on `tests/mail.test.cjs`, `tests/queue.test.cjs`, and `tests/release1-workstreams.test.cjs`).
- **GitHub Actions CI on `e7dc5c2`:** Run [#344](https://github.com/csec05e4-debug/TableTurn/actions/runs/52965751329) (`push`) and Run [#345](https://github.com/csec05e4-debug/TableTurn/actions/runs/52965758338) (`pull_request`) both completed **`success`** across all 18 steps (live `postgres:16-alpine` + `redis:7-alpine`, migration deploy, double seed, E2E, Dinner-Rush UAT, security integration, weekly tasks, Release 1 workstreams, and Docker build).
- **Held R24 menu rows blocked:** `src/importProcessor.ts` assigns `approved: status === "VALID"` (lines 79, 121) and `commitMenuImportBatch` skips every row where `row.status !== "VALID" || !row.approved` (line 208). All `22` `WARNING`/`ERROR` dish rows are safely blocked from production `Dish` inserts until corrected by the client.
- **OTP technical safeguards verified (without claiming inbox proof):** `src/auth.ts` enforces HMAC-SHA256 `codeHash` + `timingSafeEqual`, `expiresAt`, `15-min` send window (`sendCount >= 5` cap + cooldown), `attempts >= 5` lock with `SELECT ... FOR UPDATE` row locking on `EmailChallenge`, and single-use challenge consumption/reset-token hashing.
- **16 staff slots unassigned:** `prisma/seed.ts` creates only an env-configured bootstrap `ADMIN` when no `ADMIN` exists; zero Bowlful Kitchens staff accounts are fabricated or assigned.
- **Excluded scope absent:** Zero codebase matches in `prisma/schema.prisma`, `src/*.ts`, or `web/src/*.tsx` for `bowlfulFit`, `comboOffer`, `CR-001`, `dailyLimit`, `maxOrders`, or `remainingQty`.
- **D-32 accepted:** Accepted by Ananya Rao on 26 December 2026; not an outstanding client decision.

## Staging deployment & database compatibility
- **Live Render staging health (`2026-12-31T12:43:46Z`):** `HTTP 200` — `{"status":"ok","service":"tableturn-api","orderWorkflowsEnabled":true,"queue":{"configured":true,"connected":true,"queueName":"tableturn-ops"}}`.
- **Deployed commit mismatch:** Staging remains on older commit `49404328fadd2f09a059c33071e2e6f1da612255`, behind `e7dc5c2` (not re-deployed).
- **Additive migration pending on staging:** `prisma/migrations/20261229120000_closed_days_and_happy_hour/migration.sql` is purely additive (adds `ClosedDaySnapshot`, `ClosedDayAdjustment`, `HappyHourRule`, and 3 defaulted/nullable `Order` columns; zero drops/renames) and already passed `npm run db:deploy` in CI `#344`/`#345`.
- **Render DB expiry:** Free-tier PostgreSQL `tableturn-db` expires `2027-01-21`.

## External acceptance and release gates
| Gate | Current evidence | Required closure |
|---|---|---|
| R24 menu workbook | `22` dish rows held & blocked by `importProcessor.ts` | Client-approved corrected workbook; then import and verify |
| Staff access | `16` existing local users preserved; zero guessed client mappings | Official 16-person roster with role, outlet, and station |
| Reporting | Code + closed-day snapshots verified in CI; timezone (`UTC`/`IST`) and cancelled-order rules unconfirmed | Written client rules, then configure and verify |
| Dinner-Rush UAT | Automated 5-scenario test passes in CI | Human execution and client sign-off for all 5 scenarios |
| Printing | Bag labels and station slips implemented | Physical printer test and sign-off |
| Email OTP | Technical safeguards & unit/E2E tests pass | Separate recipient-inbox proof for registration and password-reset OTP |
| Staging rollout | Healthy (`200 OK`, Redis connected) on older `4940432` | Approved deploy of current head + `tableturn-db` upgrade plan |
| Release | PR #4 remains Draft, open, and unmerged | Client acceptance and explicit release approval |

## Current conclusion
**Engineering CI and local checks are green on `e7dc5c2`. Full client acceptance and production go-live are NOT yet achieved** pending the external gates above.
