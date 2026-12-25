# Decision log

## Bowlful Fit — five assumptions from the 24 December impact assessment

These are the five assumptions explicitly listed in the Bowlful Fit impact assessment. They are recorded here for traceability; recording them does not mean the client has approved Bowlful Fit or that the assumptions are confirmed.

| # | Exact assumption | Status | Client decision required |
|---|---|---|---|
| 1 | Bowlful Fit will use the existing shared base structure. | OPEN | YES — confirm the applicable shared bases and mappings. |
| 2 | Less-oil versions will be stored as separate linked variants. | PROPOSED, NOT APPROVED | YES — confirm the selected bases and approve the variant approach. |
| 3 | The client will provide or approve calories, protein values and preparation details. | OPEN | YES — nominate the data supplier and publication approver, and approve the source/details. |
| 4 | Existing three-brand functionality must not be affected. | PRESERVATION CONSTRAINT | NO separate product choice requested; this remains a mandatory acceptance constraint. |
| 5 | Bowlful Fit will be implemented only after your approval of this change request. | APPROVAL GATE | YES — client must explicitly approve or decline the change request. |

**Source:** Team 14 Bowlful Fit impact assessment dated 24 December 2026, reproduced in the project correspondence. The original assessment did not name the less-oil bases, nutrition supplier, or publication approver. Those details remain open and must not be inferred.

**January status:** Bowlful Fit is excluded from January per Ananya Rao's written direction. No implementation is authorized.

## D-32

**Open.** Further written client approval is required before extending the approved First Slice scope.

The Shift Lead decides the next action after 30 minutes. The action and conditions remain open. See [scope and decisions](scope-and-decisions.md) for the supplied rules and source gaps.


## Client direction — 25 December 2026 (latest; supersedes earlier status notes)

Ananya Rao's latest written response confirms:

- **First Slice is NOT approved.** Do not describe it as approved or accepted.
- **Week 2 work is ON HOLD** for menu loading, order creation and multi-tenant development until Ananya approves the Design Document in writing.
- Bowlful Fit remains excluded from January.
- Less-oil base list: **OPEN**; no base is selected or confirmed.
- Nutrition supplier: **OPEN**; client has not nominated one.
- Nutrition publication approver: **OPEN**; client has not nominated one.
- Duplicate SKU mappings: **OPEN**; client has not supplied corrected mappings.
- Missing app prices: **OPEN**; client has not supplied values.
- Packaging codes: **OPEN**; client has not supplied codes.

**Data/implementation restriction:** Do not import guessed SKU mappings, app prices, packaging codes, nutrition values, or less-oil base selections. Do not proceed with the held Week 2 work before written Design Document approval. Preserve existing code, data, migrations, seed records and environment settings.

This latest client direction supersedes any earlier tracker wording that could be read as saying First Slice is approved.
