# Bowlful Fit — Corrected D-41 Record and Response Readiness

**Updated:** 29 December 2026  
**Reference baseline:** `release1/brd-completion` at `47338e8`  
**Status:** Internal correction only. Bowlful Fit is **not accepted** and remains outside January 2027 Release 1.0. This document does not authorize implementation, publication, deployment, or a release commitment.

## 1. Less-oil base decision register

The ten names below are the proposed Bowlful Fit list recorded in the prior D-41 draft. The repository contains the base-preparation names, but no recipe quantities, oil quantities, yield data, or recipe-level verification evidence for these bases.

For this register, **NO** means *not approved for a less-oil variant or implementation at this time*. It does not mean the underlying standard base is rejected. **Recipe checked = No** for every row; no recipe verification is claimed.

| Base | Final current status | Checked against recipe? | Evidence / next action |
|---|---|---|---|
| Aloo tikki | NO — not cleared | No | Obtain approved recipe and oil/yield details; review before reconsidering |
| Butter chicken gravy | NO — not cleared | No | Obtain approved recipe and oil/yield details; review before reconsidering |
| Chicken biryani | NO — not cleared | No | Obtain approved recipe and oil/yield details; review before reconsidering |
| Chole | NO — not cleared | No | Obtain approved recipe and oil/yield details; review before reconsidering |
| Egg bhurji | NO — not cleared | No | Obtain approved recipe and oil/yield details; review before reconsidering |
| Egg curry | NO — not cleared | No | Obtain approved recipe and oil/yield details; review before reconsidering |
| Makhani gravy | NO — not cleared | No | Obtain approved recipe and oil/yield details; review before reconsidering |
| Paneer tikka | NO — not cleared | No | Obtain approved recipe and oil/yield details; review before reconsidering |
| Rajma | NO — not cleared | No | Obtain approved recipe and oil/yield details; review before reconsidering |
| Veg biryani | NO — not cleared | No | Obtain approved recipe and oil/yield details; review before reconsidering |

`Kadai masala` remains excluded under D-40. Do not create or publish any less-oil variant or nutrition value until recipe evidence, qualified review, and written client approval are available.

## 2. Whole-change effort, owners, due dates, and risk

The existing change-impact assessment estimates **18–28 person-days** for Team 14 development and QA, excluding held Release 1.0 foundations. It separately identifies up to **5 person-days** for provider validation (2), nutritionist validation (2), and client publication approval (1). The nutritionist work may overlap the nutrition-review work already included in the 18–28 range; the repository does not quantify that overlap.

**One safe planning figure:** **33 person-days gross planning ceiling** (28 Team 14 + up to 5 external/client days, with no overlap deduction). This is a conservative ceiling, not a fixed delivery estimate or a confirmed resource commitment. It must be reconciled after the nominated reviewers and internal capacity are confirmed. The earlier 21-person-day figure is withdrawn as an unsupported whole-change total.

| Work part | Accountable owner | Due date / dependency |
|---|---|---|
| Nominate nutrition data provider, qualified nutritionist/reviewer, and publication approver | Ananya Rao | 30 Dec 2026 (client-stated) |
| Supply approved recipes, quantities, oil amounts, cooked yields, serving sizes, substitutions, and source data | Client-nominated provider / kitchen owner | Not yet agreed; set after nomination |
| Confirm nutrition method, serving basis, and source acceptance | Product owner + client-nominated qualified nutritionist | Not yet schedulable; after complete recipe/data receipt |
| Versioned data model and migration | Team 14 backend owner (individual not confirmed) | Not yet schedulable; after scope and capacity confirmation |
| Validation, calculation, and APIs | Team 14 backend owner (individual not confirmed) | Not yet schedulable; after recipe/nutrition method approval |
| Guest and brand UI | Team 14 frontend owner (individual not confirmed) | Not yet schedulable; after approved data contract |
| Data verification and regression tests | Team 14 QA owner + qualified nutrition reviewer | Not yet schedulable; after implementation and verified source data |
| Release and rollback checks | Team 14 delivery/release owner (individual not confirmed) | Not yet schedulable; after QA and written approval |
| Publication approval | Ananya Rao | 6 Jan 2027 (client-stated; only after completed validations) |

No individual Team 14 owner or internal due date is evidenced in the current repository. Do not substitute teammate names or fabricate dates. Gowthami Nimmagalla remains the single client point of contact; that does not establish her as the technical owner of every workstream.

**Main risks (single consolidated list):**
- Missing or late provider/nutritionist nominations and unavailable reviewer capacity.
- Incomplete or inaccurate recipe quantities, oil amounts, cooked yield, portion weights, or substitutions.
- Oil-retention and yield assumptions producing incorrect nutrition values.
- Recipe changes unintentionally altering existing shared bases or current brands.
- Reviewer findings causing data correction, rework, and repeat validation.
- Nutrition-review effort overlap making the gross effort ceiling differ from actual elapsed/team effort.
- Held Release 1.0 foundations, team capacity, holidays, and approval delays shifting the critical path.
- Publishing unverified nutrition or less-oil claims creating food-safety, customer-trust, and operational risks.

## 3. Release date decision

**No committed Bowlful Fit release date can responsibly be recorded on 29 December 2026.** The change is not accepted, recipe evidence is absent, reviewer nominations and internal named owners/capacity are unconfirmed, and the whole-change effort is only a gross planning ceiling. The previously mentioned 1 February and 15 February dates are withdrawn as release commitments; they were planning dates only.

A committed date can be set only after: (1) written change approval and confirmed base decisions; (2) provider, nutritionist, and approver nominations; (3) complete recipe and nutrition inputs; (4) named Team 14 owners and capacity; (5) reconciled effort and dependency schedule; and (6) successful QA plus written publication approval.

**Slippage rule:** if any prerequisite or approval misses its agreed due date, stop the affected work/publication, assess the critical path and rework, issue a revised baseline for written agreement, and do not silently retain the old release date.

## 4. D-41 decision-log entry

| Field | Recorded value |
|---|---|
| Decision ID | D-41 |
| Topic | Bowlful Fit nominations, recipe validation, publication approval, and release boundary |
| Status | OPEN — NOT ACCEPTED; OUTSIDE JANUARY 2027 RELEASE 1.0 |
| Client owner | Ananya Rao |
| Client action 1 | Nominate nutrition data provider, qualified nutritionist/reviewer, and publication approver by **30 Dec 2026** |
| Client action 2 | Provide written publication approval by **6 Jan 2027**, only after required validation |
| Team action 1 | Record all ten proposed bases as **NO — not cleared** until recipe checks and client decisions are complete |
| Team action 2 | Reconcile the 18–28 Team 14 person-day estimate with up to 5 external/client days; current gross ceiling **33 person-days**, not a fixed commitment |
| Team action 3 | Assign named technical owners and calendar due dates after team capacity and client nominations are confirmed |
| Team validation date | **TBD — cannot be evidenced or committed yet** |
| Release date | **TBD — no committed date** |
| Slippage handling | Hold publication, rebaseline affected milestones, and obtain written agreement to revised date |
| D-40 exclusion | Kadai masala remains excluded |
| January boundary | Bowlful Fit remains outside January Release 1.0; no implementation or publication authorized |

## 5. Client reply readiness

**Do not resend the previous email.** It incorrectly presented ten YES recommendations and an unsupported 21-person-day whole-change estimate, and it proposed a date without confirmed capacity.

A complete response satisfying Ananya's request cannot yet truthfully supply named internal owners, agreed due dates for every work part, or one committed release date. Those facts are not in the repository. The corrected record above makes the gaps explicit rather than inventing commitments. Obtain internal staffing/capacity and recipe evidence first; then issue one consolidated response through Gowthami Nimmagalla.

## 6. Scope protection

- No Bowlful Fit implementation, recipe mutation, nutrition calculation/publication, migration, or deployment.
- No changes to Release 1.0 application code, database records, seed data, migrations, or Render settings.
- Combo Offers (CR-001) remain separately deferred.
- Release 1.0 client clarifications remain a separate track; Ananya has said she will send that list separately.
