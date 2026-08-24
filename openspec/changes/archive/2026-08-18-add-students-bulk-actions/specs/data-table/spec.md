## ADDED Requirements

### Requirement: DataTable offers optional, controlled row selection
`DataTable` SHALL support an optional row-selection mode, activated only when
the consumer passes a selection prop; when omitted, the table renders exactly
as it does today (no checkbox column, no behavior change). When active, the
table SHALL render a checkbox per row (in the desktop table and in each
mobile card) and a header checkbox that selects or deselects every row in the
current filtered-and-sorted result set (not only the rows on the current
page). The header checkbox SHALL show an indeterminate state when some, but
not all, of the filtered-and-sorted rows are selected. Selection state SHALL
be controlled by the consumer, keyed by each row's `rowKey`, so it is not
reset by re-renders and is entirely owned by the screen using it.

#### Scenario: Selection UI is absent when not activated
- **WHEN** a `DataTable` consumer does not pass the selection prop
- **THEN** no checkbox column or header checkbox renders, and the table's
  filter, sort, and pagination behave exactly as without selection support

#### Scenario: A row checkbox toggles that row's selection
- **WHEN** a user checks or unchecks a single row's checkbox
- **THEN** that row's key is added to or removed from the consumer's selected
  set, and only that row's checked state changes

#### Scenario: The header checkbox selects or deselects all filtered rows
- **WHEN** a user checks the header checkbox
- **THEN** every row in the current filtered-and-sorted result set becomes
  selected, including rows not on the currently visible page

#### Scenario: The header checkbox shows indeterminate for a partial selection
- **WHEN** some but not all rows in the current filtered-and-sorted result set
  are selected
- **THEN** the header checkbox renders in an indeterminate state (neither
  fully checked nor unchecked)

#### Scenario: Mobile cards expose the same selection
- **WHEN** a user views a selection-enabled `DataTable` on a narrow (mobile)
  viewport
- **THEN** each stacked card shows its own checkbox driving the same
  selection state as the desktop table's row checkboxes

### Requirement: Selection persists across search, sort, and page changes
Selection SHALL be tracked by `rowKey`, not by page position, so changing the
search query, the active sort, or the current page SHALL NOT clear or alter
which rows are selected — including a selected row currently hidden by the
active filter, which SHALL remain selected (though not visibly checked) until
explicitly deselected. `DataTable` SHALL offer an explicit "esborra selecció"
control, visible whenever at least one row is selected, that clears the
entire selection.

#### Scenario: Selection survives a search query change
- **WHEN** a user selects one or more rows and then changes the search query
  such that some selected rows no longer match
- **THEN** those rows remain selected (counted in the consumer's selected set)
  even though they are no longer visible

#### Scenario: Selection survives sorting and pagination changes
- **WHEN** a user selects rows and then changes the active sort or navigates
  to a different page
- **THEN** the previously selected rows remain selected

#### Scenario: "Esborra selecció" clears the whole selection
- **WHEN** a user activates the "esborra selecció" control
- **THEN** every row becomes deselected, regardless of the current filter,
  sort, or page
