# Change impact assessment

Prepared 21 December 2026 from the change requests quoted in the master requirements. Estimates are preliminary person-days of active work, not elapsed days. They assume approval, a working Release 1.0 menu and order foundation, and timely client data. Those foundations are currently held and are excluded from the estimates.

## Bowlful Fit

**Recommendation** Defer operational launch on 1 January 2027. Consider a separately approved, limited design and data-validation phase first. The existing shared base link supports reuse conceptually, and the current schema includes dishes (`db.dish`), but still has no recipe quantities, versions or nutrition. A fourth brand alone does not deliver a safe guest experience.

### Proposed changes

- Add a brand with its own approved identity and brand-specific dish records, unique SKUs, prices, packaging and availability relationships when menu scope is approved.
- Model dish-to-recipe-version quantities, units, batch yield and portion weight. Keep the original canonical preparation and its existing links unchanged. Give a less-oil variant its own version identifier, ingredient quantities, oil amount, yield and preparation instructions. Link Fit dishes to that version explicitly. Review any substitution as a new controlled version.
- Store calories and protein with units, source, calculation method, serving basis, version, reviewer and verification state. Calculate from approved ingredient nutrient data, recipe quantities and cooked yield, scaled to the served portion. Account for oil retention, substitutions and yield changes. Recalculate and re-verify when inputs change. Show missing values as pending in internal review and withhold unverified values from guest pages.
- Extend approved menu/import validation, APIs and guest brand pages with versioned nutrition and serving details. Apply server-side validation and publish only reviewed values. Existing brands remain linked to their original versions.
- Plan additive migrations, backfill and reconciliation, rollback of application publication, access checks, regression tests for original recipes and brand isolation, nutrition rounding and source verification, and mobile page tests.

### Client inputs and dependencies

Supply dish/SKU list, prices, packaging, serving sizes, complete ingredient quantities and units, raw and cooked batch weights, oil quantities and retained oil assumptions, substitutions, cooking instructions, affected base variants, and an approved nutrition source or calculation method with a qualified reviewer. Confirm whether values are per serving or per 100 g, rounding and disclosure rules, ownership and approval of revisions. No nutrition figures have been supplied or published.

### Estimate

| Work area | Person-days | Owner |
|---|---:|---|
| Scope, recipes and nutrition method | 2–3 | Product and nutrition reviewer |
| Versioned data model and migration | 4–6 | Backend |
| Validation, calculation and APIs | 3–5 | Backend |
| Guest and brand UI | 3–5 | Frontend |
| Data verification and regression tests | 4–6 | QA and nutrition reviewer |
| Release and rollback checks | 2–3 | Delivery |
| Total | 18–28 | Excludes held foundations |

Risks include unverified data, unit conversion and yield errors, oil absorption uncertainty, shared recipe changes affecting existing brands, and delayed review. The date is not credible for the full change without the held foundations and verified data. If prioritized after approval, move combo work and lower-priority presentation work out of the release, and replan the core release with the client. No dates are committed.

## Combo offers

**Recommendation** Defer functional combos. A separately approved, clearly labeled visual concept can be reviewed without purchasing, prices or live availability. Do not publish it as an active offer.

### Proposed changes

- Clarify whether combos may cross brands, eligible component dishes and quantities, SKU ownership, price and discount rules, substitutions, taxes and refunds. Model a combo product and component relationships with explicit brand and outlet rules.
- Use existing dish and base dependencies to evaluate availability for the selected outlet. Any unavailable component makes the combo unavailable unless the client approves substitution rules. Decide whether sold-out status affects shared bases or the individual dish as well.
- Extend menu and order APIs, server-calculated totals and validation, guest brand pages and packing representation. If Fit is approved, derive and verify nutrition for the actual component quantities and serving configuration before publishing it.
- Test duplicate components, price manipulation, cross-brand restrictions, independent outlet availability, shared bases, substitutions, order snapshots and nutrition where applicable. Migrate additively and keep existing individual dishes unchanged.

### Estimate

| Work area | Person-days | Owner |
|---|---:|---|
| Rules and scope | 2–3 | Product |
| Product data and migration | 3–5 | Backend |
| Availability, pricing and order APIs | 3–5 | Backend |
| Brand page presentation | 2–4 | Frontend |
| Regression and scenario tests | 4–6 | QA |
| Release checks | 1–2 | Delivery |
| Total | 15–25 | Excludes held foundations and Fit nutrition |

Functional purchasing depends on menu loading and order creation, both held. Cross-brand packing, discount ambiguity, unavailable components and incomplete nutrition are material risks. If accepted later, prioritize the core order flow first and move combos or Fit out to a subsequent release. A visual concept alone is an estimated 1–2 person-days after scope approval and does not include purchasing.

## Release trade-off

Both operational changes add 33–53 person-days before overlap, excluding held foundations and any Fit nutrition work for combos. Shared analysis and QA may reduce duplication after planning. With roughly eleven calendar days to 1 January, unknown staffing and holiday availability, the full changes cannot responsibly be promised. Protect the approved First Slice, obtain the missing design and decisions, and seek separate written approval for each expansion. Rebaseline the 26 and 31 December milestones and January UAT with the client.
