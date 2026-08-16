## Why

The shared `DataTable` primitive (used by the users, groups, students, and
competencies management screens) has no sorting or pagination — every list
renders every row in server order, with only the live keyword filter to
narrow it down. As lists grow, that's both hard to scan (no way to sort by a
column) and heavy to render (no page size cap). Building it once into
`DataTable` means every current and future screen on the primitive inherits
it for free, matching how `FieldLabel`/the `forms` capability already
centralizes the required-field marker.

## What Changes

- **Sorting**: clicking a column header toggles ascending/descending sort on
  that column, with a direction indicator (icon) on the active column.
  Columns opt in per-column (`sortable`); a column with non-textual `render`
  output can supply a separate sort accessor. All client-side.
- **Pagination**: a page-size selector with **10 / 20 / 30 / Tots** (default
  **20**; "Tots" shows every row unpaged), plus previous/next controls and a
  page indicator at the bottom of the list. All client-side.
- **Combined pipeline**: the existing live keyword search stays first in the
  pipeline — **filter → sort → paginate** — so sorting and paging always act
  on the already-filtered set, and changing the filter or sort resets back to
  page 1.
- **Mobile (card view)**: since the stacked card layout has no clickable
  column headers, add a "ordena per…" sort-field dropdown (plus the existing
  direction toggle) alongside the same pagination controls used on desktop.
- All four current `DataTable` consumers (users, groups, students, catalog of
  competencies) inherit this automatically and will be spot-checked for fit
  (e.g. sensible default-sortable columns, no odd interaction with existing
  toolbars/row-extras).
- `CLAUDE.md`'s "Data-management screens" section is updated so sorting +
  pagination become part of the documented standard for this pattern, not an
  undocumented add-on.

## Capabilities

### New Capabilities
- `data-table`: the shared `DataTable` primitive's own behavior — sorting,
  pagination, and how they combine with the existing live filter — analogous
  to how the `forms` capability owns `FieldLabel`'s required-marker
  convention. Existing screens are covered by adoption scenarios here rather
  than by editing each screen's own capability spec, since their specs
  already describe the pattern generically ("the shared data-management
  pattern") without enumerating every primitive behavior.

### Modified Capabilities
(none — `users`, `groups`, `students`, `competencies` already describe their
screens generically as following "the shared data-management pattern" and
don't enumerate sort/pagination today, so nothing there needs to change to
stay accurate; they inherit this transparently through the primitive.)

## Impact

- **Modified**: `components/data-table.tsx` (sorting state, pagination
  state, the filter→sort→paginate pipeline, header click handlers + sort
  icons, pagination controls, mobile sort-field dropdown), and its
  `DataTableColumn<T>` type (new `sortable`/sort-accessor fields).
- **Verified, not changed in behavior**: the four existing consumers
  (`users-admin.tsx`, `groups-admin.tsx`, `students-manager.tsx`,
  `competencies-admin.tsx`) — checked that each still renders correctly with
  sorting/pagination and that column configs make sense for it (e.g. marking
  the right columns sortable).
- **Docs**: `CLAUDE.md`'s "Data-management screens" section.
- **No migration, no API changes** — purely client-side list presentation.
- **Out of scope**: the Avaluació grade matrix (a 2D grid, not a `DataTable`)
  and the snapshot history (not a `DataTable`) — neither uses this primitive.
