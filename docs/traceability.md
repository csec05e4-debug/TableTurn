# Release 1.0 traceability

Source is Bowlful BRD v1.0, LV/DEL/BRD/2026-144, issued 14 December 2026, sections 7–12 and Annexure A. **Current gate (25 December 2026):** Design Document v1.3 was **not accepted / not openable**, and **First Slice and Week 2 work remain on hold** pending directly accessible design documentation and written client approval. Historical 19 December 2026 email confirmations are preserved in [decisions.md](decisions.md) (`D-39`) and do **not** override the 25 December 2026 hold. Held items remain part of Release 1.0, and this matrix is provisional until the accepted design documentation and full decision log are supplied.

Status meanings are Implemented, Partial, Held and Pending verification. Tests refer to repository files unless identified as future tests. A partial foundation does not satisfy the full BRD acceptance requirement.

| Ref | Requirement | Current implementation | Test or verification | Status |
|---|---|---|---|---|
| R1 | Individual login tied to one kitchen and role | Individual sessions and Operator/Administrator roles in src/api.ts; kitchen assignment deferred | auth.test.cjs, slice.test.cjs; future kitchen authorization tests | Partial |
| R2 | Shared brands, kitchen can stop a brand for the day | Brand and BrandBase records shared; outlet-level base availability only | slice.test.cjs; future brand-day isolation test | Partial |
| R3 | Separate companies without data mixing | Company records and linked outlets; tenant isolation held | slice.test.cjs; future cross-company 404 tests | Partial, isolation held |
| R4 | Brand dishes, prices, packaging, veg flag, bases | No dish records or menu loading | Future dish validation tests | Held |
| R5 | One station per base, shared across brands | One Veg Mini base linked to three brands; station and recipe components held | slice.test.cjs; future station mapping tests | Partial |
| R6 | Veg flag consistent with all bases | No dish classification logic | Future non-veg rejection tests | Held |
| R7 | Dish prep time for promises | No dish timing | Future promise calculation tests | Held |
| R8 | Available brand-specific guest ordering page | No guest menu or ordering | Future outlet/brand visibility tests | Held |
| R9 | Desk entry for app and phone, under 30 seconds | Order desk implementation exists in the held ordersRouter; unavailable until explicit approval | Future timed UAT; route is approval-gated | Held |
| R10 | Reject duplicate app order number per app | Duplicate-app-order validation exists in the held ordersRouter; unavailable until explicit approval | Future uniqueness tests; route is approval-gated | Held |
| R11 | Four-digit handover code | Handover-code implementation exists in the held ordersRouter; unavailable until explicit approval | Future code generation and app-code tests; route is approval-gated | Held |
| R12 | Server calculates totals | No orders or totals | Future server price and tampering tests | Held |
| R13 | Station parts grouped by base and promised time | Station-ticket implementation exists in the held ordersRouter; unavailable until explicit approval | Future grouping and ordering tests; route is approval-gated | Held |
| R14 | Parts ready independently, then order ready | Readiness workflow exists in the held ordersRouter; unavailable until explicit approval | Future state transition tests; route is approval-gated | Held |
| R15 | Amber within 5 minutes, red when late | No promised-time display | Future boundary tests | Held |
| R16 | Updates within 2 seconds and reconnect catch-up | No real-time station screens | Future latency and reconnect tests | Held |
| R17 | Packing view with prominent brand and packaging | Packing implementation exists in the held operations UI; navigation is hidden pending approval | Future packing UI and packaging UAT | Held |
| R18 | Scan/tap correct dish, reject wrong order or brand | Packing verification exists in the held ordersRouter and operations UI; unavailable pending approval | Future mismatch tests | Held |
| R19 | Correct rider code only, lock after three failures and alert lead | Rider handover and three-strike lock exist in the held ordersRouter; unavailable pending approval | Future lock and alert tests | Held |
| R20 | Record ready-to-handover time | Ready-to-handover timing exists in the held ordersRouter; unavailable pending approval | Future duration tests | Held |
| R21 | Sold-out base removes dependent dishes on all brand pages | Independent outlet Veg Mini status only | slice.test.cjs; future guest propagation tests | Partial |
| R22 | Desk list of app items to switch off manually | No menu or desk list | Future dependency-list tests | Held |
| R23 | Day summary by kitchen and brand, sales/source/late/average prep | No reporting | Future report reconciliation | Held |
| R24 | Controlled menu and base load with row report | No import or row processing | Future 40 dish and 24 base reconciliation | Held |
| R25 | Repeated load does not duplicate records | Repeatable seed for the approved subset only | seed.test.cjs; future full import repeat test | Partial |

## Acceptance criteria

| BRD §12 | Evidence and status |
|---|---|
| 1 | Held. Cross-company isolation requires approved multi-tenant design. |
| 2 | Partial. Shared base association exists. Butter chicken dishes, station tickets and packing are held. |
| 3 | Held. Dish and base classifications require approved data and validation. |
| 4 | Held. App order entry and duplicate checks are not implemented. |
| 5 | Held. Handover validation and the three-failure lock exist in the held ordersRouter but are unavailable until explicit approval; release acceptance testing remains pending. |
| 6 | Partial. Outlet base status persists independently. Guest page propagation is held. |
| 7 | Held. Promise calculation, amber and red states are not implemented. |
| 8 | Partial. Seed is repeatable. Full 40/24 import and row report are held. |
| 9 | Pending client UAT. Five dinner-rush scenarios and live presentation remain release activities. |

## Fixed API addresses, Annexure A.3

| Address | Status |
|---|---|
| POST /api/v1/auth/login | Implemented, shares handler with existing /api/v1/login; auth.test.cjs |
| GET /api/v1/outlets/{id}/menu | Held, menu loading and guest menu |
| POST /api/v1/orders | Held; router is not mounted unless `ENABLE_ORDER_WORKFLOWS=true`; Orders, Packing and Handover are also hidden from First Slice navigation |
| GET /api/v1/orders/{id} | Held; router is not mounted unless `ENABLE_ORDER_WORKFLOWS=true` |
| POST /api/v1/orders/{id}/status | Held; router is not mounted unless `ENABLE_ORDER_WORKFLOWS=true` |
| GET /api/v1/kitchen/tickets?station= | Held; router is not mounted unless `ENABLE_ORDER_WORKFLOWS=true` |
| POST /api/v1/kitchen/tickets/{id}/ready | Held; router is not mounted unless `ENABLE_ORDER_WORKFLOWS=true` |
| POST /api/v1/imports/menu | Held, controlled import and background processing |
| GET /api/v1/reports/day?outletId=&date= | Held, reporting |
| GET /api/v1/health | Implemented, server health endpoint |

## Other BRD obligations

| Area | Status |
|---|---|
| §§1–5 objectives and scope | First Slice company/outlet/base foundation implemented. Remaining order, station, packing, guest and report objectives held. App integration, online payments, delivery tracking and raw stock excluded by §5.2. |
| §6 roles | Operator and protected Administrator implemented. Shift Lead, Order Desk, Station, Packer, Head Chef and Viewer permissions held for approval. |
| §8 and Annexure B | Workbook reviewed for 40 dishes and 24 bases. Preserve raw rows, duplicates and blanks for future validation. No operational import. |
| §9 | Bag label and station slip formats reviewed, printing held. |
| §10 | Server password hashing and authorization implemented. Tablet packing, scanner, peak load, mobile guest performance and backup restore need release verification. |
| §11 | Promises, GST/app prices, veg validation, codes and cancellation reasons held. No-delete business rule respected by workspace operations. |
| §13 | Original milestones and Friday status reporting remain release obligations. See scope-and-decisions.md for current gaps. |
| §14 | One currency/time zone and at most 40 signed-in staff are BRD assumptions. Confirm against deployment and load tests. |
| §15 | Independent outlet availability confirmed in supplied instructions. Thali mappings and rider handling need source confirmation. App price rule is recorded from supplied instructions. |
| §16 | BRD acceptance signatures require client confirmation. |
| Annexure A | Approved stack in use. Redis, BullMQ and Socket.io remain held until needed. GitHub Actions and Render configuration exist. Reviewed PRs, release tag, role test logins, QR, design document, row report, release note, staff guide, scan results and demo video remain release deliverables. |
