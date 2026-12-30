# TableTurn 32-Requirement Release 1.0 Audit

**Branch:** `release1/brd-completion`  
**Audit date:** 2026-12-30 (documentation reconciliation)  
**Repository:** `https://github.com/csec05e4-debug/TableTurn.git`  
**Latest implementation CI evidence:** code commit `72389ee640adf6c5447e32e4b37f2d6aad11ed60` — GitHub Actions run **#325** (`pull_request`) completed **SUCCESS**. Subsequent commits update documentation only; no claim is made that those documentation commits were re-tested by run #325. The current branch head after the traceability and audit-document updates is recorded by GitHub separately; verify the PR head before merge.

**Status legend:**
- **VERIFIED COMPLETE** — Implemented and backed by executed tests/runtime checks.
- **FIXED AND VERIFIED** — Defect identified during audit, fixed, and re-verified.
- **PARTIAL** — Implemented and partially verified, with documented external/environmental limitation.
- **BLOCKED BY CLIENT** — Cannot be completed without authoritative client data or approval (no guessing).
- **DEFERRED BY CLIENT** — Explicitly outside January Release 1.0 scope.

---

## Complete 32-Item Matrix

| # | Requirement / Area | Status | Evidence / Key Files | Notes / Remaining Action |
|---:|---|---|---|---|
| 1 | **R1** — Individual login, kitchen assignment & RBAC (8 roles) | **VERIFIED COMPLETE** | `src/auth.ts`, `src/permissions.ts`, `tests/auth.test.cjs`, `tests/release1.test.cjs` | `401` unauth, `403` wrong role; 16 existing user mappings held separately (#28). |
| 2 | **R2** — Shared brands & kitchen-specific daily switch-off | **VERIFIED COMPLETE** | `src/catalog.ts` (`PUT /outlets/:id/brands/:brandName/status`), `tests/release1.test.cjs` | Stopped brand rejects new orders (`409`) and hides on guest menu. |
| 3 | **R3** — Multi-company & outlet tenant isolation | **FIXED AND VERIFIED** | `src/permissions.ts`, `src/api.ts`, `src/orders.ts`, `src/catalog.ts`, `src/reports.ts` | Cross-company/outlet returns `404`; legacy `companyId = null` fails closed (`[]`/`404`) when 2+ companies exist. |
| 4 | **R4** — Dish catalog (site/app prices, packaging, veg/NV, bases) | **VERIFIED COMPLETE** | `src/catalog.ts` (`POST /dishes`), `prisma/schema.prisma`, `tests/release1.test.cjs` | Higher-app-price rule applied & flagged (`appPriceConflict: true`). |
| 5 | **R5** — Shared bases assigned to canonical station without duplicates | **VERIFIED COMPLETE** | `src/catalog.ts` (`/stations`), `Base` unique `name`, `tests/seed.test.cjs` | `Veg Mini` stored once and linked to all 3 brands. |
| 6 | **R6** — Veg/non-veg validation against all bases | **VERIFIED COMPLETE** | `src/catalog.ts` (`POST /dishes`), `tests/release1.test.cjs` | Veg dish linked to non-veg base rejected (`400`). |
| 7 | **R7** — Dish prep time & promised-time calculation | **VERIFIED COMPLETE** | `src/orders.ts` (`POST /orders`), `tests/release1.test.cjs` | `DIRECT`/`PHONE` adds `+3` min buffer; `ZOMATO`/`SWIGGY` honors `appPromisedAt`. |
| 8 | **R8** — Guest-facing menu page for each brand | **VERIFIED COMPLETE** | `src/api.ts` (`GET /public/outlets/:id/menu`), `web/src/release1.tsx` | Verified in `tests/release1.test.cjs` + headless Chrome CDP (`0` console/network errors). |
| 9 | **R9** — Order Desk entry within 30 seconds | **VERIFIED COMPLETE** | `src/orders.ts`, `verify_r9_r13_load.cjs` (`43ms` vs `30,000ms` target) | API latency verified; full operator UX timing not separately benchmarked in browser. |
| 10 | **R10** — Duplicate app order prevention (incl. concurrent) | **VERIFIED COMPLETE** | `Order @@unique([source, appOrderNo])`, `tests/orders.test.cjs`, `verify_extra.cjs` | Concurrent `Promise.all` yields `[201, 409]`. |
| 11 | **R11** — Four-digit rider handover code (hashed at rest) | **VERIFIED COMPLETE** | `src/orders.ts`, `tests/orders.test.cjs` | Returned once, HMAC-SHA256 hashed at rest, masked `••xx`. |
| 12 | **R12** — Server-side price & total calculations | **VERIFIED COMPLETE** | `src/orders.ts` (`POST /orders`), `tests/release1.test.cjs` | Tampered client totals/prices ignored. |
| 13 | **R13** — Station queues grouped by shared base & promised time | **VERIFIED COMPLETE** | `src/orders.ts` (`GET /kitchen/tickets`), `verify_r9_r13_load.cjs` | Verified `["R13-10", "R13-20", "R13-30"]` across Bowlful, WrapStreet, Desi Dabba. |
| 14 | **R14** — Packing only after every required part is ready | **VERIFIED COMPLETE** | `src/orders.ts` (`POST /kitchen/tickets/:id/ready`), `verify_extra.cjs` | Stays `IN_KITCHEN` until `remainingTickets === 0`. |
| 15 | **R15** — Amber warning at 5 min & red when overdue | **VERIFIED COMPLETE** | `src/orders.ts` (`computePromise`), `verify_extra.cjs` | Returns `due-soon` (≤5 min) and `overdue` (<0 min). |
| 16 | **R16** — New orders `< 2s` & reconnect sync catch-up | **VERIFIED COMPLETE** | `src/realtime.ts`, `verify_extra.cjs` (`153ms` delivery, `sync:ready`) | Company B isolated from Company A rooms. |
| 17 | **R17** — Packing label includes brand & packaging code | **VERIFIED COMPLETE** | `src/orders.ts` (`serializeOrder().label`), `tests/orders.test.cjs` | Real workbook blank packaging codes tracked under R24 (#24). |
| 18 | **R18** — Packer validates order, dish, brand & packaging | **VERIFIED COMPLETE** | `src/orders.ts` (`POST /orders/:id/pack-item`), `tests/orders.test.cjs` | Wrong order number / wrong brand rejected (`400`). |
| 19 | **R19** — Handover verification, 3rd-wrong lock & Shift Lead alert | **FIXED AND VERIFIED** | `src/orders.ts`, `src/realtime.ts`, `tests/release1.test.cjs` | Persists `HANDOVER_LOCKED` `OrderAuditEvent`, returns `423`, emits only to scoped `shift-lead:*` room. **BRD R19 requires lock + Shift Lead alert only**; a 3-strike unlock workflow is **not** a missing BRD requirement. |
| 20 | **R20** — Ready-to-handover duration reporting | **VERIFIED COMPLETE** | `src/orders.ts`, `src/reports.ts`, `tests/orders.test.cjs` | Computed from `readyAt` to `handedOverAt`. |
| 21 | **R21** — Sold-out shared base removes linked dishes at that outlet | **VERIFIED COMPLETE** | `src/api.ts`, `src/catalog.ts`, `tests/release1.test.cjs` | HSR sold-out does not affect Whitefield. |
| 22 | **R22** — Manual app switch-off list | **VERIFIED COMPLETE** | `src/catalog.ts` (`GET /outlets/:id/switch-off-list`), `tests/release1.test.cjs` | Lists sold-out bases, stopped brands & dependent dishes. |
| 23 | **R23** — Day report by kitchen and brand | **VERIFIED COMPLETE** | `src/reports.ts` (`GET /reports/day`), `tests/release1.test.cjs` | Reconciles `totalOrders=3`, `totalSalesPaise=51300`. |
| 24 | **R24** — Import 40 dishes & 24 bases with row-level results | **BLOCKED BY CLIENT** | `src/imports.ts`, `docs/r24-import-report.md`, `docs/client-blockers.md` | `64` staged → `41 VALID` (`18` dishes + `23` bases + seeded `Veg Mini`), `9 WARNING`, `14 ERROR`. `22` dish rows held for client resolution; `Kadai masala` excluded (`D-40`). |
| 25 | **R25** — Idempotent re-import (no duplicates) | **VERIFIED COMPLETE** | `src/imports.ts`, `docs/r24-import-report.md` | Re-commit imported `0`; full workbook re-import left `18 → 18` dishes, `24 → 24` bases (`0` duplicates). |
| 26 | **D-32** — Redis/BullMQ 15m & 30m reminder recovery & policy | **VERIFIED COMPLETE** | `src/queue.ts`, `verify_d32_recovery.cjs`, `tests/queue.test.cjs` | **CLIENT ACCEPTED (26 Dec 2026, 7:50 PM — Ananya Rao):** timer start/stop and four Shift Lead outcomes accepted. Technical DB-idempotent `OrderAuditEvent` recovery verified across Redis outages; never auto-executes order actions. Removed from pending client blockers. |
| 27 | **Order Cancellation** — Mandatory note, RBAC, audit trail | **FIXED AND VERIFIED** | `src/orders.ts` (`POST /orders/:id/cancel`), `tests/release1.test.cjs` | `note >= 3` chars, `SHIFT_LEAD`/`ADMIN`, tenant `404`, no `DELETE /orders/:id`. |
| 28 | **16 Existing Users** — Company/outlet/station/role mapping | **BLOCKED BY CLIENT** | `docs/client-blockers.md`, `docs/data-preservation-report.md` | 16 users preserved untouched; no guessed mappings applied. |
| 29 | **Email Sender Name** — `TableTurn Team <...>` & delivery | **PARTIAL** | `src/mail.ts`, `tests/mail.test.cjs` (3/3), Render `POST /api/v1/register` `HTTP 202` | MIME sender unit-verified; live Render returned `202` with zero Gmail API errors. Final recipient inbox check pending (address redacted). |
| 30 | **Stack, Docker, CI, Load & Backup/Restore** | **VERIFIED COMPLETE** | `Dockerfile`, `compose.yaml`, `.github/workflows/first-slice.yml`, `render.yaml`, `soak_v3.cjs` | Full 60-min soak `151/151`, `0` errors (`p50: 84ms`, `p95: 4,260ms` @ 312s spikes); 21-table `pg_dump`/restore parity; previously live Render staging deployment with Redis `tableturn-redis`; current live deployment is still commit `4940432` and the latest branch head has not yet been verified live. |
| 31 | **Dish Image Assets (18 confirmed `IMPORTED` SKUs)** | **PARTIAL** | `web/src/dishImages.ts`, `web/public/images/dishes/`, `docs/menu-image-mapping.md` | `15/18` committed & wired (`1344×756` JPEG, **non-4K** — includes `WR120`, `DE131`, `WR122`); `BO110` & `DE133` held pending Veg/NV confirmation; `DE140` conditional (`LIVE=N`); `0` images on 22 unresolved rows. |
| 32 | **Bowlful Fit (`D-40` / `D-41` / `D-42`) & Combo Offers (`CR-001`)** | **DEFERRED BY CLIENT** | `docs/d41-and-bowlful-fit-reply.md`, `docs/optional-enhancements.md` | Kept strictly **separate from January Release 1.0**. `D-40` Kadai masala excluded; `D-41` nominations/approval tracked separately; `D-42` outside January Release 1.0. |

---

> **Reconciliation Note — `D-32`, BRD §15 & `R19` (27 Dec 2026):**  
> - **`D-32` (`CLIENT ACCEPTED`):** Timer start/stop and the four Shift Lead outcomes are marked **CLIENT ACCEPTED** per **Ananya Rao's 26 December 2026, 7:50 PM message** (supplied in project reconciliation; original `.eml` archive is not committed in `docs/source/`). Removed from pending client blockers.  
> - **BRD `R19` scope:** Requires **3rd-wrong handover lock + Shift Lead alert** only; a 3-strike unlock procedure is **not** a missing BRD requirement.  
> - **BRD §15 (four open points):** Reconciled as **answered** across client messages (with exact raw message archives held externally outside `docs/source/`).  
> - **Genuine pending Release 1.0 client data ONLY:** `22` unresolved R24 menu rows, `BO110` Veg/Non-Veg classification, and `16` staff assignments.  
> - **Separate from January Release 1.0:** Bowlful Fit, `D-40`, `D-41`, `D-42`, and Combo Offers (`CR-001`).

> **Approval Status of `Orders`, `Packing`, and `Handover` (Safety Gate Intact):**  
> - **In Release 1.0 BRD?** **YES** — `Bowlful BRD v1.0, LV/DEL/BRD/2026-144` (14 December 2026), R9–R20 (`docs/traceability.md` lines 17–28).  
> - **Runtime safety gate:** `src/api.ts` returns `404` when `ENABLE_ORDER_WORKFLOWS !== "true"`, and `web/src/main.tsx` exposes `Orders`, `Packing`, and `Handover` in the sidebar **only** when `/api/v1/health` reports `orderWorkflowsEnabled: true`. Render/production settings remain untouched.

## Summary Totals (32 Items)

- **VERIFIED COMPLETE:** **24** (#1, #2, #4, #5, #6, #7, #8, #9, #10, #11, #12, #13, #14, #15, #16, #17, #18, #20, #21, #22, #23, #25, #26, #30)
- **FIXED AND VERIFIED:** **3** (#3, #19, #27)
- **PARTIAL:** **2** (#29, #31)
- **BLOCKED BY CLIENT:** **2** (#24, #28)
- **DEFERRED BY CLIENT:** **1** (#32)
- **Total:** `24 + 3 + 2 + 2 + 1 = 32`
