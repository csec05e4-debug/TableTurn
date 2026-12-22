# Scope and decisions

## Source register

| Source | Review |
|---|---|
| Bowlful-BRD-v1.0.pdf | All 10 pages, §§1–16 and Annexures A and B reviewed. |
| BOWLFUL_BRANDS_MENU_09DEC.xlsx | ALL_BRANDS rows 2–41, BASE_PREPS rows 2–25 and all three Notes rows reviewed. No rows imported. |
| Bowlful_document_formats.pdf | Both pages reviewed. Bag label shows large brand, order/source, masked code, items, veg mark, packed time and packer. Station slip shows station, order, brand, base/part, quantity, dish and promised time. |
| TableTurn_Client_Clarification_Questions and two Modified copies | All question text reviewed. These are questions, not client answers. |
| Master requirements supplied in this session | First Slice approval, authentication behavior, independent outlet status, price rule, re-heat rule, D-32 open and two proposed changes recorded here. |
| Approved Design Document v1.2 | Not found in project or named Downloads files. Supply the approved copy for comparison. |
| Complete D-01–D-39 log and later updates | Not found. Existing repository log contains D-32 only. Supply the authoritative log before claiming complete decision compliance. |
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
| D-32 | Open | Shift Lead decides next action after 30 minutes. The specific action and conditions remain open. No automatic discard, re-pack or handover is assumed. | Master requirements |
| Supplied rule | Confirmed for current scope | HSR and Whitefield availability are independent. | Master requirements |
| Supplied rule | Confirmed for future workflow | Hot items are marked re-heat after 15 minutes. Trigger timestamp and handling require approved workflow details. | Master requirements |
| Supplied rule | Confirmed for future loading | Where two app prices differ use the higher price, then Harish corrects it. Preserve original values and review trail. | Master requirements |
| Supplied rule | Confirmed | Normal registration creates Operator access immediately. Administrator assignment is explicit and protected. | Latest authentication instruction |
| Open | Client input needed | Actual thali base mappings, duplicate SKUs, classification conflicts, missing prices and packaging, station aliases, time ranges and LIVE semantics. | BRD §8, §15 and clarification questions |
| Open | Client input needed | Brand color specifications and official assets, print format variants, app names and codes, scanner identifiers and lock-release authority. | Clarification questions |
| Proposed change | Awaiting decision | Bowlful Fit, nutrition and controlled less-oil variants. No implementation approved. | Supplied client request |
| Proposed change | Awaiting decision | Combo offers. No implementation approved. | Supplied client request |

## Release 1.0 hold list

Menu import and row reporting, dish and station models, complete kitchen role assignment, company isolation, guest menus, order entry and totals, promised times, tickets and real-time screens, packing and handover, cancellation, brand-day stops, guest sold-out propagation, reports and print formats await approval and detailed design. D-32 remains open. Redis, BullMQ and Socket.io are reserved for approved jobs and real-time workflows.

The workbook contains repeated SKUs BO102, BO103, BO114 and WR125. Several rows have blank app prices or packaging, inconsistent veg markings, station aliases and mixed prep-time formats. The thalis list assembly as a base. Preserve every source row and obtain decisions before loading. Do not infer nutrition or classifications.

## Release reporting

The BRD calls for Friday status by 6 pm, a design approval before expansion, a 26 December menu load, 31 December workflow milestone, 5 January UAT and 12 January release. The current approval hold blocks those later milestones. Rebaseline with Ananya through the Team Workspace. The original schedule is not evidence of completion.
