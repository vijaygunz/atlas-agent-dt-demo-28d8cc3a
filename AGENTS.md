<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- `books.ts` isolates ownership/cover selectors over AP data from legacy managers; demo access flags are not production authorization.
- Resource Manager fields (resourceManager, travel/work/industry preferences, pipelineStage) are derived deterministically from record IDs in `src/data/rm-fields.ts` on seed and on hydration, not stored in the database — keeps hosted rows and local seed consistent without a migration.
- Resource Manager ownership is always re-derived from country and stable practitioner ID, never capability, during enrichment — prevents stale single-practice books after hydration.
- Resource Manager views compose existing selectors in `src/data/resource-manager.ts`; no new scoring or capacity logic lives there.
- Org hierarchy (BU → Portfolio → Offering, one Offering per Capability) lives in `src/data/org-hierarchy.ts`, persisted in browser storage; record org fields are re-derived from it on every change and after data hydration so Scheduling and Reports read one source.
- Resource Manager notes (private notes + two-way threads) live in `src/data/notes.ts`, stored in browser storage and not audit-logged, since notes are not resourcing decisions; private notes render only inside the Resource Manager Scheduling panel.
- Scheduling Gantt edits never mutate allocations: allocation drags become pending approvals via `src/data/gantt.ts`; only opportunity (pipeline) dates change directly, because they are planning data.
- Clearance levels are never rendered: screens show only a computed meets/does-not-meet signal plus a disclaimer, via `src/data/clearance.ts`; matching still uses the raw levels.
- CVs: files in the private `practitioner-cvs` bucket, references in `practitioner_cvs` (service-role only); all access via `src/lib/cv.functions.ts` with signed URLs, shown only in the Resource Manager detail panel.
- Practitioner self-service (persona, applications, self-reported preference edits) lives in `src/data/practitioner-self.ts`, stored in browser storage; applications never create allocations — the Resource Manager progresses them via the normal shortlist flow.
- Allocation percent is a share of the person's own working-day pattern; shared availability calculations live in `src/data/definitions.ts` so tiles, reports and weekly displays use identical capacity rules.
- Role fill scoring (skill adjacency + grade, 60%/90% bands, upskill plans) lives in `src/data/role-fill.ts`; decisions are browser-local and never create allocations, matching the propose-then-confirm rule.
- Practitioner schedule change requests live in `src/data/schedule-requests.ts` (browser storage); RM approval is recorded and audited but never mutates allocations.
- Pipeline profiling (`src/data/pipeline-profile.ts`) is arithmetic over opportunity required roles and grade day rates; no stored profile data.
- Margin vs Target (`src/data/margin-target.ts`) composes economics projected margins and pipeline profiling; the practice target is a browser-local planning setting.
- Practitioner extras (skills basis, skill submissions, YTD vs grade KPI, time breakdown) live in `src/data/practitioner-extras.ts`; YTD is estimated from the market-level history series, and submissions never change the roster record.
- RM alerts (`src/data/alerts.ts`) are read-only computations over allocations, leave and open demand; master-schedule drag-drop reuses role-fill decisions.
- Firm-wide pool (`src/data/firm-pool.ts`) appends regional people, engagements and allocations after the Singapore seed, using its own RNG, and never adds Singapore records — keeps the Offering Lead's Singapore numbers unchanged.
- Rich profiles (graded skills, certifications, project history, interests, 26-week availability) are derived deterministically in `src/data/profile.ts`; `Practitioner.skills: string[]` stays the matching key so matching is unaffected.
- Opted-out interests are returned only to the person's career coach via `getProfile(id, viewerName)`.
- `explain(metricId)` in `src/data/provenance.ts` remains the provenance registry; availability and demand entries delegate to `src/data/definitions.ts` to avoid duplicate definitions.
- `src/data/open-demand.ts` composes scoped unfilled sold/pipeline rows and shared definitions; pending proposals never remove open demand, keeping planning separate from confirmed staffing.
- Engagement Manager views (`src/data/em.ts`) compose allocations, economics and a hand-authored open-role plan; risk actions only create browser-local requests/approvals (never allocations), and margin-floor exceptions route to the Client Partner.
- Coach views (`src/data/coach.ts`) read profiles with the coach as viewer (so opted-out interests are visible) and never expose restricted HR fields; recommendations create pending 'Coach recommendation' approvals, never assignments or practitioner contact.
- Pursuit Lead capability queries (`src/data/capability-query.ts`) return counts only; names require a per-capability Practice Manager drill-down approval and every name view is audited. Strict counts only certified/manager-validated evidence.
- Handover packs (`src/data/handover.ts`) are deterministic drafts stored in browser storage; approval is audited and never changes allocations.
- Cross-border brokering (`src/data/cross-border.ts`) uses rule-based compliance checks and a mock home-country sync; cross-border confirmations add a home-country Offering Lead step in `requestConfirmation`.
- Ask Atlas tries `src/data/ask-router.ts` (deterministic parsers/selectors with provenance) first; only unmatched questions go to the AI, and failure says the data can't answer it.
- The scripted demo path lives in `src/data/demo-path.ts`: reset clears `atlas-*` browser storage (except session) and seeds the starting state; the won demo pursuit materialises its operate engagement lazily from `getPortfolio`, with team rows as soft-holds only.
- `getApWorkforce()` lazily extends the full-firm roster without altering story arrays; India stays legacy-only. `workforce-org.ts` owns canonical OfferingPortfolio → Offering → SubOffering IDs separately from editable legacy reporting groups, preserving screens.
- `workforce-fields.ts` enriches seed/hydrated records with levels and lifecycle fields; full-firm capacity uses contractedFte, and leavingDate is restricted like noticePeriod. Shared calendar helpers date all weeks; FY week one contains 1 June.

- Bench ageing, six-week work-ahead segments and 26-week reconstructed/planned trends compose shared availability in `src/data/bench.ts`; dashboard tiles and RM age filters reuse the same streak rules, and tentative work never becomes a confirmed booking.
- Calendar and contractor count preferences live in workforce-settings; workforce-review composes lifecycle/check selectors, while shared weeklyAvailability owns inclusive employment-day capacity. Refresh status records actual client hydration/poll events, never simulated HR runs.
- RM report tabs share shell navigation and status; `/rm/$tab` composes existing filtered selectors, while availability-roster reuses weeklyAvailability and exports only an explicit safe-field allowlist via browser-loaded ExcelJS.
- `rm-reports.ts` composes shared weekly capacity for report aggregates; narratives are deterministic, pod leaders use existing assignments (missing remains explicit), and pod demand is overlapping sourcing scope, never a staffing assignment.
- Localization uses the AST presentation transform in `scripts/localization-transform.mjs` and an extracted English catalogue; regenerate it with `locales:extract` after copy changes, never translate business enum keys or seeded names/skills. Locale JSON files load eagerly with `_meta` excluded from translation resources; localized pseudo resources retain the selected script/font. Validate complete catalogues and interpolation with `locales:check`. Per-persona language profiles are separate from demo resets and shared with Teams preview; they are demo preferences, not production authorization.

- Admin prototype policy is separate from persona/profile records in admin-policy; normal Admin route navigation is guarded but browser-local roles are never production authorization.
- admin-calendar owns fictional home-country holidays and organisation calendar defaults; shared weekly/day capacity excludes holidays, while admin-changes records configuration AuditEvents and history.

- SEA Mass update composes grid/upload plans and their shared 24-hour conflict-checked reversal; per-role booking status/activity overrides preserve opportunity win bands and AP behavior.
