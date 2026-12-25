# TableTurn — Week 2 implementation status

**Team:** LogicVeda Team 14  
**Project:** TableTurn — Bowlful Kitchens Pvt. Ltd.  
**Working branch:** `work/week1-week2-completion`

**Client clarification register:** [25 December clarification tracker](client-clarification-tracker-2026-12-25.md) — four requested responses, five recorded assumptions, and release/import blockers. Unanswered items remain open and are not treated as approval.

## Week 2 objective

Model companies, outlets, stations and staff roles; enforce company isolation on every request; return 404 when a user requests another company's record; and provide automated cross-company authorization tests.

## Verified source gaps

| Area | Current source | Remaining |
|---|---|---|
| Company membership | `CompanyMembership` links a user to a company with one BRD role; company creator becomes Administrator | Existing Bowlful accounts need explicit membership assignment; no automatic grant to every old Operator |
| Outlet assignment | `OutletMembership` assigns staff to outlets; company Administrators can access all company outlets | The two-company regression suite passed in CI run `51752088585` on commit `860d48781a798f398eae2096aa7a8888883966eb` |
| Brand ownership | `CompanyBrand` scopes a brand to a company; orders reject brands not linked to the outlet's company; the Bowlful shared base endpoint requires a company membership linked to the Bowlful brand | Company-specific brand/menu administration and full data model remain incomplete |
| Tenant isolation | Company, outlet, order, station-ticket, and brand access are scoped to company/outlet membership; unauthorized record IDs return 404 | Complete audit of every nested relation and any future menu/report endpoints |
| Stations | Normalized per-outlet `Station` directory, administrator station creation, station memberships; Station role ticket reads/readiness are restricted to assigned station names and outlets | Legacy ticket station remains a text field; approved base-to-station mapping and migration of legacy tickets remain open |
| Staff roles | BRD roles are company-scoped; route permissions are checked against the role and outlet of the target resource | Shift Lead cancellation/promised-time changes and Viewer reports are not implemented; Head Chef remains explicit outlet assignment pending client confirmation |
| Tests | Two-company tests cover company/outlet/order/ticket 404s in both directions, Station role ticket filtering, and action denials | Viewer order denial, Shift Lead order visibility and Station assigned-directory access are covered by regression assertions; remaining role matrix, nested-resource audit and client UAT remain open |

## BRD §6 role boundaries implemented in the API

| BRD role | API access currently enforced | Remaining |
|---|---|---|
| Administrator | Company/outlet setup, staff assignment, orders, station tickets, sold-out, packing and handover | Menu/price administration and complete operational UI |
| Shift Lead | Read assigned outlet orders; change outlet sold-out status | Cancellation and promised-time change mutations are held pending D-10/client actor and cutoff decisions |
| Order Desk | Read assigned outlet orders; create app/phone/direct orders and allowed initial order status | Menu-backed order entry, app-provided promise time and server-calculated totals |
| Station | Read and mark ready only assigned station tickets in assigned outlets | Complete base grouping and live updates |
| Packer | Read assigned outlet orders; verify/pack items and hand over with code | Packaging-code master data and final label/print acceptance |
| Head Chef | Read assigned outlet orders and station tickets | Cross-kitchen access remains explicit assignment only until client confirms the design |
| Viewer | No order-detail, order-list or kitchen endpoints | Reports-only read model is not implemented; no order access is granted as a substitute |

Role checks are evaluated against the company membership and outlet assignment for the specific resource. A platform role in another company does not grant privileges in this company. Client confirmation of any permission beyond the BRD's stated main use is still required.

## Safe migration requirements

- Additive migrations only. Preserve all existing Company, Outlet, User, Order, OrderItem, StationTicket, Brand, Base, availability and session records.
- Do not automatically grant existing operators access to a company or outlet. Membership must be explicitly assigned by an authorized administrator.
- Keep platform ADMIN separate from tenant staff roles.
- Backfill station rows only from existing ticket station strings and their owning outlet; do not infer new workbook aliases.
- Do not delete, truncate, reset or reseed operational data.
- A tenant-owned ID lookup must return 404 for both missing and unauthorized records.
- The unresolved Head Chef cross-kitchen access decision must remain configurable/blocked rather than assumed.

## Completion gates

1. Prisma schema and additive upgrade migration agree.
2. Fresh database migration and upgrade migration both pass.
3. Existing IDs and row counts remain unchanged.
4. Company A cannot list, read, create, update or mutate Company B's outlets, orders, stations or tickets; the new test currently covers company/outlet read isolation and Viewer order-create denial.
5. Staff can access only explicitly assigned outlets/stations.
6. Administrator, Shift Lead, Order Desk, Station, Packer, Head Chef and Viewer permissions are tested against an explicit matrix.
7. Attempts to supply a different role in request JSON do not change authorization.
8. Cross-company IDs return 404 without leaking record existence.
9. `npm run check`, `npm run build`, isolated integration tests and CI pass.
10. Staging verification and client UAT are recorded separately.

## Current completion status

**Partially implemented; not complete.** Additive membership/station schema, company and outlet assignment APIs, scoped company/outlet/order/ticket access, server-side action-role checks and two-company/Viewer regression assertions have been added. Station-specific membership enforcement and station-ticket filtering are now implemented. The role boundaries now follow BRD §6 main use, but Shift Lead cancellation/promise-change actions and Viewer reports are not implemented. GitHub Actions run `51752088585` on commit `860d48781a798f398eae2096aa7a8888883966eb` passed typecheck, build, mail tests, migration deploy, idempotent seed, First Slice E2E, order tests and Docker build. The current branch includes partial Week 2 source implementation; full role matrix, nested-resource audit, client UAT and remaining Release 1.0 requirements remain open.

## Release boundary

No merge to `main`, Render deployment or client approval is implied. The approved Design Document v1.2 / complete decision log and outstanding operational decisions remain separate client dependencies. Bowlful Fit and Combo Offers remain excluded.


## Latest role-matrix verification (25 Dec 2026)

GitHub Actions run [51753730719](https://github.com/csec05e4-debug/TableTurn/actions/runs/51753730719) passed on commit `875eda318652f90d3381bc3377acbe57bd908dac`: TypeScript check, build, mail tests, migration deploy, idempotent seed, First Slice E2E, order tests and Docker build. Expanded E2E coverage verifies Order Desk order creation without kitchen-ticket access, Head Chef ticket read without station-ready mutation, assigned Station readiness, Packer item verification and handover, and Administrator company/outlet/station management. This remains automated CI evidence only; it is not staging UAT or client acceptance.