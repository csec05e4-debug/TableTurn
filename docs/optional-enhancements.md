# TableTurn Post-Release 1.0 Optional Enhancements

These items are **strictly outside** mandatory Release 1.0 scope and must not block Release 1.0 acceptance or alter existing approved behavior. Each requires explicit client approval before implementation.

| # | Enhancement | Benefit | Risk / Consideration | Approval Needed |
|---|---|---|---|---|
| 1 | Retry remaining 5 dish images & supply native 4K (`3840×2160`) photography | Replaces `/tableturn.svg` fallback on `DE131`, `DE133`, `DE140`, `WR120`, `WR122` after quota reset and enables native 4K banners | Larger asset payloads; requires WebP/AVIF responsive `srcset` and CDN caching | Client brand/design review |
| 2 | Automated image optimization pipeline (WebP/AVIF + thumbnails) | Reduces guest-menu mobile LCP and bandwidth vs raw ~750 KB JPEGs | Adds build/storage step; verify crispness on mobile displays | Engineering + client sign-off |
| 3 | Root-cause profiling of 312-second periodic latency spikes | Lowers sustained soak `p95` from `4,260ms` toward `< 300ms` (zero errors already verified across 151/151 orders) | Inspect PostgreSQL/Docker keep-alive & Windows host timer cadence before changing pool config | Engineering review |
| 4 | Upgrade Render Redis (`tableturn-redis`) from Free to persistent plan | Enables disk persistence across Redis restarts in addition to existing PostgreSQL `reconcileMissedD32Reminders()` recovery | Recurring hosting cost | Client budget approval |
| 5 | Interactive browser E2E CI workflow (Playwright/CDP) | Automates click-through checks currently run manually via headless Chrome CDP | Extra CI runtime (~1–2 min) | Engineering review |
| 6 | Bowlful Fit (separate January-postponed phase) | Adds less-oil base variants and calorie/protein metadata | Depends on missing Bowlful Fit assessment, exact 10 base names, and `D-41` dates/owners; keep `D-40` Kadai masala excluded | Written client change request |
| 7 | Combo Offers (`CR-001`) | Multi-item promotional bundles | Pricing/tax/packing rules not yet approved | Written client change request |
| 8 | Direct delivery-app aggregator webhooks (Zomato / Swiggy) | Eliminates manual order-desk entry and manual switch-off list | Requires aggregator partner contracts & credentials | Separate phase scope |
| 9 | Structured admin UI for 16-user bulk role/outlet assignment | Safer one-click migration once client signs off the mapping table | Must enforce strict `ADMIN` audit trail | Post-mapping approval |
