# Bowlful Fit — D-41 Decision-Log Draft, Effort Analysis & Client Reply Draft

**Date:** 2026-12-27  
**Branch:** `release1/brd-completion`  
**Status:** Unsent draft for LogicVeda Team 14 review — **zero invented owners, capacity, or dates; Bowlful Fit remains strictly outside January Release 1.0; no database or scope changes made.**

---

## 1. Completed `D-41` Decision-Log Draft

| Field | Value |
|---|---|
| **Decision ID** | **`D-41`** |
| **Topic** | Bowlful Fit nominations, validation, publication approval, and release boundary |
| **Status** | **OPEN — PENDING TEAM VALIDATION & CLIENT CONFIRMATION** |
| **Release Boundary** | **Outside January Release 1.0** (deferred to a separately approved post-Release 1.0 phase) |
| **Excluded Base (`D-40`)** | `Kadai masala` (`BASE_PREPS` row 16) — remains excluded from less-oil Bowlful Fit scope |
| **Nominations Deadline (Client)** | **30 December 2026** — Ananya Rao to nominate provider and nutritionist reviewers |
| **Publication Approval Deadline (Client)** | **6 January 2027** — Ananya Rao final publication approval (contingent on completed provider & nutritionist validations) |
| **Provider Assumption Validation (2 days)** | **Owner:** *Pending team confirmation (nominations due 30 Dec 2026)* · **Due date:** *TBD — team confirmation required* |
| **Nutritionist Assumption Validation (2 days)** | **Owner:** *Pending team confirmation (nominations due 30 Dec 2026)* · **Due date:** *TBD — team confirmation required* |
| **Ananya Approval (1 day)** | **Owner:** Ananya Rao (Bowlful Kitchens Pvt. Ltd.) · **Due date:** **6 January 2027** (only achievable if validations finish on or before 5 January 2027) |
| **Less-Oil Bases (10 bases)** | Ananya Rao will provide **YES/NO decisions on the 10 bases only after Points 1 (release date) and 2 (effort, owners, due dates) are supplied in writing.** No approval is assumed; exact 10 base names require the original Bowlful Fit assessment. |
| **Earliest Achievable Release Date** | **Cannot commit yet.** `docs/change-impact.md` estimates **18–28 person-days** (excluding held foundations and the 5-day assumption/approval work). Team headcount, availability, and start date are not recorded in this repository. |
| **Slippage Consequence** | **Expected critical-path impact:** each day of delay on a prerequisite (nominations, provider/nutritionist validation, held Release 1.0 foundations, or written approval) may shift delivery by at least a day, plus any rework or re-verification. |

---

## 2. Effort Verification (`21 person-days` vs. `docs/change-impact.md`)

**Source:** [`docs/change-impact.md`](change-impact.md) (prepared 21 December 2026).

- **Does `21 person-days` cover the complete Bowlful Fit change?**
  - **NO — cannot be confirmed as sufficient for the full change.**
  - `docs/change-impact.md` estimates **`18–28 person-days`** of active work, **excluding** held Release 1.0 foundations:
    - Scope, recipes and nutrition method: `2–3` days *(Product and nutrition reviewer)*
    - Versioned data model and migration: `4–6` days *(Backend)*
    - Validation, calculation and APIs: `3–5` days *(Backend)*
    - Guest and brand UI: `3–5` days *(Frontend)*
    - Data verification and regression tests: `4–6` days *(QA and nutrition reviewer)*
    - Release and rollback checks: `2–3` days *(Delivery)*
  - `21` sits inside the lower-middle of `18–28` and assumes **zero** rework, clean data, and ready foundations. Separately, there are **`18–28 person-days` (assessed development/QA range) plus up to `5` external/client validation and approval days (`2` provider + `2` nutritionist + `1` client approval). Confirm any overlap with the nutrition-reviewer effort already included in the `18–28` range before stating a combined total.** *(Still excludes held Release 1.0 foundations.)*

| Assumption / Step | Effort | Actual Owner in Repo | Achievable Due Date |
|---|---:|---|---|
| Provider assumption | `2 days` | **Not recorded** *(pending nomination by 30 Dec 2026)* | **Not recorded** *(depends on nomination & availability)* |
| Nutritionist assumption | `2 days` | **Not recorded** *(pending nomination by 30 Dec 2026)* | **Not recorded** *(depends on nomination & availability)* |
| Ananya's approval | `1 day` | **Ananya Rao** (Bowlful Kitchens Pvt. Ltd.) | **6 January 2027** *(per D-41, only if validations finish by 5 Jan)* |

---

## 3. Client-Ready Email Reply Draft *(Requires Team Confirmation of Open Items Before Sending)*

> **Note:** Two facts (named provider/nutritionist owners and internal team capacity/start date) are **not** present in the repository. To avoid inventing data or sending placeholders, the draft below states those items transparently as **pending confirmation** rather than guessing dates or names.

**Subject:** TableTurn — Bowlful Fit Scope, Effort (`18–28` Days), `D-41` & January Boundary

Hi Ananya,

Thank you for your note on Bowlful Fit. Based on our verified project records and change-impact assessment (`docs/change-impact.md`), here is our factual response to all four points:

**1. Release Date**
We cannot responsibly commit to a fixed Bowlful Fit release date today. Our preliminary estimate is **18–28 person-days** of active development work (excluding held Release 1.0 foundations and validation sign-offs). We will share the earliest achievable calendar date once team staffing/availability, the 30 December reviewer nominations, and held Release 1.0 foundations are confirmed. Expected critical-path impact: each day of delay on a prerequisite may shift delivery by at least a day, plus any rework or re-verification.

**2. Effort & `21 person-days` Check**
**21 person-days cannot be confirmed as covering the full Bowlful Fit change.** The current verified scope is **18–28 person-days (assessed development/QA range) plus up to 5 external/client validation and approval days (2 provider + 2 nutritionist + 1 client approval). Confirm any overlap with the nutrition-reviewer effort already included in the 18–28 range before stating a combined total.** The provider and nutritionist validation owners and due dates are **not yet assigned**; your 1-day approval is tracked against **6 January 2027**, contingent on both validations completing beforehand.

**3. Less-Oil Bases (10 Bases)**
Understood — we have recorded that you will provide YES/NO decisions on the **10 less-oil bases** only after Points 1 and 2 are confirmed in writing. No approval is assumed, and **`Kadai masala` (`D-40`) remains excluded**. Please also attach the original Bowlful Fit assessment listing the exact 10 base names so we can match them verbatim.

**4. Decision Log `D-41` & January Release 1.0 Boundary**
We have drafted `D-41` with your **30 December 2026** nominations deadline and **6 January 2027** publication approval deadline. **Bowlful Fit remains outside January Release 1.0** and will only be scheduled as a separately approved phase once the open items above are confirmed.

Best regards,

**Gowthami Nimmagalla**  
Single Point of Contact — LogicVeda Team 14 (TableTurn)

---

## 4. Details Still Requiring Internal Team Confirmation

1. **Named internal/external owners** for the `2-day` provider assumption and `2-day` nutritionist assumption (once nominated by **30 December 2026**).
2. **Team headcount, daily capacity, holiday calendar, and earliest start date** to convert **18–28 person-days (assessed development/QA range) plus up to 5 external/client validation and approval days (2 provider + 2 nutritionist + 1 client approval; confirm any overlap with the nutrition-reviewer effort already included in the 18–28 range before stating a combined total)** into a single defensible calendar release date.
3. **Final validation due dates** between **30 December 2026** and **6 January 2027** — only 4 working days: **`31 Dec`, `4 Jan`, `5 Jan`, and `6 Jan` (assuming `2–3 Jan` are weekend days and `1 Jan` is a New Year's holiday).**
4. **Original Bowlful Fit assessment document** (absent from repository) to confirm verbatim **10 less-oil base names** and **five original assumptions**.
5. **Whether `21 person-days` was intended as a reduced-scope cap** (deferring items from `docs/change-impact.md`) or a misquoted midpoint of `18–28 person-days`.

## Latest Client Response - 29 December 2026

Ananya Rao replied that Bowlful Fit is **not accepted** and remains outside January 2027. This status supersedes earlier team reply drafts:

- **10 proposed less-oil bases:** Aloo Tikki, Butter Chicken Gravy, Chicken Biryani, Chole, Egg Bhurji, Egg Curry, Makhani Gravy, Paneer Tikka, Rajma, Veg Biryani.
- **Recipe verification:** None of the 10 has been recipe-checked. Ananya has not yet given YES/NO decisions. Do not create less-oil variants or publish nutrition values.
- **Other bases:** The remaining workbook bases are not in the proposed 10-base list; do not claim they are unaffected without recipe-level comparison and client confirmation. Kadai masala remains excluded under D-40.
- **Team 14 effort:** The 14 person-day figure applies to Team 14 work only and replaces the earlier 21 person-day Team 14 figure in the log. It is not a verified whole-change total.
- **Whole-change effort:** Provider, nutritionist and publication-approval effort must be included separately. Do not present a final combined total or assign personal names until the provider and nutritionist are nominated and overlap with Team 14 nutrition-review work is reconciled.
- **Client actions:** Ananya to nominate the provider, nutritionist and publication approver by 30 December 2026; publication approval is due by 6 January 2027.
- **Release date:** 15 February 2027 remains an earliest-achievable planning date only, not a committed date. A committed date requires a confirmed owner/capacity plan and all prerequisite dates. Any missed dependency requires a revised release baseline.

**Decision:** Bowlful Fit remains unaccepted, unimplemented and outside January Release 1.0. This change request must not block or be merged into the Release 1.0 delivery scope.

## Latest client follow-up — 30 December 2026 (Ananya Rao)

Ananya again does not accept Bowlful Fit; it remains outside January. Her four requested corrections are recorded below. This is an internal decision-log update, not a client reply or approval.

### D-41 action register

| Item | Owner | Status / effort assumption | Due date / next action |
|---|---|---|---|
| Reconcile conflicting effort figures (14, 21, 33 person-days) | Team 14 Delivery + Engineering lead (individual not yet recorded) | OPEN. 14 is the latest Team 14-only estimate in the 29 Dec record; 21 is a superseded Team 14 estimate; 33 is a gross planning baseline previously calculated as 28 Team 14 upper-end + 2 provider + 2 nutrition reviewer + 1 client publication approval. The 33 baseline is not a confirmed commitment; overlap between nutrition-review work in Team 14 QA and external nutrition review must be reconciled before representing it as a validated whole-change total. | 30 Dec 2026: Team 14 to reconcile the estimate and explicitly list assumptions. Do not invent named individuals or confirmed due dates. |
| Provider validation | Provider reviewer (name pending Ananya's nomination) | Assumption: 2 person-days; owner not yet named. | Nomination due 30 Dec 2026; validation target 2 Jan 2027, conditional on nomination and availability. |
| Nutritionist validation | Qualified nutritionist (name pending Ananya's nomination) | Assumption: 2 person-days; owner not yet named. | Nomination due 30 Dec 2026; validation target 5 Jan 2027, conditional on nomination and availability. |
| Team 14 data / recipe validation | Team 14 Product + QA (individual owners not recorded) | Assumed within the Team 14 work estimate; no recipe for the 10 proposed bases has been checked yet. | Target 6 Jan 2027 only if complete recipe inputs and reviewer feedback arrive in time. |
| Publication approval | Ananya Rao | 1 person-day assumption; client-owned decision. | 6 Jan 2027, only after all validations and written YES/NO base decisions; no approval is presumed. |
| One release date and slip handling | Team 14 Delivery owner (individual not recorded) | No committed release date. The previously recorded 15 February 2027 is an earliest planning forecast only. The 2 February 2027 date must not be called committed. | Team 14 to publish one conditional forecast after owner/capacity and dependency plan are reconciled. If any prerequisite slips, rebaseline the date by the actual critical-path delay plus required rework/re-validation; notify Ananya before making a new commitment. |
| Final less-oil base YES/NO list | Team 14 Product / Operations; Ananya Rao owns client approval | All 10 remain NOT APPROVED; recipe-check status NO for each. | Team 14 to present the exact list; Ananya's explicit item-by-item YES/NO is required. No variants or nutrition values may be implemented or published. |
| January scope boundary | Team 14 | NOT ACCEPTED; OUTSIDE JANUARY 2027. | Keep Bowlful Fit out of January scope, implementation, and publication. |

### The 10 candidate bases — one status per item

| Candidate base | Recipe checked? | Client approval |
|---|---|---|
| Aloo Tikki | NO | NO — not approved |
| Butter Chicken Gravy | NO | NO — not approved |
| Chicken Biryani | NO | NO — not approved |
| Chole | NO | NO — not approved |
| Egg Bhurji | NO | NO — not approved |
| Egg Curry | NO | NO — not approved |
| Makhani Gravy | NO | NO — not approved |
| Paneer Tikka | NO | NO — not approved |
| Rajma | NO | NO — not approved |
| Veg Biryani | NO | NO — not approved |

Important distinction: these NO values mean no approval has been granted as of this record; they are not a final rejection of each base by Ananya. Bowlful Fit as a change remains not accepted and outside January. The original assessment/recipe evidence is still required for recipe checks.

### Client-requested D-41 milestones

- 30 December 2026: Ananya's nominations for provider and nutritionist reviewers.
- 2 January 2027: Provider validation target (assumption; conditional on nomination).
- 5 January 2027: Nutritionist validation target (assumption; conditional on nomination).
- 6 January 2027: Team 14 validation target and Ananya's publication approval deadline. Approval remains Ananya's decision and cannot be presumed.
- 15 February 2027: Earliest planning forecast only, not a committed release date; subject to complete validated effort, named owners, staffing capacity, source recipes, approvals and re-baselining.

No client approval, named provider/nutritionist, staffing commitment, or release commitment is inferred from these planning assumptions.
