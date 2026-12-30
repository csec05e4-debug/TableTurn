# Decision and assumption log

> **Source availability notice:** Zero `.pdf`, `.xlsx`, `.xls`, `.docx`, `.doc`, or `.csv` source files are committed inside this Git repository. The original files (`BOWLFUL_BRANDS_MENU_09DEC.xlsx`, `Bowlful-BRD-v1.0.pdf`, `TableTurn_Client_Feedback_Addendum_v3.docx`, corrected Decision Log, and client correspondence) are held externally in the **ChatGPT Library** and are **not directly accessible from this repository session**.
>
> All entries below are strictly separated into **Confirmed Requirements**, **Open / Pending Client Decisions**, **Team 14 Proposals (Unconfirmed)**, and **Pending Source Confirmation**. No missing wording, base name, assumption, or client approval is invented. **Latest status (30 December 2026):** The earlier design-document hold is preserved as historical context, but the mentor has since instructed Team 14 to continue engineering work that does not depend on client approvals while approvals are consolidated. Do not stop independent work; keep client-dependent decisions and release gates pending. The 30 December client clarification confirms Bowlful Fit is not accepted and outside January; it does not approve unrelated features or resolve the separate numeric daily-limit question.

---

## 1. Open & Pending Client Decisions

| Reference | Owner | Approval Status | Implementation Status | Decision / Next Action Required |
|---|---|---|---|---|
| **D-32** | Ananya Rao (Client) / Shift Lead | **CLIENT ACCEPTED (26 Dec 2026, 7:50 PM)** | Implemented and verified: 15m/30m reminders, reheat and Shift Lead decision flow; cancelled-order guards and recovery tests included. | No further client decision pending. Preserve accepted timer start/stop and four Shift Lead outcomes. |
| **Bowlful Fit (`D-40`–`D-42`)** | Ananya Rao (Client) | **NOT ACCEPTED — OUTSIDE JANUARY 2027** | Not implemented; no less-oil variants or nutrition values published | Keep outside January Release 1.0. Ananya to nominate provider/nutritionist by 30 Dec 2026 and provide publication approval by 6 Jan 2027 only after the outstanding recipe, effort, owner and release-plan decisions are resolved. See [D-41 response record](d41-and-bowlful-fit-reply.md). |
| **Combo Offers (`CR-001`)** | Ananya Rao (Client) | **PENDING CLIENT APPROVAL** | Not implemented (excluded from January release) | Confirm cross-brand rules, component pricing/discounts/taxes, substitution rules, and written approval. (Est. 15–25 person-days after held foundations per [change-impact.md](change-impact.md).) |
| **Menu Workbook Conflicts (`40` dishes / `24` bases)** | Ananya Rao (Client) | **PARTIALLY IMPORTED — 22 DISH ROWS HELD** | `18` dishes and `23` bases imported; shared `Veg Mini` seeded as the 24th base. `22` dish rows remain held; `Kadai masala` excluded under D-40. | Resolve duplicate SKUs (`BO102`, `BO103`, `BO114`, `WR125`), blank prices/packaging, veg/non-veg conflicts, prep-time formats, and remaining base metadata before importing held rows. |
| **Official Brand Assets & Colors** | Ananya Rao (Client) | **PENDING CLIENT APPROVAL** | Provisional original marks in use for `Bowlful`, `WrapStreet`, `Desi Dabba` | Supply official client logos and color specifications for replacement if required. |
| **Nutrition Data Submission Deadline** | Ananya Rao (Client) / Nutrition Reviewer | **PENDING CLIENT CONFIRMATION** | Not applicable yet | Confirm whether the proposed deadline (**Team 14 proposal: 10 business days before Bowlful Fit UAT**) is acceptable, or specify an agreed date. |
| **Week 2 Scope / Design Acceptance** | Ananya Rao (Client); Team 14 for implementation evidence | **CLIENT ACCEPTANCE / DESIGN RECORD PENDING** | Multi-company, outlet, station and role engineering is present in the current branch and covered by automated tests; this does not substitute for client acceptance. | Continue independently verifiable engineering. Record the exact approved design/version and obtain written client acceptance for any client-dependent scope; do not stop unrelated approved work. |

---

## 2. Confirmed Requirements (Evidenced in Repository Docs)

| Reference | Owner | Status | Confirmed Rule |
|---|---|---|---|
| Outlet availability | TableTurn Team 14 | **CONFIRMED** | `HSR` and `Whitefield` `Veg Mini` availability are independent (composite key `(outletId, baseId)`). |
| Public registration & roles | TableTurn Team 14 | **CONFIRMED (First Slice)** | Email-verified registration assigns `OPERATOR` by default; `ADMIN` assignment is explicit and protected. |
| Re-heat rule | Product / Kitchen Ops | **CONFIRMED FOR FUTURE WORKFLOW** | Hot items are marked re-heat after 15 minutes; trigger timestamp and handling require approved workflow design. |
| Higher app price rule | Product / Harish | **CONFIRMED FOR FUTURE LOADING** | Where two app prices differ, use the higher price, then Harish corrects it while preserving original values and review trail. |

---

## 3. Team 14 Proposals (NOT Client-Confirmed)

> **None of the items below are confirmed client decisions.** Do not treat them as approved until Ananya Rao provides written confirmation.

| Ref | Proposal | Owner | Status | Decision Needed |
|---|---|---|---|---|
| **P-1** | Store less-oil Bowlful Fit variants as **separate controlled recipe versions** linked explicitly to Fit dishes rather than duplicating or altering original canonical base records. | Backend / Product | **PROPOSED — NOT CONFIRMED** | Confirm versioning approach once exact less-oil base list is supplied. |
| **P-2** | Calculate calories/protein from client-supplied verified nutrient sources, batch/cooked yield, and oil retention; withhold unverified values from guest pages. | Nutrition Reviewer / Product | **PROPOSED — NOT CONFIRMED** | Confirm supplier, verification owner, and per-serving vs. per-100 g display rule. |
| **P-3** | Set nutrition data submission deadline to **10 business days before Bowlful Fit UAT start**. | Delivery / Ananya Rao | **PROPOSED — NOT CONFIRMED** | Confirm or specify alternative agreed deadline. |
| **P-4** | Defer operational launch of Bowlful Fit and Combo Offers (`CR-001`) out of 1 January 2027 until held foundations and verified data are ready. | Product / Ananya Rao | **PROPOSED — NOT CONFIRMED** | Confirm deferral and rebaseline milestones in writing. |

---

## 4. Bowlful Fit Assumptions BF-01 to BF-05 (Decision Log Addendum v1.4)

**Source:** `TableTurn_Decision_Log_Addendum_v1.4.pdf` (25 December 2026), available in the project Library. The source addendum is not currently committed under `docs/source/`; the exact IDs and decision ownership below are transcribed from that source, not invented.

| ID | Recorded assumption / control | Type | Client decision required? | Owner / next action |
|---|---|---|---|---|
| **BF-01** | Bowlful Fit would reuse the existing canonical shared-base structure. | Proposed; open | **Yes.** Confirm whether the existing shared-base structure must be reused. | Ananya Rao to confirm; Team 14 to record the answer. |
| **BF-02** | Each selected less-oil preparation would be a separate variant linked to its original base; the original base is never overwritten. | Proposed; open | **Yes.** Confirm variant model, select exact bases, and approve recipes/quantities/preparation details. | Ananya Rao to select and approve; Team 14 to validate and record. |
| **BF-03** | Client supplies or nominates nutrition source data; a qualified reviewer checks values; named client approver authorizes publication. | Proposed; open | **Yes.** Name provider, qualified reviewer and publication approver; approve recipe, serving-size basis and source values. | Ananya Rao to nominate/approve; Team 14 to validate mapping/completeness. |
| **BF-04** | Bowlful, WrapStreet and Desi Dabba must not regress. | Mandatory Team 14 non-regression control | **No.** Not a client choice. | Team 14 to preserve and regression-test all three brands. |
| **BF-05** | No Bowlful Fit implementation before explicit written approval of scope, data and release plan. | Mandatory governance gate | **No.** Not a client choice. | Team 14 to keep implementation/publication disabled until written approval. |

**Current status:** Ananya's 30 December 2026 clarification confirms Bowlful Fit is not accepted and remains outside January 2027. BF-01 to BF-03 remain unresolved for any future Bowlful Fit phase; BF-04 and BF-05 remain Team 14 controls. No Bowlful Fit variant or nutrition value is authorized for implementation or publication.

---

## 5. Menu Workbook Unresolved Issues (`BOWLFUL_BRANDS_MENU_09DEC.xlsx`)

> Referenced in [scope-and-decisions.md](scope-and-decisions.md) and [traceability.md](traceability.md) as **40 dish rows (`ALL_BRANDS` rows 2–41)** and **24 base-preparation rows (`BASE_PREPS` rows 2–25)** plus **3 `Notes` rows**. The workbook exists in the external **ChatGPT Library** (not committed to this Git repository), so it was **not** directly accessible for automated row-by-row re-reading in this session; no values are invented or silently corrected.

| Issue Category | Known Evidence from `scope-and-decisions.md` | Required Client Decision |
|---|---|---|
| **Duplicate / conflicting SKUs** | Repeated SKUs **`BO102`, `BO103`, `BO114`, `WR125`** | Confirm canonical SKU assignment or distinct SKU codes for each dish row. |
| **Missing app prices** | Several rows have blank app prices | Supply missing prices or confirm exclusion/pending state before import. |
| **Missing packaging codes** | Several rows have blank packaging values | Supply approved packaging codes per brand/dish. |
| **Veg / non-veg conflicts** | Inconsistent veg markings across source rows | Confirm authoritative veg/non-veg classification consistent with every linked base. |
| **Station alias mapping** | Station aliases present in workbook | Confirm canonical station name mapping for all bases. |
| **Prep-time formats** | Mixed prep-time formats across rows | Confirm standard integer-minutes rule per dish/base. |
| **Missing base metadata** | Thalis list "assembly" as a base; actual thali base mappings incomplete | Supply exact dish-to-base mappings and recipe metadata before import. |

**Next Action:** Attach `BOWLFUL_BRANDS_MENU_09DEC.xlsx` (or reviewed corrections) to complete row-by-row reconciliation without modifying source rows.

**Open operational decision.** When a rider is more than 30 minutes late, the Shift Lead decides the next action. The exact action, conditions, responsible person, decision time and reason must be recorded when the decision is made. No automatic discard, re-pack or handover action is assumed.

## D-39 — First Slice design approval history and current delivery instruction

**Historical client hold (25 December 2026):** Design Document v1.3 was reported as not accepted / not openable. The client requested directly accessible design documentation and written approval before work dependent on that design could proceed. This historical hold remains relevant to client-dependent scope and production acceptance; it is not a blanket instruction to stop all engineering.

**Historical evidence (19 December 2026):** Ananya Rao previously confirmed Design Document v1.2 and the First Slice scope covering Companies, Outlets, Login, one shared `Veg Mini` base linked to `Bowlful`, `WrapStreet`, and `Desi Dabba`, and independent outlet-level sold-out status. Preserve this as historical correspondence; do not use it to infer approval of later scope or unresolved requirements.

**Current team instruction (30 December 2026):** The mentor instructed Team 14 to continue work that can be completed independently while client approvals are consolidated. Proceed with verified, non-dependent engineering and documentation. Keep client-dependent menu corrections, staff mappings, reporting rules, and explicit release approvals pending. Do not deploy or enable gated order workflows without the required written authorization.

**D-32 status:** Client accepted the timer start/stop rules and four Shift Lead outcomes on 26 December 2026 at 7:50 PM. The implementation records the Shift Lead's actual decision, timestamp, outcome and reason; D-32 is closed and must not be listed as an open client decision.

See [scope and decisions](scope-and-decisions.md) for supplied rules and source gaps.

---

## 6. 26 December 2026 Reconciliation Note *(Verbatim Source Pending)*

> **Source verification notice:** Zero `.pdf`, `.xlsx`, `.xls`, `.docx`, `.doc`, `.csv`, `.eml`, or `.msg` files are present in `docs/source/` or elsewhere in this repository. The items below record **only** the status updates stated on 26 December 2026 in this session — **exact verbatim wording is NOT invented** and remains pending attachment of the original 26 December 2026 client messages and `D-01`–`D-43` Decision Log.

| Reference | Recorded Status (26 Dec 2026) | Source Verification |
|---|---|---|
| **D-32** | **CLIENT ACCEPTED** (26 Dec 2026, 7:50 PM); prior Open status superseded. | Exact verbatim wording and original source email remain pending attachment in `docs/source/`; acceptance date and accepted scope are recorded. |
| **D-42** | A 26 Dec 2026 update was previously recorded as acceptance of the D-42 item; this does **not** constitute acceptance of the overall Bowlful Fit change request. Ananya's 30 Dec 2026 clarification says Bowlful Fit is not accepted and remains outside January 2027. | **Verbatim client wording & definition pending** source email/log in `docs/source/`; do not implement Bowlful Fit from this historical note. |
| **D-40** | **OPEN** | Verbatim definition pending `D-01`–`D-43` log |
| **D-41** | **OPEN** | Verbatim definition pending `D-01`–`D-43` log |
| **Kadai masala** | **NO / excluded** | Preserved as excluded |
| **Bowlful Fit** | **Outside January release** (pending separate approval) | Preserved outside January |
| **Combo Offers (`CR-001`)** | **PENDING CLIENT APPROVAL** (disabled) | Preserved outside January |
| **Written Design Document approval for Week 2 multi-tenant work** | **NOT VERIFIED — implementation held** | Requires exact approved Design Document copy/version + written authorization in `docs/source/` |


## 7. Client clarification — 30 December 2026 (Ananya Rao)

**Source:** Ananya Rao's written reply received 30 December 2026 and supplied to Team 14 in the project conversation. This entry records that reply without extending it into approval of unrelated Release 1.0 requirements.

| Open item | Owner | Status | Next action |
|---|---|---|---|
| Numeric daily-limit enforcement raised in the Bowlful Fit discussion | Team 14 (record/clarify scope); Ananya Rao (business decision if separately proposed) | **NOT DECIDED; NOT PART OF THE BOWLFUL FIT REQUEST. DO NOT BUILD ON THE CLIENT'S BEHALF.** | Keep unimplemented. Do not infer a numeric cap or reset rule. If a separate Release 1.0 requirement is later proposed, raise it as a distinct, scoped decision for written client confirmation before implementation. |
| Bowlful Fit January scope | Team 14 | **NOT ACCEPTED; OUTSIDE JANUARY 2027.** | Exclude Bowlful Fit from January scope, implementation, and publication. Do not represent it as accepted. |
| Conflicting Bowlful Fit effort estimates | Team 14 (Delivery/Engineering) | **OPEN** | Reconcile the estimates into one traceable estimate, state assumptions/dependencies, and provide the breakdown to Ananya for review. |
| Bowlful Fit release date and conditions | Team 14 (Delivery) | **OPEN; NO CONFIRMED RELEASE DATE.** | Prepare a dependency-based forecast with explicit conditions and risks. Do not publish or promise an unconfirmed date. |
| Less-oil base list | Team 14 (Product/Operations) | **OPEN; NO FINAL CLIENT YES/NO.** | Present the final candidate list for explicit item-by-item YES/NO from Ananya. No less-oil recipe/base variant or nutrition value may be implemented or published before written approval and verified recipe/nutrition inputs. |
| Consolidated Bowlful Fit decision record | Team 14 (Decision Log owner) | **OPEN** | Keep this record current and attach the reconciled effort, date/conditions, and final YES/NO outcomes when received. |

**Interpretation guardrail:** Ananya's statement that numeric daily-limit enforcement is not part of her Bowlful Fit request and has not been decided must not be misreported as approval or rejection of a separate Release 1.0 daily-limit requirement. It is not authorization to build such a feature. Bowlful Fit remains outside January regardless of any technical readiness.


## 8. D-41 follow-up — 30 December 2026 (Ananya Rao)

Ananya's latest email reiterates that Bowlful Fit is not accepted and remains outside January 2027. The four requested corrections are tracked in the D-41 response record.

| Open item | Owner | Status | Next action / date |
|---|---|---|---|
| Reconcile 14, 21, and 33 person-day figures | Team 14 Delivery + Engineering lead (individual owner not yet recorded) | OPEN. 14 is the latest Team 14-only estimate; 21 is superseded; 33 is a gross planning baseline (28 Team 14 upper-end + 2 provider + 2 nutrition reviewer + 1 publication approval), not a validated commitment because possible nutrition-review overlap remains to be reconciled. | Reconcile scope and overlap, publish one defensible whole-change total with assumptions. Do not invent named individuals. |
| Provider reviewer | Ananya Rao (nomination); nominated provider (name pending) | OPEN; assumed 2 person-days | Nomination due 30 Dec 2026; provisional validation target 2 Jan 2027, conditional on nomination and availability. |
| Nutritionist reviewer | Ananya Rao (nomination); nominated nutritionist (name pending) | OPEN; assumed 2 person-days | Nomination due 30 Dec 2026; provisional validation target 5 Jan 2027, conditional on nomination and availability. |
| Team 14 recipe/data validation | Team 14 Product + QA (individual owners not recorded) | OPEN; 10 candidate bases not recipe-checked | Provisional target 6 Jan 2027, conditional on receiving complete recipe data and reviewer feedback. |
| Publication approval | Ananya Rao | OPEN; assumed 1 person-day | Due 6 Jan 2027 after validation; client decision cannot be presumed. |
| Release date | Team 14 Delivery owner (individual not recorded) | NO COMMITTED DATE. 15 Feb 2027 is only an earliest planning forecast; 2 Feb 2027 is not a committed date. | Reconcile owners/capacity/dependencies and issue one conditional forecast. If a critical-path dependency slips, rebaseline by the actual delay plus rework/re-validation and notify Ananya before committing. |
| Less-oil bases | Team 14 Product / Operations; Ananya Rao approves | NO APPROVAL for all 10; recipe-check = NO for all 10 | Present exact 10-base list for explicit client YES/NO. No variants or nutrition values may be built or published. |
| January scope | Team 14 | Bowlful Fit NOT ACCEPTED; OUTSIDE JANUARY | Keep out of January scope, implementation, and publication. |

D-41 client milestones: nominations 30 Dec 2026; provider validation target 2 Jan 2027; nutritionist validation target 5 Jan 2027; Team 14 validation target 6 Jan 2027; Ananya publication approval deadline 6 Jan 2027; 15 Feb 2027 remains a planning forecast only, not a commitment. All validation targets are conditional, not confirmed appointments.

Base approval detail: Aloo Tikki, Butter Chicken Gravy, Chicken Biryani, Chole, Egg Bhurji, Egg Curry, Makhani Gravy, Paneer Tikka, Rajma, and Veg Biryani each remain recipe_checked = NO, client_approved = NO (no approval received). This means unapproved, not that Ananya has issued a final rejection of each base.
