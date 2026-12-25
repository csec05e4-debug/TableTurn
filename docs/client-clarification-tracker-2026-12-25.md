# Client clarification tracker — 25 December 2026

**Project:** TableTurn — Bowlful Kitchens Pvt. Ltd.  
**Team:** LogicVeda Team 14  
**Client contact:** Ananya Rao  
**Communication route:** Gowthami Nimmagalla remains the single point of contact; send client questions and consolidated responses through Gowthami.

This tracker records the four clarifications requested by Ananya on 25 December. It does not treat unanswered questions as approvals and does not authorize scope changes.

## 1. Less-oil versions

**Client question:** List the bases that will receive a less-oil version and mark each as confirmed or open.

**Current status:** OPEN — no approved base list is recorded in the repository evidence available to this tracker.

**Needed from client:** Confirm the exact base names, whether each is a separate recipe/SKU or a preparation instruction, and which brands/outlets may offer it.

**Implementation gate:** Do not create variants, recipe records, menu items or nutrition claims until the list and representation are approved.

## 2. Nutrition data

**Client question:** Confirm the nutrition provider, approver and exact date.

**Current status:** OPEN — provider, accountable approver and delivery date are not confirmed.

**Needed from client:** Provider/source, named approving role/person, and calendar date for approved calories/protein values.

**Implementation gate:** Do not publish estimated or generated calories/protein values. Bowlful Fit remains an unapproved change request unless separately authorized.

## 3. First Slice and moved scope

**Client question:** Confirm whether First Slice items are unchanged, whether only multi-channel moved, and what else moved.

**Current status:** NEEDS WRITTEN SCOPE RECONCILIATION. The repository contains separate statements about First Slice approval and a hold on menu loading, order creation and multi-tenant work. The 25 December request does not itself approve the next phase.

**Known First Slice items to reconcile:** Companies, Outlets, Login/authentication, shared Veg Mini base linked to Bowlful/WrapStreet/Desi Dabba without per-brand copies, and independent outlet-level sold-out status.

**Needed from client:** A single written list of (a) approved First Slice deliverables, (b) deferred items, (c) any changed items, and (d) the exact next-phase work authorized to begin.

**Implementation gate:** Preserve existing code and data. Do not enable held menu/order/multi-tenant workflows or treat Release 1.0 as accepted based only on a First Slice approval.

## 4. Five Bowlful Fit assumptions in the Decision Log

**Client question:** Confirm in writing that the five assumptions from the 24 December Bowlful Fit impact assessment are in the Decision Log, and identify which require Ananya's decision.

**Recorded in `docs/decisions.md` (commit ae5087d):**

| # | Exact assumption from the assessment | Status | Ananya's decision required? |
|---|---|---|---|
| 1 | Bowlful Fit will use the existing shared base structure. | Open; applicable bases/mappings not identified. | YES — confirm the bases and mappings. |
| 2 | Less-oil versions will be stored as separate linked variants. | Proposed, not approved. | YES — confirm selected bases and approve variant approach. |
| 3 | The client will provide or approve calories, protein values and preparation details. | Open; supplier and approver not named. | YES — nominate supplier/approver and approve source/details. |
| 4 | Existing three-brand functionality must not be affected. | Mandatory preservation constraint. | NO separate product choice; Team 14 must preserve existing functionality. |
| 5 | Bowlful Fit will be implemented only after your approval of this change request. | Approval gate; Bowlful Fit excluded from January by Ananya's written direction. | YES — explicit approval/decline is Ananya's decision. |

**Less-oil base status:** Confirmed bases: **none**. Open bases: **all candidate bases**; the source assessment says only “selected bases” and does not name them. The menu workbook's 24-base inventory is not evidence that any particular base was selected for a less-oil variant. Do not infer or implement a list.

**Nutrition data status:** The correspondence proposes Bowlful Kitchens as the supplying party or a provider nominated by Bowlful Kitchens, and a qualified nutrition reviewer. No individual supplier or publication approver has been named. The earlier “10 business days before UAT” was a proposal, not an agreed date. Team 14 now requests delivery of complete, approved nutrition data by **29 December 2026**; this is the team's requested input deadline, not a client-confirmed commitment.

**Implementation gate:** Bowlful Fit remains excluded from January. Do not create variants or publish nutrition values unless the client supplies/approves the source data and separately authorizes the change request.

## Release and import blockers already evidenced

The 9 December menu workbook audit found:
- 40 dish rows and 24 base rows;
- 4 duplicate SKU codes;
- 5 missing app prices;
- 9 missing packaging values;
- 22 dish station labels differing from the corresponding base-sheet station;
- unresolved thali composition, veg/non-veg classification, prep-time range handling, and missing time-slot/portion/choice data.

No operational menu rows have been imported. Do not invent prices, packaging, SKUs, station mappings, recipe classifications or choices. Apply the client's higher-app-price rule only where both source prices exist; missing values still require client correction.

D-10 (cancellation actor/cutoff) and D-32 (late-rider action after 30 minutes and timer trigger) remain separate operational decisions. Do not infer their answers from this clarification request.

## Evidence and acceptance boundary

- Automated CI passing is engineering evidence, not staging UAT or client acceptance.
- First Slice completion, next-phase authorization and full Release 1.0 acceptance are three distinct states.
- No merge, deployment, menu import or production enablement is authorized by this tracker.


## Latest client response — 25 December 2026 (authoritative status update)

Ananya's latest written response explicitly states that **First Slice is NOT approved**. Week 2 work on **menu loading, order creation and multi-tenant development remains ON HOLD** until she approves the Design Document in writing.

Bowlful Fit remains excluded from January. The client has not decided or supplied any of the following; all remain **OPEN**:

| Item | Current status | Required next input |
|---|---|---|
| Less-oil base list | OPEN — no base selected or confirmed | Client to identify exact bases and approved preparation details |
| Nutrition data supplier | OPEN — not nominated | Client to nominate supplier/provider |
| Nutrition publication approver | OPEN — not nominated | Client to nominate approver |
| Duplicate SKU mappings | OPEN — not supplied | Client to provide corrected SKU mappings |
| Missing app prices | OPEN — not supplied | Client to provide approved app prices |
| Packaging codes | OPEN — not supplied | Client to provide packaging codes |

**Do not guess or import** any of these values. The existing workbook audit findings remain blockers, not permission to fill gaps with assumptions.

**Next authorization gate:** Wait for Ananya's written approval of the Design Document before starting the held Week 2 work. Do not treat the earlier First Slice scope description or any engineering/CI result as client approval. No menu import, order-creation enablement, multi-tenant development, merge or deployment is authorized by this response.

This section supersedes any earlier wording in this tracker that could imply First Slice approval or that the listed menu corrections were already supplied.
