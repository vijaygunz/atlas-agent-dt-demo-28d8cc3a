# Add reusable reasoning traces

## Goal
Add one consistent, closed-by-default inline explanation that narrates Atlas’s existing deterministic decisions. It will expose real inputs and outcomes without changing matching, ranking, approval, or guardrail behavior.

## What will change

### Reusable component
- Create a `ReasoningTrace` component with a compact “How did Atlas decide this?” trigger.
- Expand inline beneath the trigger, never in a modal.
- Render numbered steps with `passed`, `failed`, or neutral states using existing semantic green, red, border, and text tokens.
- Include an explicit final result step and accessible expanded/collapsed state.

### Shortlist candidate cards
- Add a trace to each candidate card using the candidate’s actual rank, shortlist size, filtering counts, and the four existing fit factors.
- Narrate the existing sequence: eligibility filtering, independence clearance, factor comparison, and final rank.
- Reuse the exact factor details already calculated; do not calculate a second score or alter ordering.

### Bench proposal cards
- Add a trace beside the Atlas proposal and update it when the selected option changes.
- Narrate the checks already used for that option: available bench capacity, opportunity/capability/skill/grade/clearance fit, reusable internal-work fit, or pipeline learning gaps.
- Store only explanatory metadata derived alongside the existing option calculation; leave option generation and selection unchanged.

### Guardrail blocks and approvals
- Add the trace to blocked or passing allocation checks in Holds and Economics, listing only checks that actually run there and their real values.
- Convert the Approvals inbox’s flat guardrail cards into the same expandable numbered trace, preserving every existing independence, margin, clearance, and client-constraint result.
- Make failed checks visually distinct with the existing destructive status token and preserve the existing approval/override behavior.

## Technical details
- Use the project’s existing Radix collapsible and Button components.
- Introduce a small shared trace-step type so shortlist, bench, holds, economics, and approvals provide data in one format.
- Extend recommendation result objects only with narration fields computed from values already used by the deterministic logic.
- No AI calls, new persistence, scoring changes, ranking changes, guardrail changes, or layout redesign.

## Verification
- Confirm every trace starts closed, expands inline, collapses again, and shows factual values matching the visible recommendation or block.
- Verify shortlist rank/order, bench options, hold confirmation gating, economics override gating, and approval decisions behave exactly as before.
- Check desktop, tablet, and mobile widths for wrapping and overflow, then run the existing type check.
