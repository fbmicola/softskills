# data-table Specification

## Purpose

Holds the shared, presentation-level conventions for the `DataTable` primitive
used across every list/CRUD management screen, so sorting, pagination, and
their interaction with the live keyword filter behave identically everywhere
and are inherited automatically rather than reimplemented per screen.

## Requirements

### Requirement: Sortable column headers toggle ascending/descending with a direction indicator
Clicking a sortable column's header SHALL sort the list by that column: the
first click on a column sorts ascending; clicking the same (already-active)
column again toggles to descending, and clicking it again toggles back to
ascending — a two-state toggle, not a three-state cycle back to unsorted. The
active sort column SHALL show a direction indicator (an icon) reflecting
ascending or descending. Marking a column sortable is optional per column; a
column not marked sortable SHALL render as plain header text with no click
affordance and no indicator.

#### Scenario: Clicking an unsorted sortable column sorts ascending
- **WHEN** a user clicks a sortable column's header while no sort is active
- **THEN** the list sorts by that column ascending and the header shows an
  ascending direction indicator

#### Scenario: Clicking the active column toggles direction
- **WHEN** a user clicks the currently active sort column's header again
- **THEN** the sort direction toggles (ascending becomes descending, or
  descending becomes ascending) and the indicator updates to match

#### Scenario: A non-sortable column has no click affordance
- **WHEN** a `DataTable` column is not marked sortable
- **THEN** its header renders as plain text, is not clickable, and never
  shows a direction indicator

### Requirement: Sort comparison is type-aware, with empty values sorting last
Sorting SHALL compare numeric values numerically and text values
case-insensitively, regardless of direction. A row whose value for the active
sort column is empty, `null`, or `undefined` SHALL sort after every row with a
value, in both ascending and descending order.

#### Scenario: A numeric column sorts numerically
- **WHEN** a sortable column's values are numbers
- **THEN** sorting orders them by numeric value, not by their stringified text

#### Scenario: A text column sorts case-insensitively
- **WHEN** a sortable column's values are text differing only in case
- **THEN** sorting treats them as equivalent for ordering purposes

#### Scenario: Empty values sort to the end in either direction
- **WHEN** the active sort column has some rows with an empty/null value and
  some with a value
- **THEN** the empty-value rows appear after the valued rows whether the sort
  is ascending or descending

### Requirement: The list paginates with a page-size selector including "Tots"
A `DataTable` SHALL paginate its rows with a page-size selector offering 10,
20, 30, and "Tots" (all), defaulting to 20. Selecting "Tots" SHALL show every
row unpaged. Below the list, previous/next controls and a page indicator
(e.g. "Pàgina X de Y") SHALL let the user navigate pages when paginated.

#### Scenario: The list is paginated at 20 rows by default
- **WHEN** a `DataTable` with more than 20 rows first renders
- **THEN** only the first 20 rows (per the current filter/sort) are shown,
  with pagination controls to reach the rest

#### Scenario: Selecting "Tots" shows every row
- **WHEN** a user selects the "Tots" page-size option
- **THEN** every filtered/sorted row renders without pagination

#### Scenario: Previous/next navigate pages
- **WHEN** a user activates the next (or previous) control
- **THEN** the list shows the next (or previous) page of rows and the page
  indicator updates accordingly

### Requirement: The list pipeline is filter, then sort, then paginate
A `DataTable`'s live keyword filter, sorting, and pagination SHALL compose in
that fixed order: filtering narrows the rows first, sorting orders the
filtered rows, and pagination slices the filtered-and-sorted rows. Changing
the search query, the active sort, or the page size SHALL reset the current
page back to the first page. If the filtered/sorted set becomes smaller than
the current page's range (e.g. after narrowing the search), the current page
SHALL be brought back within range rather than showing an empty page.

#### Scenario: Sorting acts only on the filtered rows
- **WHEN** a keyword filter is active and a sortable column is clicked
- **THEN** only the rows matching the filter are sorted and paginated —
  filtered-out rows never reappear

#### Scenario: Changing the search query resets to page 1
- **WHEN** a user is on a page other than 1 and changes the search query
- **THEN** the list returns to page 1 of the new filtered results

#### Scenario: Changing the sort resets to page 1
- **WHEN** a user is on a page other than 1 and changes the active sort
  column or direction
- **THEN** the list returns to page 1 of the newly sorted results

#### Scenario: Narrowing results brings an out-of-range page back into range
- **WHEN** a user is on a later page and a filter/sort change leaves fewer
  pages than the current page number
- **THEN** the list shows the last available page instead of an empty one

### Requirement: Mobile card view offers equivalent sort and pagination controls
The stacked mobile card layout SHALL offer a "Ordena per…" control listing
the sortable columns (plus an implicit unsorted default) alongside a
direction toggle, and the same pagination controls used by the desktop
table — since it has no clickable column headers of its own. The mobile sort
control and the desktop header clicks SHALL drive the same underlying sort
state — there is one sort behavior, exposed two ways.

#### Scenario: Mobile offers a sort-field control
- **WHEN** a user views a `DataTable` on a narrow (mobile) viewport
- **THEN** an "Ordena per…" control lists the sortable columns and a
  direction toggle is available alongside it

#### Scenario: Mobile and desktop share sort state
- **WHEN** a sort is set via the mobile "Ordena per…" control
- **THEN** viewing the same table at desktop width shows the same column
  sorted in the same direction, and vice versa

#### Scenario: Mobile shows the same pagination controls
- **WHEN** a user views a paginated `DataTable` on a narrow viewport
- **THEN** the same previous/next, page indicator, and page-size controls are
  available as on desktop

### Requirement: Existing management screens inherit sorting and pagination through the shared primitive
The users, groups, students, and competency-catalog management screens SHALL
inherit sorting and pagination automatically through the shared `DataTable`
primitive, without per-screen sort/pagination code. A column whose rendered
content has no reasonable default sort order (e.g. an avatar image, a live
checkbox) SHALL remain unmarked as sortable on that screen rather than being
given an arbitrary sort behavior.

#### Scenario: Management screens show sortable headers and pagination
- **WHEN** an admin opens the users, groups, students, or competency catalog
  screen
- **THEN** its sortable columns are clickable with a direction indicator and
  the list is paginated per the shared behavior, with no screen-specific
  implementation

#### Scenario: A non-textual column stays unsortable
- **WHEN** a screen has a column with no reasonable default sort order (such
  as a photo or a live checkbox)
- **THEN** that column is not marked sortable and shows no sort affordance,
  while the rest of that screen's columns behave normally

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
