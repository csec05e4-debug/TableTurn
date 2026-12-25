# TableTurn — Week 1 Evidence & Design Readiness Pack

**Project:** TableTurn Phase 1: Ordering and Kitchen Core  
**Client:** Bowlful Kitchens Pvt. Ltd.  
**Team:** LogicVeda Team 14  
**Prepared:** 25 December 2026  
**Purpose:** Consolidate Week 1 discovery, client clarification, design evidence, data model, import approach, measurable targets, risks, and approval boundaries.

> **Status discipline:** This pack is an evidence and readiness document. It does not claim that the full Release 1.0 is approved, that the menu has been imported, or that client UAT has passed. The LogicVeda project dashboard records the design as approved on 19 December 2026. The written approval is limited to the First Slice; the client separately held menu loading, order creation, and multi-tenant development pending further written approval.

## 1. Week 1 outcomes and evidence

| Week 1 outcome | Evidence currently available | Status |
|---|---|---|
| Understand the client problem and BRD | Bowlful BRD v1.0, §§1–16 and Annexures A–B reviewed; project rule recorded below | Evidence present |
| Establish team and repository | Team 14; repository `csec05e4-debug/TableTurn`; mentor Shaurya Pandey | Evidence present |
| Identify unclear requirements | Client clarification thread dated 18–19 December; open decisions recorded in D-01–D-39 source log | Evidence present |
| Send questions and receive answers | Ananya's six design-feedback points and Team 14's written responses in the client thread | Evidence present |
| Prepare design for review | Design Document v1.2 and Decision & Assumption Log are referenced by the client thread/dashboard; readable approved source copy must remain attached to the submission | Verify attachment in LogicVeda |
| Obtain client approval before expanding scope | LogicVeda dashboard says “Design approved — Approved”; Ananya's 19 December reply says “Approved”; approval is for First Slice only | First Slice approved; wider scope held |

## 2. Client problem and operating rule

One kitchen prepares food for three brands: Bowlful, WrapStreet, and Desi Dabba. A shared preparation/base must be cooked once at its assigned station, while the finished order is packed and labelled with the brand the guest ordered. Every order has a promised ready time. A rider receives the bag only after successful handover-code verification.

## 3. Requirements confirmed by the client

| Requirement | Client-confirmed rule | Design treatment |
|---|---|---|
| Shared thali base | Veg Mini base stored once and linked to Bowlful, WrapStreet, and Desi Dabba; no per-brand recipe copies | One Base record + BrandBase links |
| Outlet availability | Sold-out state is independent per outlet; HSR being sold out must not automatically stop Whitefield | OutletBaseStatus keyed by outlet and base |
| Late rider | After 15 minutes, hot items are marked “re-heat” for the packer; after 30 minutes, Shift Lead decides | Thresholds confirmed; timer origin and D-32 action details remain open |
| Conflicting app prices | Use the higher of the two app prices; Harish corrects afterwards | Preserve source values and correction trail; detailed comparison rules remain proposed |
| Menu-file handling | Preserve source, validate rows, report exceptions, and load only approved rows | Proposed controlled import plan; not permission to import |

**Shared Veg Mini components:** Dal, Sabzi, Rice, Roti. The daily Sabzi selection and exact recipe/station details must follow the client-approved operational mapping.

## 4. First Slice data model

The currently implemented First Slice model is:

- **Company** 1-to-many **Outlet**.
- **Brand** many-to-many **Base**, through **BrandBase**.
- **Outlet** many-to-many **Base**, through **OutletBaseStatus**, which stores the independent `soldOut` value.
- **User** has an individual account, role, and **Session** records.

Example shared-base relationship:

```text
Base: Veg Mini (one canonical record)
  ├── BrandBase → Bowlful
  ├── BrandBase → WrapStreet
  └── BrandBase → Desi Dabba

OutletBaseStatus:
  HSR       + Veg Mini → soldOut independently
  Whitefield+ Veg Mini → soldOut independently
```

The First Slice schema does not yet provide full company-level tenant isolation, outlet-scoped staff membership, all kitchen roles, full station master/mapping, or the complete dish catalogue. These are Release 1.0 / later-slice gaps and must not be described as completed.

## 5. Menu workbook review and safe loading plan

Source workbook: `BOWLFUL_BRANDS_MENU_09DEC.xlsx`.

- Reviewed source tabs: `ALL_BRANDS` (40 dish rows), `BASE_PREPS` (24 base rows), and Notes.
- No operational rows are imported by this pack.
- Preserve the original workbook unchanged and record its version/hash before any approved import.
- Load into staging tables first; retain original cell values and source row numbers.
- Validate required fields, SKU uniqueness, prices, packaging, veg/non-veg consistency, station aliases, preparation-time formats, and base/dish relationships.
- Produce a row-level result with accepted/rejected status and explicit reason codes; totals must reconcile to 40 dish rows and 24 base rows.
- Obtain client decisions for all unresolved values; never invent SKUs, prices, packaging codes, classifications, station mappings, or thali components.
- Import only client-approved rows in a transaction; make repeat imports idempotent and report inserted/updated/skipped/rejected counts.
- Verify that loading the same approved file twice does not create duplicates.

**Known source-data risks:** duplicate SKUs BO102, BO103, BO114, WR125; blank app prices and packaging values; inconsistent veg flags; station aliases; mixed preparation-time formats; unresolved thali component and brand-dish mappings.

**Gate:** The client has held menu loading pending separate written approval. This is a design plan only.

## 6. Measurable targets and verification

The following targets are drawn from BRD requirements or explicitly confirmed client rules. Where a target needs UAT or client confirmation, that is stated rather than marked as passed.

| Area | Target / rule | Verification evidence required |
|---|---|---|
| Desk order entry | Complete a desk-entered order in under 30 seconds (BRD) | Timed UAT with representative app/phone orders |
| Live station updates | Updates within 2 seconds, including reconnect catch-up (BRD) | Automated latency/reconnect test under representative load |
| Dinner-rush concurrency | Support up to 40 signed-in staff (BRD assumption) | Load test and recorded environment |
| Promise indicators | Amber when within 5 minutes of promised time; red when late (BRD) | Boundary tests at 5-minute threshold and after promise time |
| Handover | Correct code required; three wrong attempts lock the order (BRD) | Wrong-code, correct-code, lock and alert tests |
| Shared preparation | One base linked to multiple brands without duplicate base records | Database uniqueness and relationship tests |
| Outlet sold-out | One outlet's sold-out state does not change another outlet's state | HSR/Whitefield isolation test |
| Menu import | 40 dishes and 24 bases reconciled; second identical import creates no duplicates | Row report plus repeat-import test |
| Late-rider rule | 15-minute re-heat indication; 30-minute Shift Lead decision | UAT after timer origin and D-32 details are confirmed |

No target in this table is claimed as a client UAT pass merely because code or a unit test exists.

## 7. Risk register

| Risk | Impact | Mitigation / gate |
|---|---|---|
| Duplicate or ambiguous SKUs | Wrong dish/order mapping | Hold affected rows until client supplies unique codes |
| Missing prices | Incorrect guest charge | Do not invent; block affected app-order rows |
| Missing packaging codes | Incorrect packing/labels | Hold affected dishes until approved codes supplied |
| Incorrect veg/non-veg flags | Food safety and customer trust | Validate against effective base components; client review unresolved records |
| Station aliases and prep-time formats | Wrong routing or promise time | Use reviewed mapping only; preserve raw source values |
| Unresolved thali components | Incorrect recipe and station tickets | Obtain exact component and brand mapping from client |
| Late-rider timer origin / D-32 | Unsafe automatic action | No automatic discard/re-cook/unlock; keep Shift Lead decision manual and recorded |
| Multi-company data leakage | Cross-company exposure | Do not enable tenant workflows until tenant model and cross-company tests are approved |
| Unapproved change requests | Scope and schedule impact | Keep Bowlful Fit and Combo Offers outside release until written approval |
| Missing official brand assets/colours | Incorrect brand presentation | Use only client-approved logos and HEX colours |

## 8. Decision log status

The authoritative corrected log records D-01–D-38 plus D-39 governance update. Key confirmed items include D-15/D-22 (outlet-specific sold-out), D-16/D-23 (15/30-minute thresholds), and D-17/D-24 (higher app price). Important open/proposed items include D-01–D-03 (source data), D-07 (LIVE meaning), D-09/D-30 (timer origin), D-11 (unlock policy), D-12 (brand colours), D-13 (Head Chef access), D-19/D-20 (thali data), D-25–D-31 (composition/operations details), D-32 (Shift Lead decision), and D-33–D-38 (implementation assumptions requiring confirmation).

Do not convert a proposed assumption into a client-confirmed requirement. The exact authoritative decision-log PDF should accompany the LogicVeda submission.

## 9. Approval boundary and next actions

**Approved First Slice:** Companies; Outlets; Login; one shared Veg Mini base linked to the three brands; independent outlet-level sold-out status.

**Held pending separate written approval:** menu loading, order creation, and multi-tenant development. The full BRD Release 1.0 requirements remain obligations; they are not cancelled by this hold.

**Separate change requests:** Bowlful Fit and Combo Offers (CR-001) remain outside the approved First Slice and require their own written scope/impact approval.

### Submission checklist

- [ ] Attach the readable Design Document v1.2 PDF.
- [ ] Attach the authoritative corrected Decision & Assumption Log PDF.
- [ ] Include the BRD and workbook as source references (do not modify originals).
- [ ] Link the repository and identify the exact reviewed commit/branch.
- [ ] Include build/test output generated from that exact commit.
- [ ] Include a short demo of the approved First Slice only.
- [ ] Keep all held work disabled until written approval is recorded.

**Honest completion statement:** The client clarification and First Slice approval evidence exists. This pack consolidates the Week 1 design evidence and approval boundary. It does not assert that LogicVeda's four Week 1/Week 2 tasks have been submitted or marked complete, and it does not replace the required platform submission or client acceptance.
