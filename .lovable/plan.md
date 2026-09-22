# Regional Managing Partner dashboard consolidation

## What will change
- Reduce Kim Lao’s sidebar to Dashboard, Reports, and Audit Log only. Existing regional detail routes remain intact but are no longer presented as menu destinations.
- Recompose Kim’s dashboard into an executive flow: strategic headline, regional utilisation/margin/pipeline/independence metrics, prominent country comparison, country demand-versus-supply, compact mobility, Leadership Decisions, then Reports and Ask Atlas actions.
- Make each country row selectable. Expand its utilisation trend, grade pyramid, and margin health inline using the existing chart patterns and selectors.
- Replace the mobility management table on the dashboard with a regional summary and an inline details disclosure.
- Rename and narrow escalations to Leadership Decisions. Exclude routine allocation confirmations and retain only significant margin overrides, independence remediation, structural pyramid rebalancing, and multi-person mobility programmes. Decisions will require rationale and offer Approve, Decline, or Request more information.
- Add the country demand-versus-supply view to Reports for Kim, following the existing year and quarter selection.

## Technical details
- Add `getDemandSupplyByCountry()` with the same demand, supply, gap, and status shape used by existing gap selectors, deriving countries from seeded profiles rather than a fixed list.
- Extend the regional summary with projected margin, calculated from existing engagement data.
- Reuse existing utilisation and pyramid selectors with a country filter; extract focused chart components where needed rather than duplicating calculations.
- Keep existing Offering Lead and Engagement Partner navigation, dashboard output, and data unchanged.

## Verification
- Check Kim’s three-item navigation and all dashboard expansions at desktop, tablet, and mobile sizes.
- Exercise each Leadership Decision action, including mandatory rationale and audit persistence.
- Confirm Reports shows the country demand-versus-supply section only for the regional persona and responds to period controls.
- Recheck the other two personas for unchanged navigation and dashboards.
