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

## 4. Five Decision Log assumptions

**Client question:** Confirm the five assumptions and identify which require a client decision.

The current scope record contains these five supplied rules/assumptions:

| # | Existing wording / rule | Recorded state | What remains |
|---|---|---|---|
| 1 | HSR and Whitefield availability are independent. | Confirmed for current scope. | Verify both outlets independently in staging/UAT. |
| 2 | Hot items are marked re-heat after 15 minutes. | Confirmed for future workflow. | Trigger timestamp and exact handling still need approved workflow detail. |
| 3 | Where two app prices differ, use the higher price; Harish corrects it. | Confirmed for future loading. | Preserve both source values and correction audit; missing prices still need Harish/client input. |
| 4 | Normal registration creates Operator access immediately; Administrator assignment is explicit and protected. | Confirmed. | Verify registration and role assignment in client UAT. |
| 5 | After 30 minutes of rider delay, the Shift Lead decides the next action. | Open operational decision (D-32). | Exact action, conditions, timer start, responsible person, decision time and reason remain to be confirmed/recorded. |

**Needed from client:** Confirm whether these are the exact five entries Ananya meant. For each, mark Confirmed / Change required / Client decision required and provide approved replacement wording for any change. D-32 must remain open until the missing operational details are decided.

**Implementation gate:** Do not change production behavior based on assumptions. Record the client's response and date in the Decision Log before changing code or data.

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
