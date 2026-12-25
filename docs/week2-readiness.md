# TableTurn — Week 2 implementation status

**Team:** LogicVeda Team 14  
**Project:** TableTurn — Bowlful Kitchens Pvt. Ltd.  
**Working branch:** `work/week1-week2-completion`

## Week 2 objective

Model companies, outlets, stations and staff roles; enforce company isolation on every request; return 404 when a user requests another company's record; and provide automated cross-company authorization tests.

## Verified source gaps

| Area | Current source | Required work |
|---|---|---|
| Company membership | User has no company membership relation | Add explicit user-company membership with a company-scoped role |
| Outlet assignment | User has no outlet assignment | Assign staff to one or more outlets; constrain each request to those assignments |
| Tenant isolation | Company/outlet endpoints query globally | Scope every tenant-owned read, write, nested relation and lookup |
| Cross-company 404 | ID routes use global findUnique | Use scoped lookups and return indistinguishable 404 for absent/unauthorized records |
| Orders and tickets | All order and ticket queries are global | Scope order/ticket reads and mutations through authorized outlet/station membership |
| Stations | Station is a free-text field | Normalize station records and use an approved base-to-station mapping |
| Staff roles | Only global OPERATOR/ADMIN exist | Implement BRD §6 roles with server-side permission checks; never trust a role supplied by the browser |
| Tests | Existing tests cover a single workspace/order workflow | Add two-company isolation, outlet assignment, station assignment and full role-matrix tests |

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
4. Company A cannot list, read, create, update or mutate Company B's outlets, orders, stations or tickets.
5. Staff can access only explicitly assigned outlets/stations.
6. Administrator, Shift Lead, Order Desk, Station, Packer, Head Chef and Viewer permissions are tested against an explicit matrix.
7. Attempts to supply a different role in request JSON do not change authorization.
8. Cross-company IDs return 404 without leaking record existence.
9. `npm run check`, `npm run build`, isolated integration tests and CI pass.
10. Staging verification and client UAT are recorded separately.

## Current completion status

**Not implemented.** This branch contains evidence documentation and a narrow correction preventing the general order-status endpoint from bypassing station-ticket readiness. No membership schema, normalized station model, tenant authorization, staff-role matrix or cross-company tests have been added. The docs-only branch must not be submitted as completed Week 2 implementation.

## Release boundary

No merge to `main`, Render deployment or client approval is implied. The approved Design Document v1.2 / complete decision log and outstanding operational decisions remain separate client dependencies. Bowlful Fit and Combo Offers remain excluded.
