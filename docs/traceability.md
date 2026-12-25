# Release 1.0 requirements traceability

Source: Bowlful Kitchens BRD v1.0, LV/DEL/BRD/2026-144, §§7–16 and Annexures A–B, plus the written operational clarifications recorded in `scope-and-decisions.md`. This matrix describes the repository source on `work/week1-week2-completion` at `875eda318652f90d3381bc3377acbe57bd908dac`. GitHub Actions run 51753730719 passed typecheck, build, mail tests, migration deploy, repeatable seed, expanded role-matrix E2E, order tests and Docker build. This CI result is not staging UAT or client acceptance.

Status meanings: **Implemented in source** means a corresponding code path exists; **Partial** means only part of the requirement exists or a material acceptance condition is missing; **Held / not implemented** means no sufficient implementation exists; **Pending verification** means runtime or client evidence is still required.

| Ref | Mandatory requirement | Current source evidence and gap | Status |
|---|---|---|---|
| R1 | One login per person, tied to one kitchen and one role | `src/auth.ts` provides individual sessions; platform `UserRole` is separate from company-scoped `CompanyMembership` roles and `OutletMembership` assignments. E2E covers role-specific actions; staging account setup and client role UAT remain. | Partial |
| R2 | Shared brands; a kitchen can stop a brand for the day | Brands are shared and `OutletBaseStatus` is outlet-specific for a base. There is no brand-day stop model. | Partial |
| R3 | Other food companies without data mixing | `CompanyMembership`, `OutletMembership` and `CompanyBrand` provide explicit company roles, outlet assignments and brand ownership. Company, outlet, order and station-ticket API access is scoped; two-company tests cover both directions. Expanded role-matrix CI run 51753730719 passed; full nested-resource audit and staging UAT remain pending. | Partial — tenant scope implemented; verification and full audit pending |
| R4 | Dish per brand with prices, packaging, veg flag and bases | No normalized dish/menu/price/packaging model or approved import. Order items accept caller-supplied names and values. | Held |
| R5 | Each base belongs to one station and can be shared by brands | Shared Base/BrandBase exists. Station is free text on OrderItem/StationTicket and is inferred from base name; no normalized Station or approved base-to-station mapping. | Partial |
| R6 | Non-veg base prevents dish being marked veg | No recipe/base classification model or server-side derived veg validation. Order item accepts caller-supplied `isVeg`. | Held |
| R7 | Dish prep time drives promised time | Order creation uses caller-supplied prep minutes and the longest value, but omits the BRD's additional 3-minute packing allowance and does not accept the app-provided promise for app orders. | Partial |
| R8 | Brand-specific guest ordering page shows available items | No guest menu or guest order page. | Held |
| R9 | Desk entry for app/phone orders in under 30 seconds | A manual order API and basic UI exist for DIRECT/PHONE/ZOMATO/SWIGGY, but menu-backed selection, app-supplied promise, server price calculation and timed UAT are absent. | Partial |
| R10 | Same app order number cannot be entered twice for the same app | Database unique key on source + appOrderNo and duplicate handling exist in `src/orders.ts`. Regression test in `tests/orders.test.cjs` passed in CI run 51753730719. | Implemented in source; verification pending |
| R11 | Four-digit handover code, app orders use app code | A four-digit code is generated and hashed; only a masked form is stored. App-provided handover code is not accepted, so the app-order rule is incomplete. | Partial |
| R12 | Totals calculated on server | No authoritative dish prices, taxes, quantities/pricing model or server total calculation. | Held |
| R13 | Station queue groups parts by base across brands, ordered by promise | Station tickets are created per order item and sorted by promised time. Station is free text; grouping by canonical base and validated station assignment are not established. | Partial |
| R14 | Parts become ready independently; order ready only when all parts are ready | Ticket-ready endpoint counts remaining tickets and can advance the order. The general order-status endpoint no longer permits a direct IN_KITCHEN → READY_TO_PACK transition; only the ticket-readiness transaction advances the order. Regression assertion in `tests/orders.test.cjs` passed in CI run 51753730719. | Partial — runtime verification pending |
| R15 | Amber within five minutes; red when late | `computePromise` derives on-track/due-soon/overdue states; UI renders those states. Boundary and live-refresh behavior still need verification. | Implemented in source; verification pending |
| R16 | New orders within two seconds; reconnect catches up | UI polling is 15 seconds; no Socket.io or reconnect catch-up implementation. | Held |
| R17 | Packing view shows brand, brand colour and packaging codes prominently | Packing UI displays brand identity and order details; approved brand colours and packaging codes are not loaded from authoritative menu data. | Partial |
| R18 | Packer scans/taps each dish; reject wrong order or brand | API checks order number, brand name and item membership before marking packed. Scanner integration and full client UAT are not present. | Partial |
| R19 | Correct rider code only; three wrong codes lock and alert Shift Lead | Handover API validates a hashed four-digit code and locks after three failures. No persisted Shift Lead alert/notification or approved unlock procedure exists. | Partial |
| R20 | Record ready-to-handover time | Handover endpoint records duration from readyAt to handedOverAt. Runtime verification pending. | Implemented in source; verification pending |
| R21 | Sold-out base removes dependent dishes from all brand guest pages | Outlet-level status exists for Veg Mini only. There is no dish dependency graph or guest menu. | Partial |
| R22 | Desk list of app items to switch off manually | No dependency-based order desk list. | Held |
| R23 | Day summary by kitchen and brand | No reporting endpoints or reconciliation. | Held |
| R24 | Load 40 dishes and 24 bases with row report | No controlled workbook import or row-level report. | Held |
| R25 | Repeated import creates no duplicates | Seed is repeatable for the small approved First Slice subset; full menu import idempotency is absent. | Partial |

## Acceptance criteria (BRD §12)

| Criterion | Evidence and remaining gap | Status |
|---|---|---|
| 1. Other-company user cannot see Bowlful records | Company/outlet membership and tenant-scoped API authorization are implemented; two-company isolation regression tests passed in CI run 51752088585. Full nested-resource audit and staging UAT remain. | Not met |
| 2. Shared curry base feeds two brands and packs separately | Current order/ticket/packing flow supports a basic shared-base example, but menu data, canonical base/station mapping and packaging codes are not authoritative. | Partial |
| 3. Non-veg base cannot be saved as veg | No base classification/recipe validation. | Not met |
| 4. Duplicate app order rejected | Unique source/appOrderNo constraint and duplicate response exist. | Implemented in source; verify |
| 5. Wrong handover code rejected; three attempts lock | Code validation and lock exist; Shift Lead alert/review workflow is missing. | Partial |
| 6. Sold-out gravy removes dependent dishes from all three pages | No dish dependency model or guest pages; only Veg Mini outlet status exists. | Not met |
| 7. Promise follows business rule and amber/red thresholds | Current promise calculation omits +3 packing minutes and app-provided time. | Not met |
| 8. Import twice gives 40 dishes/24 bases and row report | No import implementation. | Not met |
| 9. Client dinner-rush walkthrough passes | Client UAT has not been evidenced. | Pending client UAT |

## Fixed API addresses (Annexure A.3)

| API | Current state |
|---|---|
| POST /api/v1/auth/login | Implemented in `src/auth.ts` |
| GET /api/v1/outlets/{id}/menu | Not implemented |
| POST /api/v1/orders | Implemented as a basic manual order endpoint; menu/pricing/promise gaps remain |
| GET /api/v1/orders/{id} | Implemented; tenant-scoped by company/outlet membership |
| POST /api/v1/orders/{id}/status | Implemented; direct readiness bypass is blocked; ticket readiness advances the order |
| GET /api/v1/kitchen/tickets?station= | Implemented; scoped to assigned outlets/stations |
| POST /api/v1/kitchen/tickets/{id}/ready | Implemented; scoped to assigned outlets/stations |
| POST /api/v1/imports/menu | Not implemented |
| GET /api/v1/reports/day?outletId=&date= | Not implemented |
| GET /api/v1/health | Implemented |

## BRD §6 roles and security

Global OPERATOR/ADMIN remain platform account roles. Company-scoped BRD roles Administrator, Shift Lead, Order Desk, Station, Packer, Head Chef and Viewer now exist in `CompanyMembership`; staff can be assigned to outlets. Server-side role gates follow BRD §6 main use: Administrator, Order Desk, Station, Packer and Head Chef have only their assigned operations; Shift Lead can read assigned outlet orders and change sold-out status; Viewer has no order-list/detail or kitchen access (reports remain pending). Station-specific assignments are enforced. CI run 51753730719 passed, including Order Desk, Head Chef, Station, Packer and Administrator action tests. Shift Lead cancellation/promise-time changes, Viewer reports, full nested-resource audit, Head Chef cross-kitchen assignment confirmation, staging verification and client UAT remain open.

## Other BRD obligations and change control

The menu workbook has 40 dish rows and 24 base rows; no rows have been operationally imported. Thali base mappings, duplicate SKUs, inconsistent classifications, blank prices/packaging, station aliases and time formats require explicit reconciliation. Bag label and station slip layouts are represented in UI/source only partially; printing and client format acceptance remain pending. Android station tablet, laptop scanner, 150 orders/hour, mobile guest performance and backup restore demonstrations are not verified.

The shared Veg Mini seed and outlet-level sold-out behavior are First Slice foundations, not proof of Release 1.0 acceptance. Bowlful Fit and Combo Offers remain unapproved change requests and are excluded. D-32 remains open. Client approval and UAT must be recorded separately from code status.


## Latest role-matrix verification (25 Dec 2026)

GitHub Actions run [51753730719](https://github.com/csec05e4-debug/TableTurn/actions/runs/51753730719) passed on commit `875eda318652f90d3381bc3377acbe57bd908dac`: TypeScript check, build, mail tests, migration deploy, idempotent seed, First Slice E2E, order tests and Docker build. Expanded E2E coverage verifies Order Desk order creation without kitchen-ticket access, Head Chef ticket read without station-ready mutation, assigned Station readiness, Packer item verification and handover, and Administrator company/outlet/station management. This remains automated CI evidence only; it is not staging UAT or client acceptance.