# SEA screen standards

Applies to every `/sea/...` screen. AP styles and routes remain separate. Shared components live in `src/components/sea`; import the named components from `standards.tsx`.

## Layout and numbers
- Use the workspace's single global filter bar and shared `PageHeader`: title, purpose, actual last-refreshed time and actions. Page sections are unframed, spaced 24px apart.
- Tables use 36px rows. Numeric columns are right-aligned, tabular, and carry units (`h`, `%`, `FTE`, people, roles). Use `HoursCell` for hours and a secondary percentage.
- Hours are primary; never replace them with percentages. Respect each person's contracted working pattern and the shared regional capacity rules.
- Use `MetricInfo` on every numeric metric (or a column-level information control for repeated cells). Its popover includes a definition, the current SEA region threshold, and **How was this calculated?** with the formula/source. Do not invent evidence or refresh times.

## Fixed meanings
| Utilisation | Meaning | Token |
| --- | --- | --- |
| >100% | Over capacity | `sea-over` (red) |
| 80–100% | Well booked | `sea-good` (green) |
| 50–79% | Partly booked | `sea-partial` (amber) |
| <50% | Low bookings | `sea-low` (grey) |

Fractional values use continuous boundaries: 50 ≤ value < 80 is amber. Non-finite values are unknown, not zero.

Use `StatusChip`: Sold solid; High Win dark hatch; Medium Win light hatch; Low Win outline; Leave grey; Public holiday dotted. Each carries text and an icon. Patterns and colour never replace labels. Colour, pattern and focus values are semantic CSS tokens in `src/styles.css`; no component hardcodes colours.

## Edits and recovery
- `useUnsavedChanges` keeps a draft history with undo/redo, Ctrl+Z and Ctrl+Shift+Z. Use `BulkActionBar` for save/discard/history controls. Keyboard shortcuts do not intercept native text-input undo.
- Warn on router navigation and browser close while dirty. Keep the draft after save failure and render `ErrorPanel` explaining what failed, where, and how to fix it.
- Persist saved batches with the underlying workflow. Each batch records before/after, actor and time, is reversible for 24 hours, and audits reversal. Never use undo to bypass approval/independence rules. `UndoToast` is the control, not the persistence layer.
- Admin settings use the same safety pattern and a browser-local audited 24-hour reversal. This remains prototype access control, not production authorization.

## Keyboard and accessibility
- Visible two-pixel focus ring with offset. Logical focus order, named controls, semantic headings, one main region, and labels for icon-only actions.
- `?` opens the shortcut sheet outside text fields; Escape closes sheets/popovers. Respect reduced motion.
- Design for WCAG AA in light/dark: 4.5:1 normal text, 3:1 large text and control boundaries. Status text uses high-contrast tokens rather than low-opacity text.

## States and performance
- All pages define loading (`LoadingState`), empty (`EmptyState`) and error (`ErrorPanel`) states. Pending/error route states share the workspace header and filter bar.
- Shell-stage modules use the shared empty placeholder; do not present placeholder data as working functionality. Preserve the functional Admin settings.
- `VirtualList` renders only visible 36px rows with overscan and exposes the full list size to assistive technology. Searchable filters reuse the existing virtual multi-select.
- Filter 3,000 people in under 300ms after seed generation. Measure the real selector and retain a performance regression test. Avoid nested per-person scans.

## Export
- `ExportMenu` offers Excel and CSV for the **current filtered view**, never the unfiltered pool.
- Callers provide an explicit safe-column allowlist; never infer fields from records. Neutralise spreadsheet formula prefixes; preserve names, employee IDs and skill data values. Browser-load ExcelJS only on export and show recoverable errors.
- Use actual units in column headers and locale formatting in display; exported numeric cells remain numeric.