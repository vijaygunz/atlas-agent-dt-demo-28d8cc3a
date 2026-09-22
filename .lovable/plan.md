# Guided demo tour patch

## Summary
Extend the existing presenter-controlled driver.js tour without changing its controls or allowing it to perform actions. The presenter will still make every persona switch, endorsement, approval, and other decision manually.

## Changes
- Update the opening login caption for all three personas and the regional executive view; retain the renamed Offering Lead and Engagement Partner labels throughout.
- Add precise tour markers to Kim Lao’s login card, the highest-gap skill-set row, the first Bench proposal reasoning toggle, the blocked guardrail reasoning toggle, and Kim’s Country Comparison, country gap, and Leadership Decisions sections.
- Extend the current sequence in-place:
  1. Existing login, Offering Lead dashboard, metrics, and Capacity stops.
  2. Highest demand/supply gap row.
  3. Existing Bench endorsement, followed by its reasoning trace.
  4. Existing Engagement Partner switch, request, shortlist, and guardrail story, followed by the blocked guardrail reasoning trace.
  5. Presenter-driven switch to Kim Lao, then Country Comparison, Demand vs Supply by Country, and Leadership Decisions.
  6. Existing Reports stop remains final.
- Keep Back, Next, Skip tour, End tour, rerun behavior, route navigation, and dynamic progress counting from driver.js unchanged.

## Technical details
- Give `ReasoningTrace` an optional tour marker prop so only the requested instances are targetable.
- Use existing route waits and selector fallback behavior; no tour step will invoke application controls or mutate state.
- Verify the full sequence and progress total on desktop, tablet, and mobile, including manual persona switches and missing/changed action states.
