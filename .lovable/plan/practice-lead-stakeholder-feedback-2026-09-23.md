# Practice lead stakeholder feedback

## Scope
Apply the four requested presentation and reporting changes while preserving stored enum values, seeded India data, persona identities, routes, and existing skill/product views.

## Changes

1. **Soft-booked terminology**
   - Replace every visible soft-hold variant across dashboards, capacity, bench, holds, approvals, reports, digest, audit, shortlist cards, metadata, and tour-related copy.
   - Keep internal values and identifiers such as `soft-hold`, `softHoldFte`, hold functions, storage kinds, and routes unchanged.
   - Add/reuse display mapping where raw stored approval or audit values can surface.

2. **Persona display order**
   - Reorder the shared persona list to Regional Managing Partner, Offering Lead, Engagement Partner.
   - Preserve persona IDs, labels, sign-in behavior, and landing pages; the login cards and both top-bar switchers will inherit the same order.

3. **Demand vs Supply by Project**
   - Remove the opportunity role-coverage table and mismatch-reason donut from the Demand vs Supply page.
   - Remove the dedicated Capability/Clearance/Seniority mismatch types and selectors once remaining dashboard/digest consumers are moved to project-gap data.
   - Add a Singapore-scoped project selector that combines each active pipeline project’s probability-weighted required-role FTE with FTE already staffed to its matching engagement, computes gap/status using the established thresholds, and sorts largest shortage first.
   - Render a responsive horizontal grouped bar chart in the same panel, with direct labels, tooltip, status tags, and an automatic largest-shortage callout.
   - Keep the skill-set, product/platform, and weekly charts unchanged. Point the existing demand tour step at the new project view without changing the step count.
   - Confirm no Capability/Clearance/Seniority mismatch breakdown remains elsewhere.

4. **Seven-market RMP scope**
   - Introduce one shared RMP market scope containing Singapore, Malaysia, Indonesia, Thailand, Philippines, Vietnam, and Australia.
   - Apply it to country comparison, country demand/supply, regional summary metrics, pyramid, mobility, leadership context, audit scope, report market choices, historical AP rollups, and current-period report calculations.
   - Exclude India from AP aggregates and RMP selectors while leaving all India seed and historical records intact.

## Verification
- Run the project typecheck and focused selector checks.
- Verify login and top-bar persona order.
- Verify visible soft-booked terminology with no old wording rendered.
- Verify the Demand page project chart and unchanged skill/product charts on desktop and mobile.
- Verify Kim Lao sees seven countries, no India option, and AP totals exclude India.
