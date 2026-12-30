# Scope and decisions

## Source register

| Source | Review |
|---|---|
| Bowlful-BRD-v1.0.pdf | All 10 pages, §§1–16 and Annexures A and B reviewed. |
| BOWLFUL_BRANDS_MENU_09DEC.xlsx | ALL_BRANDS rows 2–41, BASE_PREPS rows 2–25 and all three Notes rows reviewed. No rows imported. |
| Bowlful_document_formats.pdf | Both pages reviewed. Bag label shows large brand, order/source, masked code, items, veg mark, packed time and packer. Station slip shows station, order, brand, base/part, quantity, dish and promised time. |
| TableTurn_Client_Clarification_Questions and two Modified copies | All question text reviewed. These are questions, not client answers. |
| Master requirements supplied in this session | First Slice scope, authentication behavior, independent outlet status, price rule, re-heat rule, client-accepted D-32 (26 Dec 2026), and deferred/proposed changes recorded here. |
| Approved Design Document v1.2 | Not found in project or named Downloads files. Supply the approved copy for comparison. |
| Complete D-01–D-43 log and original correspondence | Not found as source attachments in this repository. `docs/decisions.md` records D-32, selected historical D-39–D-42 notes, CR-001, and later 30 Dec clarifications, but is not a substitute for the complete authoritative log. Keep missing original wording marked unverified. |
| Original client emails and brand screenshot/assets | Not found among identified files. The supplied request quotes the two changes. Official logos and colors remain unverified. |

## Approved First Slice

| Area | Status | Evidence |
|---|---|---|
| Companies | Create and view | Company API, directory, slice test |
| Outlets | Create and view linked to company | Outlet API and directory, slice test |
| Login | Public registration, automatic session, Operator default, protected Administrator role | Auth and browser-flow tests |
| Shared Veg Mini | One canonical base, three brand links | Prisma uniqueness, seed and slice tests |
| Outlet availability | Independent status per outlet and base | Composite key and slice test |
| Demo seed | Repeatable company, HSR, Whitefield and brand links | Seed test after two runs |

## Decision and assumption log

These entries preserve the supplied statements. Numbering for missing historical decisions is deliberately left unassigned.

| Reference | State | Decision or follow-up | Evidence |
|---|---|---|---|
| D-32 | Closed — client accepted 26 Dec 2026 | The accepted timer start/stop rules and four Shift Lead outcomes are implemented; record the Shift Lead's actual decision, timestamp, outcome and reason. Do not list D-32 as an open client decision. | Client acceptance, 26 Dec 2026, 7:50 PM; implementation and verification recorded in the decision log |
| Supplied rule | Confirmed for current scope | HSR and Whitefield availability are independent. | Master requirements |
| Supplied rule | Confirmed for future workflow | Hot items are marked re-heat after 15 minutes. Trigger timestamp and handling require approved workflow details. | Master requirements |
| Supplied rule | Confirmed for future loading | Where two app prices differ use the higher price, then Harish corrects it. Preserve original values and review trail. | Master requirements |
| Supplied rule | Confirmed | Normal registration creates Operator access immediately. Administrator assignment is explicit and protected. | Latest authentication instruction |
| Open | Client input needed | Actual thali base mappings, duplicate SKUs, classification conflicts, missing prices and packaging, station aliases, time ranges and LIVE semantics. | BRD §8, §15 and clarification questions |
| Open | Client input needed | Brand color specifications and official assets, print format variants, app names and codes, scanner identifiers and lock-release authority. | Clarification questions |
| Proposed change | Awaiting decision | Bowlful Fit, nutrition and controlled less-oil variants. No implementation approved. | Supplied client request |
| Proposed change | Awaiting decision | Combo offers. No implementation approved. | Supplied client request |

## Release 1.0 hold list

Client-dependent decisions and release acceptance gates remain pending: unresolved menu rows and source-data conflicts, authoritative staff roster and role/outlet/station assignments, reporting and timezone rules, image-resolution decision, and written approvals where required. Continue engineering and verification that do not depend on those decisions, in line with the mentor's instruction to progress while client approvals are consolidated. Keep Bowlful Fit outside January Release 1.0, Combo Offers deferred, and numeric daily-limit semantics unimplemented until separately clarified. Human UAT, printer checks, and release approval remain required. D-32 is closed following client acceptance on 26 December 2026. Redis, BullMQ and Socket.io are used only for the approved workflows implemented in the project.

The workbook contains repeated SKUs BO102, BO103, BO114 and WR125. Several rows have blank app prices or packaging, inconsistent veg markings, station aliases and mixed prep-time formats. The thalis list assembly as a base. Preserve every source row and obtain decisions before loading. Do not infer nutrition or classifications.

## Release reporting

The BRD's original milestone dates (26 December menu load, 31 December workflow milestone, 5 January UAT and 12 January release) are historical targets, not evidence of completion or current commitments. The mentor has instructed Team 14 to continue work that can proceed while client approvals are consolidated. Track client-dependent items with an owner and next action; rebaseline any affected milestone through the Team Workspace once the bulk client update and required approvals are received.
