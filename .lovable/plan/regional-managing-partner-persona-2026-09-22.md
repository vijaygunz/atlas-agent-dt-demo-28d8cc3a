# Regional Managing Partner persona

## Scope
Add Kim Lao as a third demo persona with a regional AP dashboard and dedicated regional pages, while preserving both existing persona experiences.

## Data foundation
- Introduce an extensible `Country` type and country registry containing Singapore, Malaysia, Indonesia, Thailand, Philippines, and Vietnam, including each country’s Offering Lead.
- Add `country` to practitioners, engagements, and opportunities. Backfill current records to Singapore, then add a modest deterministic set of people, engagements, opportunities, allocations, and independence flags for each additional country.
- Add a persisted cross-border secondments table and typed dataset with practitioner, origin, destination, week range, and proposed/approved status.
- Extend the locked server data gateway, row mappers, hydration, persistence allowlists, and generated database types for the new fields/table. Keep the current demo-only sign-in and security model unchanged.

## Regional calculations
- Add deterministic selectors for region-wide utilisation, bench, probability-weighted pipeline, and independence breaches.
- Add per-country utilisation, projected margin, bench days, pyramid deviation, open pipeline, Offering Lead, status, and a composite attention score sorted worst-first.
- Add cross-border secondment and escalated-approval selectors. Regional escalation includes Manager-and-above confirmations or any item with a failed guardrail.
- Add deterministic regional pyramid actual-versus-plan calculations. No AI or nondeterministic numeric calculation will be introduced.

## Persona and navigation
- Add “Kim Lao — Regional Managing Partner, AP” to demo login and persona switching.
- Reuse the current shell with a regional navigation set: Dashboard, Country Comparison, Cross-Border Mobility, Escalated Approvals, Regional Pyramid, Reports, and Audit Log.
- Route `/dashboard` to a dedicated regional dashboard only for Kim; retain existing Offering Lead and Engagement Partner dashboard behavior unchanged.

## Regional experience
- Build a regional dashboard with greeting/headline, four AP metrics, ranked country summary, regional escalations, active/proposed mobility, priorities, quick actions, and activity.
- Add `/country-comparison` with sortable country metrics and consistent status tags.
- Add `/cross-border-mobility` with all secondments and Approve/Reject actions for proposed entries; decisions update the secondment, approvals record, and audit trail.
- Add `/escalated-approvals` using the existing approval card and mandatory-rationale decision pattern, filtered to regional-signoff items.
- Add `/regional-pyramid` with actual versus approved grade mix for all seeded countries.
- Give each new page unique metadata and preserve the existing visual system, dark mode, desktop layout, tablet navigation, and mobile drawer.

## Verification
- Validate deterministic selector outputs and persistence mappings.
- Exercise Kim’s login, dashboard, all regional routes, sortable comparison, mobility approval/rejection, escalated approval decisions, persona switching, and unchanged existing-persona dashboards.
- Check desktop, tablet, and mobile for overflow, readable charts/tables, route errors, and console errors.
