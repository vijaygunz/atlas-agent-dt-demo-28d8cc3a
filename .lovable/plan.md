# Rename demo personas and approval roles

## Changes
- Replace every visible “Practice Manager” label with “Offering Lead”, including Priya’s title, dashboard copy, reports, audit views, approvals, holds, shortlist messages, and guided-tour captions.
- Replace every visible “Project Manager” label with “Engagement Partner”, including Daniel’s title, dashboard copy, requests, reports, audit views, holds, metadata, and guided-tour captions.
- Rename the separate approval-chain “Engagement Partner” / generic “Partner” role to “Client Partner” wherever it describes approval, sign-off, margin authority, escalation, or a partner-level assignment.
- Preserve all internal persona IDs, route paths, field names, branching behavior, data structures, and access rules.

## Technical details
- Existing display-string unions used by Reports and Audit will adopt the new labels while retaining the same conditional behavior.
- Approval-chain role comparisons will use the new visible role strings without changing chain order or decision logic.
- Existing seeded and persisted records are not structurally migrated; only generated and rendered labels change.

## Validation
- Search the full source tree for any remaining user-facing old labels or ambiguous approval-role copy.
- Verify login, both persona dashboards, persona switching, approvals/holds, reports, audit views, and guided-tour text at desktop and mobile widths.
