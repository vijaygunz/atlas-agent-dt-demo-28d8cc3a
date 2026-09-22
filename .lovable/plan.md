# Demand vs Supply by Skill Set

## Goal
Add a skill-set capacity view to the Practice Manager’s existing Demand vs Supply page without changing its current sections, filters, or behavior.

## Implementation

1. **Extend the shared data model**
   - Add a reusable `SkillSet` type with the eight requested values and a canonical `SKILL_SETS` list.
   - Add `skillSet` to every practitioner and every opportunity required role.
   - Give the 120 seeded practitioners a deterministic, deliberately uneven distribution, with Full Stack and Back End more common and Architects and Integration Developers scarcer.
   - Assign required-role skill sets deterministically, weighted so the seeded pipeline produces meaningful shortages in the scarcer categories while preserving the existing grades, skills, clearances, and demand story.

2. **Migrate and backfill persisted demo data**
   - Add a constrained `skill_set` column to `practitioners`, backfill all existing rows with the same deterministic weighted assignment used by the local seed, then make it required.
   - Backfill each object in `opportunities.required_roles` with its seeded `skillSet` value.
   - Preserve the existing locked-down table permissions and server-only data gateway.
   - Update row mappers and regenerate database types so local seed data and persisted data have the same shape.

3. **Add the selector**
   - Implement `getDemandSupplyBySkillSet()` returning all eight skill sets, sorted by descending gap.
   - Calculate demand as average weekly probability-weighted role FTE across the portion of each open opportunity falling inside the next 13 weeks.
   - Calculate supply as average weekly remaining practitioner FTE across the same 13 weeks, after leave and existing confirmed or soft-hold allocations.
   - Round demand, supply, and `gap = demandFTE - supplyFTE` to one decimal and classify each row as `critical` (>2), `watch` (>0), or `healthy` (≤0).

4. **Add the chart only to Demand vs Supply**
   - Insert a full-width card immediately above the existing weekly chart section.
   - Add a generated one-line callout naming the top one or two positive-gap skill sets.
   - Render a horizontal grouped Recharts bar chart on one shared FTE axis, with direct FTE labels on both bars and a Demand/Supply legend using existing categorical chart colors.
   - Show a separate status tag beside each skill-set label using existing destructive, warning, and success/neutral tokens.
   - Add a tooltip with exact demand, supply, and signed gap values.
   - Keep all eight rows readable on desktop, tablet, and mobile. Skip row-click filtering so the existing opportunity table remains unchanged.

5. **Validate**
   - Confirm all seeded and persisted practitioner/role records have valid skill sets.
   - Verify selector ordering, arithmetic, thresholds, and the generated callout.
   - Check the Demand page in light/dark mode at desktop, tablet, and mobile sizes, ensuring labels, tags, bars, legend, and tooltips remain legible without overflow.
   - Confirm the pre-existing weekly charts and opportunity table are unchanged.

## Technical notes
- No new page filter is added, and the Capacity page remains untouched.
- The comparison uses average weekly FTE for both demand and supply, ensuring both bars share a meaningful unit and scale.
- Existing semantic `destructive`, `warning`, and `success` tokens provide status colors; chart series use `chart-1` and `chart-2` instead.
