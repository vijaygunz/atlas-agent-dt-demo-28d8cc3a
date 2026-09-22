# Demand vs Supply by Product/Platform

## What will change
- Add the six platform values to the shared data model, with one platform per practitioner and required opportunity role.
- Persist practitioner platform assignments and backfill opportunity role data without changing existing records or permissions.
- Seed an uneven mix: Salesforce and SAP are common, Sitecore and Oracle are scarce, and Sitecore pipeline demand deliberately exceeds supply.
- Add `getDemandSupplyByProduct()` using the same 13-week, probability-weighted demand and remaining-capacity calculation as the skill-set selector.
- Add a separate full-width product/platform chart immediately below the skill-set chart, reusing its bars, status tags, labels, tooltip, responsive behavior, and semantic colors.

## Technical details
- Practitioner platform is stored as a constrained flat value; required-role platform remains inside the existing `required_roles` JSON data.
- Rows sort by descending gap and use the existing thresholds: critical above 2 FTE, watch above 0, healthy at or below 0.
- The callout names the one or two platforms with the largest positive gaps.
- Existing weekly demand/supply, mismatch reasons, opportunities table, and Capacity filters remain untouched.

## Validation
- Confirm at least one deliberate critical platform mismatch from the seeded data.
- Verify chart labels, tooltips, callout, and no horizontal overflow on desktop, tablet, and mobile.
- Run the existing type check.
