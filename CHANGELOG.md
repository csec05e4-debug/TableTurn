# Changelog

## Release 1.0.0 — Candidate (`release1/brd-completion`, pending client acceptance gates)

> **Tag status:** Official `v1.0.0` Git tag is **intentionally held** until client decisions, official staff roster, and human UAT gates are closed.

### Added
- **Station-scoped real-time kitchen screens & reconnect recovery (`R13`, `R16`):** `socket.io-client` in `OrdersPage`, company+station room targeting in `src/realtime.ts`, `station:subscribe` permission pinning, `sync:ready` sequence cursor, authoritative deduplicated re-fetch, station filter dropdown, and `< 2s` integration verification (`tests/weekly-tasks.test.cjs`).
- **Concurrency-safe outlet-wide shared-base sold-out locking (`R21`):** `PUT /outlets/:id/bases/:baseId/status` and transactional `INSERT ... ON CONFLICT DO NOTHING` + `SELECT ... FOR UPDATE` locks across all referenced shared bases (`DishBase` + explicit `baseName`) and linked brands.
- **BullMQ background menu-import processor (`R24`, `R25`):** `src/importProcessor.ts`, `menu.import.stage` & `menu.import.commit` jobs in `src/queue.ts` (`202 Accepted` when Redis connected, safe sync `201`/`200` fallback when unavailable, `FAILED` transition on exhausted retries, `FOR UPDATE` + `skipDuplicates` idempotency).
- **Daily summary & immutable closed-day workflow (`Workstream 2`):** `ClosedDaySnapshot` & `ClosedDayAdjustment` additive migration (`20261229120000_closed_days_and_happy_hour`), outlet/group summaries, configurable timezone (`UTC` default until client confirms), cancelled-order count, concurrent-safe closing (`409`), and separate audited adjustments.
- **App-provided handover code support (`Workstream 3`):** `POST /orders` accepts optional 4-digit `handoverCode` on `ZOMATO`/`SWIGGY` orders (validated, HMAC-SHA256 hashed, masked as `••xx`).
- **Configurable Happy Hour capability (`Workstream 4`, disabled by default):** `HappyHourRule` additive model, `src/happyHour.ts` non-stacking server-side evaluator, `ADMIN`-only config API defaulting `active: false`, gated behind `ENABLE_HAPPY_HOUR=true`.
- **Printable bag labels & station slips (`§9`):** `Print labels` (`PackingPage`) and `Print slips` (`OrdersPage`) with `@media print` styles.
- **Live Redis CI verification:** `.github/workflows/first-slice.yml` runs `redis:7-alpine` + `postgres:16-alpine` for `queue.test.cjs`, `weekly-tasks.test.cjs`, and `release1-workstreams.test.cjs`.

### Security & Reliability
- Multi-tenant `404` isolation across companies, outlets, stations, imports, reports, closed days, and Happy Hour rules.
- `npm audit --omit=dev --audit-level=high`: `0` direct runtime vulnerabilities; `4` transitive advisories inside `prisma@6.19.0` CLI (`deepmerge-ts`, `effect`) require breaking upgrade `prisma@8.0.1` (deferred).

### Pending Client Gates (Not Yet Activated / Held)
- `22` unresolved R24 menu rows, systemic `VEG/NV` & `LIVE` conflicts (`BO110`, `DE133`, `DE140`).
- Official Bowlful Kitchens staff roster (`0/16` local accounts are client staff).
- Daily-report timezone (`IST` vs `UTC`), cancelled-order counting rule, and numeric daily-limit semantics.
- Happy Hour approved schedule, eligible dishes, and discount values (`ENABLE_HAPPY_HOUR` kept disabled).
- Human UAT: OTP inbox receipt, real kitchen-screen/reconnect test, thermal printer test, and 5 Dinner-Rush scenarios.
- Deferred outside Release 1.0: **Bowlful Fit (`D-40`–`D-42`)** and **Combo Offers (`CR-001`)**.
