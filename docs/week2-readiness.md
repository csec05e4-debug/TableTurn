# TableTurn — Week 2 implementation status

**Team:** LogicVeda Team 14  
**Project:** TableTurn — Bowlful Kitchens Pvt. Ltd.  
**Working branch:** `work/week1-week2-completion`

## Week 2 objective

Model companies, outlets, stations and staff roles; enforce company isolation on every request; return 404 when a user requests another company's record; and provide automated cross-company authorization tests.

## Verified source gaps

| Area | Current source | Required work |
|---|---|---|
| Company membership | `CompanyMembership` links a user to a company with a BRD staff role; company creation grants the creator Administrator | Runtime isolation tests and existing-account onboarding remain required |
| Outlet assignment | `OutletMembership` explicitly assigns users to outlets; company Administrators can access all outlets in their company | Runtime tests must prove assignments cannot be widened by request input |
| Tenant isolation | Company/outlet endpoints query globally | Scope every tenant-owned read, write, nested relation and lookup |
| Cross-company 404 | Company, outlet, order and station-ticket lookups use membership-scoped queries | Automated two-company regression tests added; CI result pending |
| Orders and tickets | All order and ticket queries are global | Scope order/ticket reads and mutations through authorized outlet/station membership |
| Stations | Normalized `Station` directory is managed per outlet; company admins/shift leads can create stations; station staff receive explicit station assignments; ticket list and ready mutation are restricted to assigned station names and outlets | Legacy ticket records retain their string station field; mapping legacy records and approved base-to-station rules remain a client/data decision |
| Staff roles | Company-scoped Administrator, Shift Lead, Order Desk, Station, Packer, Head Chef and Viewer enum; server-side role checks on order creation, station readiness, packing and handover | Complete role-by-role read/write matrix and Head Chef cross-kitchen decision remain open |
| Tests | Existing tests cover a single workspace/order workflow | Add two-company isolation, outlet assignment, station assignment and full role-matrix tests |

## BRD §6 role boundaries implemented in the API

| BRD role | API access currently enforced | Remaining |
|---|---|---|
| Administrator | Company/outlet setup, staff assignment, orders, station tickets, sold-out, packing and handover | Menu/price administration and complete operational UI |
| Shift Lead | Outlet sold-out changes | Cancellations and promised-time changes are not implemented |
| Order Desk | Read assigned outlet orders; create app/phone/direct orders and allowed initial order status | Menu-backed order entry, app-provided promise time and server-calculated totals |
| Station | Read and mark ready only assigned station tickets in assigned outlets | Complete base grouping and live updates |
| Packer | Read assigned outlet orders; verify/pack items and hand over with code | Packaging-code master data and final label/print acceptance |
| Head Chef | Read assigned outlet orders and station tickets | Cross-kitchen access remains explicit assignment only until client confirms the design |
| Viewer | No order or kitchen mutation endpoints | Reports-only read model is not implemented; do not grant order access as a substitute |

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

**Partially implemented; not complete.** Additive membership/station schema, company and outlet assignment APIs, scoped company/outlet/order/ticket access, server-side action-role checks and two-company/Viewer regression assertions have been added. Station-specific membership enforcement and station-ticket filtering are now implemented. The role boundaries now follow BRD §6 main use, but Shift Lead cancellation/promise-change actions and Viewer reports are not implemented. Full nested-resource audit, latest-commit CI confirmation and client UAT remain open. The docs-only branch must not be submitted as completed Week 2 implementation.

## Release boundary

No merge to `main`, Render deployment or client approval is implied. The approved Design Document v1.2 / complete decision log and outstanding operational decisions remain separate client dependencies. Bowlful Fit and Combo Offers remain excluded.
