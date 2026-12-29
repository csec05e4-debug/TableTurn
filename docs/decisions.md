# Decision and assumption log

> **Source availability notice:** Zero `.pdf`, `.xlsx`, `.xls`, `.docx`, `.doc`, or `.csv` source files are committed inside this Git repository. The original files (`BOWLFUL_BRANDS_MENU_09DEC.xlsx`, `Bowlful-BRD-v1.0.pdf`, `TableTurn_Client_Feedback_Addendum_v3.docx`, corrected Decision Log, and client correspondence) are held externally in the **ChatGPT Library** and are **not directly accessible from this repository session**.
>
> All entries below are strictly separated into **Confirmed Requirements**, **Open / Pending Client Decisions**, **Team 14 Proposals (Unconfirmed)**, and **Pending Source Confirmation**. No missing wording, base name, assumption, or client approval is invented. **Latest status (29 December 2026):** Design Document v1.3 was **not accepted / not openable**, and **First Slice / Week 2 work remains on hold** pending directly accessible design documentation and written client approval. Historical 19 December 2026 confirmations are preserved below under `D-39` and do **not** override the 25 December 2026 hold or authorize Week 2, Bowlful Fit, or Combo Offers (`CR-001`).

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
| **Week 2 Scope Approval** | Ananya Rao (Client) | **PENDING CLIENT APPROVAL** | Not started | Provide written confirmation of exact Week 2 scope (multi-company isolation, membership, stations, roles) and supply Approved Design Document v1.2. |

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

## 4. Original Five Assumptions (Bowlful Fit Assessment)

**Status: `NOT VERIFIED — SOURCE DOCUMENT UNAVAILABLE`**

The original Bowlful Fit assessment document containing the **exact verbatim five assumptions** is **not present in this repository**.

- Team 14 **does NOT** substitute newly invented `A-1`–`A-5` assumptions for the original list.
- No assumption is marked as client-approved or client-confirmed.
- **Owner:** Gowthami Nimmagalla (request source) / Ananya Rao (provide original assessment & confirm decisions).
- **Next Action:** Supply the original Bowlful Fit assessment PDF/email so each of its five exact assumptions can be logged verbatim with owner, rationale, status, and required decision.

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

## D-39 — First Slice approval (historical) and current 25 December 2026 hold

**Current status (25 December 2026): ON HOLD — Design Document v1.3 was NOT accepted / NOT openable.** Per the latest client communication dated **25 December 2026**, **First Slice and Week 2 work remain on hold** until directly accessible design documentation (attached PDF, not link-only) is provided and the client gives written approval.

**Historical evidence preserved (19 December 2026 — does NOT override the 25 December 2026 hold):** On 19 December 2026 (09:14, 09:49, and 09:54 emails), Ananya Rao previously confirmed that Design Document v1.2 was approved and that Team 14 could proceed with Companies, Outlets, and Login, including one shared `Veg Mini` base linked to `Bowlful`, `WrapStreet`, and `Desi Dabba` without per-brand copies, plus independent outlet-level sold-out status. Those messages are preserved as historical record and **must not** be presented as overriding the latest 25 December 2026 hold.

**Scope hold remains active:** Do not start menu loading, order creation (`ENABLE_ORDER_WORKFLOWS` remains unset/off by default), or multi-tenant/Week 2 development, and do not treat the historical 19 December First Slice confirmation as overriding the 25 December hold or authorizing full Release 1.0 scope.

**D-32 status:** Client accepted the timer start/stop rules and four Shift Lead outcomes on 26 December 2026 at 7:50 PM. The implementation records the Shift Lead's actual decision, timestamp, outcome and reason; D-32 is closed and must not be listed as an open client decision.

See [scope and decisions](scope-and-decisions.md) for supplied rules and source gaps.

---

## 6. 26 December 2026 Reconciliation Note *(Verbatim Source Pending)*

> **Source verification notice:** Zero `.pdf`, `.xlsx`, `.xls`, `.docx`, `.doc`, `.csv`, `.eml`, or `.msg` files are present in `docs/source/` or elsewhere in this repository. The items below record **only** the status updates stated on 26 December 2026 in this session — **exact verbatim wording is NOT invented** and remains pending attachment of the original 26 December 2026 client messages and `D-01`–`D-43` Decision Log.

| Reference | Recorded Status (26 Dec 2026) | Source Verification |
|---|---|---|
| **D-32** | Noted as **accepted** per 26 Dec 2026 client message (superseding prior open status once verified) | **Verbatim client wording pending** source email/log in `docs/source/` |
| **D-42** | Noted as **accepted** per 26 Dec 2026 client message | **Verbatim client wording & definition pending** source email/log in `docs/source/` |
| **D-40** | **OPEN** | Verbatim definition pending `D-01`–`D-43` log |
| **D-41** | **OPEN** | Verbatim definition pending `D-01`–`D-43` log |
| **Kadai masala** | **NO / excluded** | Preserved as excluded |
| **Bowlful Fit** | **Outside January release** (pending separate approval) | Preserved outside January |
| **Combo Offers (`CR-001`)** | **PENDING CLIENT APPROVAL** (disabled) | Preserved outside January |
| **Written Design Document approval for Week 2 multi-tenant work** | **NOT VERIFIED — implementation held** | Requires exact approved Design Document copy/version + written authorization in `docs/source/` |

---

## D-41 — Bowlful Fit nominations, effort, validation and release boundary (29 December 2026)

**Status: OPEN — Bowlful Fit NOT ACCEPTED; OUTSIDE JANUARY 2027 RELEASE 1.0.** This entry records the latest client request and Team 14's current planning position. It does not authorize implementation or publication.

### D-40 final ten-base assessment list

Team 14 confirmed the following as the final ten-base list on 26 December 2026; no additional bases are to be added. Team 14 recommends YES for inclusion in the assessment list, for Ananya's individual YES/NO decision. **None has been checked against a complete recipe.** The workbook does not contain complete ingredient quantities or oil amounts; the reasons are assessment rationales only.

| Base | Team 14 assessment recommendation | Reason for review | Recipe checked |
|---|---|---|---|
| Aloo tikki | YES | Fried preparation; review oil absorbed during frying. | NO |
| Butter chicken gravy | YES | Review butter/oil quantities while preserving gravy quality. | NO |
| Chicken biryani | YES | Review oil/ghee used in rice and chicken preparation. | NO |
| Chole | YES | Review oil used in tempering and masala preparation. | NO |
| Egg bhurji | YES | Review oil used during tawa preparation. | NO |
| Egg curry | YES | Review oil used in gravy and tempering. | NO |
| Makhani gravy | YES | Review butter, cream and oil quantities while preserving gravy quality. | NO |
| Paneer tikka | YES | Review oil in marinade and surface brushing/grilling. | NO |
| Rajma | YES | Review oil used in masala and tempering. | NO |
| Veg biryani | YES | Review oil/ghee used in rice and vegetable preparation. | NO |

Kadai masala remains excluded. The six previously identified exclusions remain Beverage, Curd rice, Dal khichdi, Dessert, Fries and Thali assembly. Ananya's YES/NO decisions and written preparation approval remain outstanding. No recipe variant or nutrition value may be created or published.

### Whole-change effort and owners

**Single gross planning baseline: 33 person-days.** Calculation: Team 14 estimate at its documented upper end (28 person-days) + provider assumption (2) + qualified nutrition reviewer assumption (2) + client publication approval assumption (1). No overlap is deducted between nutrition-review work included in the Team 14 estimate and the separately assumed reviewer days. This is a conservative gross planning baseline, not measured actual effort or a calendar-duration commitment. The earlier 21-person-day figure is withdrawn.

| Work | Effort used in baseline | Owner | Date/status |
|---|---:|---|---|
| Scope, recipe assessment and nutrition method | 3 | Team 14 product/recipe workstream + kitchen input | After D-40 decisions; date depends on kitchen availability |
| Versioned data model and migration | 6 | Team 14 backend workstream | After scope/data contract approval; capacity date unconfirmed |
| Validation, calculation and APIs | 5 | Team 14 backend workstream | After approved method; capacity date unconfirmed |
| Guest and brand UI | 5 | Team 14 frontend workstream | After approved data contract; capacity date unconfirmed |
| Data verification and regression tests | 6 | Team 14 QA workstream + qualified nutrition reviewer | After implementation and source data |
| Release and rollback checks | 3 | Team 14 delivery workstream | After QA and written approval |
| Nutrition data supply | 2 assumed | Provider nominated by Ananya | Nomination due 30 Dec 2026; 2 Jan 2027 input target subject to nominee confirmation |
| Qualified nutrition review | 2 assumed | Nutritionist/reviewer nominated by Ananya | Nomination due 30 Dec 2026; 5 Jan 2027 review target subject to complete inputs |
| Publication approval | 1 assumed | Ananya Rao | 6 Jan 2027, after successful validation |
| **Total** | **33 person-days** | Team 14 + client nominees + Ananya | Gross planning baseline only |

Individual Team 14 staffing assignments and capacity are not confirmed in the repository; owners are therefore recorded by accountable workstream, not invented personal names. Provider and reviewer effort/dates remain assumptions until nominees accept them.

**Main risks:** late/unavailable nominees; incomplete kitchen recipe, ingredient, oil, serving-size or yield information; taste/texture/quality changes; inaccurate nutrition due to substitutions, yield or oil retention; reviewer-effort overlap; regression to shared bases or the three existing brands; team capacity and client-approval delays; publishing unverified nutrition or less-oil claims.

### Client and Team 14 actions

| Action | Owner | Date/status |
|---|---|---|
| Nominate nutrition data provider | Ananya Rao | 30 Dec 2026 |
| Nominate qualified nutritionist/reviewer | Ananya Rao | 30 Dec 2026 |
| Nominate publication approver | Ananya Rao | 30 Dec 2026 |
| Supply approved nutrition/serving-size source data | Nominated provider | 2 Jan 2027 target; nominee confirmation required |
| Complete qualified nutrition review | Nominated reviewer | 5 Jan 2027 target; complete inputs required |
| Team 14 completeness/mapping/technical validation | Team 14 QA/backend workstreams | 6 Jan 2027 target; conditional, capacity not confirmed |
| Written publication approval | Ananya Rao | 6 Jan 2027, after successful validation |
| Team 14 implementation completion | Team 14 workstreams | 11 Jan 2027 planning target |
| Team 14 full regression/validation | Team 14 QA workstream | 25 Jan 2027 planning target |
| Validation recovery/re-test if required | Team 14 QA workstream | 27 Jan 2027 planning target |
| Earliest current planning date | Team 14 | 15 Feb 2027 forecast only; NOT committed |

**Release decision:** Team 14 cannot responsibly commit to a fixed Bowlful Fit release date on 29 December 2026. 15 February 2027 is the earliest current planning forecast only, not a committed or client-approved date. A commitment requires the D-40 YES/NO decisions and preparation approval, all D-41 nominations, complete kitchen/recipe data, accepted nominee effort and availability, confirmed Team 14 capacity, successful QA/regression and Ananya's written publication approval.

**Slippage rule:** if any prerequisite, owner availability, validation or approval misses its agreed date, Bowlful Fit remains on hold and unpublished. Team 14 must reassess effort/critical path, issue a revised baseline for written agreement, and must not silently retain the old date or publish unverified values.

### Scope control

Bowlful Fit remains outside January Release 1.0, unaccepted, unimplemented and unpublished. No Bowlful Fit code, recipe variants, nutrition values, database changes, migrations, seed changes or deployment are authorized. Combo Offers (CR-001) remain separately deferred. Release 1.0 clarification items remain a separate client response track.
