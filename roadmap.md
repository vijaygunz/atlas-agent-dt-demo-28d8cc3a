# Roadmap

- [ ] Recheck every displayed SAP/Banking match and project destination in SEA/AP across desktop/phone and light/dark; verify industry thresholds, Atlas and Excel, correcting failures.

- [x] Add shared project/industry-based SEA and AP search explanations, SEA industry minimum years, two-line More/Less project links, Atlas and Excel parity. 25 targeted tests passed; browser verified SAP/Banking searches, exact Excel text, SEA/AP CV anchors, industry threshold and Atlas answers, with no page errors. AP records unchanged; existing non-English catalogue gaps remain (English fallback).

- [x] Build SEA Demo-cohort CV profiles with deterministic level-matched detailed projects, snapshot details, shared 12-week schedule/Reports actuals, masked interests/remarks and PDF/copy actions. All 500 people's weekly totals and project counts pass tests; browser confirms Atlas profile links, PDF/copy, Reports 80h/50%, schedule 278.4h booked/185.6h free, Scale extras unchanged and AP Lisa 67. Desktop/phone light/dark pass without page errors. New labels use English fallback; existing regional-profile regression has a missing role-fill fixture outside this change.

- [x] Add SEA Ask Atlas Clear, per-answer links, greeting/pills/input reset, fade and one-second flash, five-second Undo, Ctrl+Shift+L and content-free audit. Eight targeted tests passed; 712px checks restored multiple answers/search/draft. All Scheduler, Lead and Admin pills plus fresh starter questions passed at phone/desktop widths in both themes; reset scroll now keeps the greeting visible on phones. Existing non-English catalogue gaps remain; new labels use English fallback.

- [ ] Remove SEA Training activities and bookings, seed mixed 12-week forecasts, add editable Master Schedule level order and column sorting/reset; verify derived metrics and AP preservation.

- [x] Seed rolling 26 completed SEA weeks with activity-tagged daily actuals and eight-percent 4–16h deficits. Atlas person/project/country/leadership summaries share Reports periods, null missing-data states and last-week-end labels; stale saved dates and same-count edit caches are corrected. Desktop/phone light/dark checks matched person 123h / 76.9% in Reports; 49 targeted tests passed across runs, including grade bands, coverage, holiday zeros, leakage reconciliation and unchanged AP seed.

- [x] Remove the retired workforce level and dependent records across AP/SEA; SEA has 3,000 unique people with 253 new Analyst/Consultant identities. Generator, saved-list cleanup, upload, role, capacity, alert, history, Ask and AP regression suites passed. Browser verified 3,000-person schedule, six-level Skill Search, empty removed-level Ask result and AP dashboard with no errors. Existing non-English catalogue gaps remain outside this change.

- [x] Add role-specific SEA Ask Atlas quick pills, enquiries, person snapshot/profile, project and upload help; snapshots stay in chat order (snapshot → alerts → project → snapshot verified in browser). Pending: translations of new labels (English fallback).

- [x] Add SEA leadership/weekly briefings, five/six-line current-page summaries on Dashboard, Capacity, Pipeline and Reports, editable partner/practitioner drafts and PDF/text export. Three briefing tests plus three Ask tests pass; live Thailand brief matches overview headlines, period figures match Reports, four summary buttons and copy/edit flows verified. PDF is one page with 14 source links; mail opens only the user's mail app, never sends. Unavailable historic count changes are explicitly not estimated; existing overview includes region-wide unassigned-role risks, labelled in the brief. English fallback for new copy.

- [x] Add SEA Ask Atlas top-bar drawer/Ctrl+K, ten read-only selector tools, anonymous AI requests, linked sources, role starters, audit and deterministic fallback. Three tests pass; live AI and fallback return one Vietnam SAP BTP match (minimum 32h/week) and Thailand 81.4% actual / 82.3% forecast, with people/project shortfalls reconciling to Reports. Source links pre-fill Skill Search and Reports; tablet drawer checked with no page errors. Uses supported TanStack backend/Lovable AI rather than Edge Functions; role restrictions remain prototype-only and new copy uses English fallback.

- [x] Standardise SEA level ordering and upload labels; superseded by the retired-level removal.
- [ ] Audit all ten SEA screens against SEA standards; fix shared accessibility, states, definitions, refresh and performance failures.
- [ ] Add Help > SEA walkthrough, region-only reset and eight action-checked workflows; replay under eight minutes and verify reset.

- [x] Build SEA Data: seven source templates and checked upload/preview/apply flows, unified source/schedule/role batches, refresh target/status, conflict-checked 24-hour undo and five safe flat reporting CSVs. All seven Excel templates applied in the Scheduler UI, seven Uploads entries/OK statuses, ZIP contents and persisted undo confirmed; 26 source/calendar/report tests and locale coverage pass. Added missing Pipeline/Capacity/overview/Admin exports and Master Schedule CSV. Browser-local prototype; employee/project uploads update existing records; CV filename metadata only (CV document storage not included); new translations use English fallback.

- [x] Apply shared collision-aware message placement and nested-dialog scrolling to every guided scenario step. Reproduced pricing step 3 obstruction before the fix; same check passes after. All nine entry highlights checked at 712px and 1280px; pricing upload/preview/create checked with 390px/712px/1280px resizing and demand readback. Eight scenario regression tests and build pass; not every later step was replayed in this positioning pass.

- [x] Fix shared controls for all nine tours, owning-RM support permission, automatic audit review and origin-persona restoration. Bid completed on desktop/tablet; pattern, leave, Phase 2, week and shift completed to audit; 13 scenario/partner tests pass. Pricing/RFP partially exercised; uplift conversion did not return a review during the browser check, so those three are not fully signed off.

- [x] Add SEA Mass update rules, live counts, person exclusions, preview, audited batch apply and conflict-checked 24-hour undo. Browser: 20 High Win lines → Sold in 24.75 seconds; Master Schedule readback, Capacity, Data undo and mobile checked. 24 targeted regression tests passed across runs; new labels use English fallback pending translation review; changes remain browser-local.

- [x] Make SEA Master Schedule editable: keyboard/range/paste, context and bulk actions, validated unsaved tray, pre-save undo/redo and shared 24-hour batch reversal. Browser verified keyboard-only 6 weeks × 2 projects and exact 10×6 paste/save/undo; 19 targeted tests pass. New labels use English fallback pending translation review.

- [x] Build read-only SEA Master Schedule hours grid: 12 weeks/day zoom, expanded bookings/history, grouping, saved views/jump/export and virtual 3,000-person rows. 25 targeted tests passed; browser country update measured 285–378ms (under 300ms not consistent), scroll sweep/Excel and desktop/mobile verified; AP boards untouched. New labels use English fallback pending review.

- [x] Finish SEA schedule upload preview, direct apply, summary and conflict-checked 24-hour undo; add bulk open-role upload and Data import history. 39 targeted tests passed, including exact booking round trip; browser template → apply → undo and role read-back/undo verified (under 3 minutes). New labels use English fallback pending language review; imports remain browser-local like existing SEA schedules.

- [x] Build SEA upload steps 1–3 with entry buttons on Master Schedule/Dashboard and Data > Uploads; downloaded XLSX sample validates at 0 errors / 0 warnings, three deliberate CSV mistakes show exactly 3 errors and downloadable fixes. 17 tests and locale coverage pass; schedules are never applied. New labels use English fallback pending review.

- [x] Apply SEA approved 8h leave/full holidays to scheduled daily hours; Admin leave entry/CSV and existing weekly leave feed shared schedules, partial days remain unchanged and alert. Thailand Admin holiday → filtered Master Schedule → 0h Tuesday / “8h removed: public holiday” verified in browser; 56 regressions and locale coverage pass, AP unchanged. Source bookings remain intact for reversible calendar changes; new labels use English fallback pending review. Prompt 69 upload screen does not yet exist; shared CSV ingestion is ready for it.

- [x] Add nine SEA-only configurable alert rules and realistic seed hits; 56 alert/booking/role/history/workspace tests pass, including audited Admin settings save/undo and threshold/disabled/severity changes. AP output and screens unchanged. Admin rule editing is a data API only, not new controls; 20 new labels use English fallback pending language review.

- [x] Add SEA employee-keyed actuals, anchored immutable weekly forecasts, booking/role change history with source and dated office/entity transfers; 54 data/scheduling tests pass, including one-profile/full-history transfer continuity and unchanged AP outputs. Browser-local data only; weekly capture is explicit, not a hosted job. YTD partial coverage and weekly boundary proration are flagged; no new report screens were requested.

- [x] Extend SEA opportunities/role lifecycle, dynamic win probabilities, retained history and gated recruitment/remarks selectors; AP remains unchanged
- [x] Add SEA Pipeline & Role fill with audited/reversible browser-local role edits. Real SEA Admin sign-in confirms recruitment on/off fields/channel, candidate save/reload and ended history; mobile no overflow/page errors, 36 tests and build pass. New labels use English fallback pending translation review; persona restrictions remain prototype-only

- [x] Add canonical SEA weekly/day hour bookings, effective daily-hour profiles and strongest-status/activity breakdown selectors; AP percentage/free-day path preserved
- [x] Show hourly breakdowns in SEA Capacity & Bench; signed-in browser check confirms 40h capacity, 24h Billable + 8h Training = 32h booked / 8h remaining, mobile no overflow or page errors. 48 tests pass (shared demand tests need 30s timeout), generation 93ms, build and locale coverage pass; new labels use English fallback pending review

- [x] Create SEA design standards and all shared presentation, state, export and edit-safety components
- [x] Apply shared headers/placeholders to nine SEA modules; preserve Admin with undo/redo, leave warning and audited 24h saved-batch reversal. 25 tests pass, filtered CSV/Excel exports contain 650 Singapore people, shortcuts and light/dark/mobile views verified; translations use English fallback pending review

- [x] Build isolated /sea workspace routes, ordered navigation, shared search and URL filters; Singapore filters persist across navigation and reload
- [x] Add SEA-only audited Admin settings; save/reload, audited forecast change from 12 to 18 weeks and engagement search verified; 15 tests pass
- [ ] Final SEA-to-AP direct-link blocking and AP browser navigation verification were interrupted by page timeouts; AP navigation arrays remain unchanged

- [x] Update workspace sign-in segments, safely remembered choice, green/blue accents and SEA persona landing destinations, preserving language/long-text/email/password controls
- [x] Verify two-click SEA entry, Scheduler alerts / Lead overview / Admin landings, AP Lisa entry, no-reload leader/Rob switching; selected accent contrast AP 9.26:1 and SEA 7.51:1 in light/dark. 15 data/workspace tests and locale checks pass.

- [x] Add isolated seeded SEA workforce, engagements, hourly bookings and win-band roles with three region-only personas; all three sign-ins, reload and Scheduling verified
- [x] Verify SEA data generation under two seconds (34–62ms) and exact AP arrays/chart preservation; 8 SEA and 28 shared tests pass. Full first sign-in to overview measured 4.6 seconds including navigation, so a sub-two-second full-screen load is not achieved.

- [x] Add AP/SEA regional profiles and additive country-derived record/booking metadata without changing AP stories
- [x] Connect shared calendar/chart forecasts, demand, roster, trends and operational threshold helpers to profiles; SEA horizon mutation and unchanged AP capacity outputs pass tests

- [x] Decode extracted HTML entities without changing translation keys; clean all ten catalogues and reject encoded catalogue values. Dashboard, Pipeline, Weekly Trend and Definitions browser checks, catalogue validation and four extraction tests pass.

- [ ] Add nine help-launched interactive scenario tours with persona/page switching and verified result/audit steps
- [ ] Seed/reset an isolated scenario starting state; add missing Phase 2, return-to-work, weekly planning and leave controls
- [ ] Verify all nine scenario paths, reset/reload, shared capacity/approval rules and help on desktop/mobile

- [x] Add 52-week forecasts and shared relative-date parsing with editable week-commencing chips and confidence-grouped Talent Search / Ask Atlas
- [x] Save browser-local indicative RFP pursuits without holds; weekly EM booking-change digests run after hydration and while the app is open, not as a hosted background scheduler
- [x] Verify EM search → indicative pursuit → reload → digest warning, editable Ask dates → Talent Search, Pursuit Lead counts → Offering Lead approval → audited names, tablet no-overflow, 69 regression tests and locale coverage
- [ ] RFP labels use English fallback in non-English catalogues; language review remains outstanding

- [x] Add shared Shift dates dialog, scope/exceptions, before/after checks and partial/swap/release resolutions
- [x] Route shifts through pending tray, grouped owning-RM then Partner approvals, 24h soft reversals and targeted notification/client drafts
- [x] Verify three-week shift with unticked exception, full grouped approval, Client tray cancellation, desktop/mobile previews, 28 regression tests and locale coverage; workflow remains browser-local and new non-English labels use English fallback

- [x] Add James's Partner persona, Offering-scoped home, pods, bench, pursuits and reports
- [x] Add date-aware bid-help selection and shortage alternatives, named-RM approvals and purple capacity-consuming support bookings
- [x] Verify Partner → owning RM → Scheduling → updated bench flow (two-week weekly-average bench 9 → 8), reload, mobile pages/shortage options and 50 regression tests; requests remain browser-local, and new copy uses English fallback pending translation review

- [x] Add engagement CR editor/links, strict level ranges, hierarchical source-team selection and 60 HC OWT practitioners (20 with M&A evidence)
- [x] Connect plain-English review, source-first shortlists, outside-team toggle, project histories and source-RM notification/book selection
- [x] Verify CR budget block/raise and client-approved confirmation, structured/new-CR mobile flow and source RM notification; 32 uplift, 28 pricing, 62 shared and 40 scheduling test runs passed
- [ ] Hosted request/hold refresh remains inconsistent on repeat browser runs; full repeatable hosted-flow sign-off needs reconciliation investigation
- [ ] New uplift labels use English fallback in non-English catalogues; translation review remains outstanding

- [x] Add browser pricing upload, saved template mapping, worksheet selection, row diagnostics and downloadable summary/weekly template
- [x] Preview weekly hours/FTE and policy-masked money, confirm role/version diffs and audit filename/uploader/time; imports remain browser-local planning data
- [x] Verify engagement CSV create/reupload (160 → 80 hours), pursuit Client rows, four 40%-weighted Open Demand weeks, XLSX summary/grid, allowed and restricted money, mobile layout, 28 pricing-related and 62 shared regression tests
- [ ] Translate new pricing labels beyond English fallback; existing nine catalogues still need language review

- [x] Add deterministic commercial codes, WBS workstreams, booking hours/money and editable Admin rate card
- [x] Connect code search/filters to Client Scheduling and restricted details/visible-range footers
- [x] Verify arithmetic, restrictions, code navigation, booking details, rate save/reload, mobile layout and 62 regression tests; commercial fields remain prototype enrichment, with new translations needing review

- [x] Consolidate prototype-guarded Admin area with Book Admin and Skill Groupings
- [x] Add 13-country public holidays and shared holiday-aware capacity/display
- [x] Add audited prototype permissions, restricted-field policy and organisation settings
- [x] Verify Lisa/Coach direct-link blocking, RM Lead edits/settings, mobile calendar, 51 regression tests, locale coverage and successful build; production authorization is not supplied

- [x] Compact overlay filters and shared sticky RM header with tab overflow
- [x] Per-user density, collapsible RM dashboard sections and viewport-sized tables/timeline rows
- [x] Verify compact/comfortable light/dark roster at both sizes; longer-text RM pages at both sizes; 40 regression tests and locale coverage pass
- [ ] Remaining density scope: all-persona dashboard collapsibility, 25 visible rows plus KPI row on one screen, and full Comfortable longer-text/theme matrix were not completed in this pass

- [x] Add grouped Client view, engagement coverage summaries and shared booking edits
- [x] Verify scoped shortlist, candidate drag-to-role, cross-view drafts, soft save/reload/reversal, collapsible groups, details and tablet layout; 40 tests passed

- [ ] Add Scheduling edit interactions and shared pending draft tray with undo/redo
- [ ] Validate and save reversible soft bookings or confirmed approval requests with cover audit attribution
- [ ] Connect details actions and verify edits, blocked saves, cancellation and approval flows

- [x] Add booking details, collapsible checks/economics and existing discussion thread; missing role/approval/attendance evidence stays explicit
- [x] Verify all six non-saving forms, unchanged saved staffing state, discussion posting, X/Esc and mobile layout; 29 tests and ten-language catalogue checks passed

- [x] Build the read-only RM scheduling timeline with shared scope, grouped rows and two-axis virtualisation
- [x] Verify timeline dates, stacking and part-time utilisation (26 tests); booking selection, zoom/grouping, saved filters, 765-person scrolling and desktop/tablet/mobile layouts passed with no page errors

- [x] Run the full existing regression suite and translation checks (225 passed on sequential rerun)
- [x] Execute the eight-persona functionality pass; partial business-action coverage, not full sign-off
- [x] Record verified outcomes, reproduced translation issues and unverified workflows in the functionality report

- [x] Verify sign-in in all ten languages, mid-session switching, reloads and sign-out/re-entry
- [x] Exercise loaded navigation for all eight personas and multilingual request/Ask Atlas flows; report remaining English helper copy, a missing-key warning and intermittent AI fallback

- [x] Keep the sign-in language after entry and prevent saved test-language mode or stale refreshes overriding it
- [x] Verify English selection, reload persistence and test-language reset with regression tests and browser checks

- [x] Pass language preference to request parsing, scenario explanations and Ask Atlas, retaining canonical values
- [x] Audit language for AI successes/failures and verify multilingual request flows

- [x] Complete Malay, Thai, Vietnamese and Filipino catalogues with needs-review metadata
- [x] Complete existing five catalogue gaps and validate zero missing keys across ten languages
- [x] Verify Thai font and line wrapping with extended text at desktop and mobile widths

- [x] Complete five needs-review catalogues; all nine translations contain 2,329 keys with valid interpolation
- [x] Load saved catalogue translations and validate interpolation; missing-key script reports remaining gaps without hiding them
- [x] Verify four CJK fonts and extended-text desktop/mobile layouts; Indonesian 390px extended-text check remains incomplete

- [x] Add configurable English-first language framework and per-persona profile preferences
- [x] Extract presentation copy, format dates/numbers/FTE, and connect Teams preview
- [x] Add pseudo-locale, coverage script, missing-key warning and font fallbacks
- [x] Verify preferences, pseudo-locale and Teams preview across desktop/mobile

- [x] Fill Partner View with pod-leader/pod availability, bench and roles
- [x] Add Summary headline tiles and a data-generated weekly narrative
- [x] Add Location x Level heat matrix with scoped people drilldown
- [x] Expand Weekly Trend to headcount, leave, availability FTE and percentage
- [x] Test report calculations and verify filtered desktop/mobile reports

- [x] Add RM tab navigation, shared report status and employee privacy notes
- [x] Wire existing workforce/streak/trend tabs and leave future reports as placeholders
- [x] Build filtered virtual 13-week Availability Roster and safe Excel export
- [x] Test roster bands, scope/export and desktop/mobile tab flows

- [x] Standardise calendar labels and saved week-display preference
- [x] Add working-pattern chips, lifecycle capacity and contractor count controls
- [x] Add Starting soon, Leavers, Data To Check and Data & refresh tabs
- [x] Verify workforce rules and desktop/mobile workflows

- [x] Share bench streak, work-ahead segment and trend selectors with dashboard tiles
- [x] Upgrade Bench charts, tabs, sortable people and work-ahead columns
- [x] Test bench rules and verify filtered desktop/mobile flows

- [x] Centralise availability states, working-day FTE and editable four-week RAG thresholds
- [x] Unify open demand scopes, sold/pipeline split and book-match drilldown
- [x] Add linked Definitions page, integrate reports/tooltips and verify rules and flows

- [x] Unify RM filters, searchable virtualised multi-selects and URL sharing
- [x] Add saved and pinned filter sets, counts and empty-filter explanation
- [x] Generate editable skill taxonomy and verify cross-page filtering

- [x] Add per-user KPI tile selection, drag ordering and role reset with provenance
- [x] Add RM Lead rollup, books under strain and read-only RM/book drilldown
- [x] Add floating RM and pod-leader dashboard defaults and verify regression flows

- [x] Add persistent RM Viewing selection, named ownership users and book-scoped dashboard/bench/roster/demand
- [x] Add Book Admin rule explanations, change history and unassigned queue
- [x] Add dated view/act cover with attribution, floating RM picker and actionable queue
- [x] Verify scoped navigation, cover expiry, persistence and existing story regressions

- [x] Add ownership books, RM assignments, floating cover and T&T director data without changing screens
- [x] Verify membership rules, weekday/date ownership, cover access and deduplicated rollups

- [x] Extend fictional AP workforce lazily while preserving the existing story roster
- [x] Add offering portfolio/suboffering, levels and workforce lifecycle fields with restricted departure dates
- [x] Add dated ISO and June-financial-year week metadata and verify compatibility

- [x] Add and backfill persisted practitioner and opportunity role skill sets
- [x] Extend shared types, seeded data, and database mapping
- [x] Implement and verify the skill-set demand/supply selector
- [x] Add and responsively verify the Demand page skill-set chart
- [x] Add and backfill practitioner and opportunity role products
- [x] Extend shared types, seeded data, and database mapping for products
- [x] Implement and verify the product demand/supply selector
- [x] Add and responsively verify the Demand page product chart

- [x] Rename all Practice Manager display labels to Offering Lead
- [x] Rename all Project Manager display labels to Engagement Partner
- [x] Clarify the separate approval-chain Partner role as Client Partner
- [x] Verify both personas, affected flows, and responsive presentation

- [x] Add the extensible regional data model, persistence, and deterministic seed data
- [x] Add regional summary, comparison, mobility, escalation, and pyramid selectors
- [x] Add Kim Lao, regional navigation, and the regional dashboard
- [x] Add Country Comparison, Cross-Border Mobility, Escalated Approvals, and Regional Pyramid pages
- [x] Verify all three personas and regional actions on desktop, tablet, and mobile

- [x] Replace thin regional seed with differentiated data across eight Core AP markets
- [x] Preserve regional allocations and governance flags when hosted Singapore data loads
- [x] Update Core AP labels and verify country rollups, contrasts, and secondments
- [x] Simplify Regional Managing Partner navigation and compose dashboard content
- [x] Add country demand/supply selector and regional report presentation
- [x] Replace regional escalations with executive Leadership Decisions
- [x] Verify Kim dashboard interactions and ensure other personas remain unchanged
- [x] Scope all legacy persona selectors and calculations to Singapore
- [x] Preserve all regional selectors as eight-country rollups
- [x] Verify Offering Lead, Engagement Partner, and Regional Managing Partner outputs
- [x] Add reusable inline reasoning traces to shortlist, bench, guardrail blocks, and approvals without changing logic
- [x] Add shared How Atlas Works page with animated seeded audit scenarios and governance strip
- [x] Rename every user-facing soft-hold label to soft-booked without changing stored values
- [x] Reorder persona choices to Regional Managing Partner, Offering Lead, Engagement Partner
- [x] Replace the demand mismatch breakdown with demand vs supply by project
- [x] Exclude India from RMP country lists and AP-wide aggregates while preserving its seed data
- [x] Verify all four stakeholder changes across personas and viewports
- [x] Add Resource Manager persona (Mei Lin Tan) with Dashboard, Scheduling, Assignments, Reports and the new practitioner/opportunity fields
- [x] Resource Manager stage 2: org hierarchy, certs/pods, wider Scheduling views, Reports org rollup, org-structure admin
- [x] Resource Manager stage 3: private notes and two-way practitioner threads on Scheduling
- [x] Resource Manager stage 4: editable Gantt view on Scheduling
- [x] Compliance: hide raw clearance levels app-wide; show eligibility signal + disclaimer
- [x] CVs: storage, upload/view in RM detail panel, 20 generated seed CVs
- [x] Correct Resource Manager titles, cross-capability seeded books and capability-neutral scopes; verify default Scheduling and Dashboard.
- [x] Handover packs: drafts per roll-off/phase transition, edit/approve, incoming person, operate apps/runbooks
- [x] Cross-border brokering: SEA member-firm search with compliance chips, mock home-country sync, home-country Offering Lead in chain
- [x] Ask Atlas routes questions through deterministic parsers/selectors with numbers, link and provenance
- [x] Seven-minute five-persona demo path with Demo mode reset and live step checklist
