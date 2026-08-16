## Context

`components/data-table.tsx` today does exactly one client-side transform —
live keyword filtering — then renders `filtered` twice: once as stacked
mobile cards (`md:hidden`) and once as a real `<table>` (`hidden md:block`).
Both branches read the same `filtered` array, so anything added to the
pipeline (sort, then paginate) naturally applies to both renderings without
duplicating logic per breakpoint.

The four current consumers (`users-admin.tsx`, `groups-admin.tsx`,
`competencies-admin.tsx`, `students-manager.tsx`) all pass a
`DataTableColumn<T>[]` where `render` mostly returns plain strings, but two
columns are notably non-textual: students' "Foto" (an `Avatar`) and
"Promociona" (a checkbox), and groups' "Observadors" returns a raw `number`
(sortable numerically, but the existing default text-derivation via
`stringify()` would still work — it's just not the *comparison* you want for
numeric sort, which needs numeric not lexical ordering). No `Select` UI
primitive exists yet in `components/ui`; the codebase's convention for a
plain dropdown is a manually-styled native `<select>` (see the login-method
picker in `users-admin.tsx`).

## Goals / Non-Goals

**Goals:**
- Add sorting and pagination once, inside `DataTable`, so every consumer
  inherits them without per-screen code.
- Keep the pipeline predictable: filter → sort → paginate, always in that
  order, with page reset to 1 whenever the filtered/sorted set changes shape
  (new query, new sort, new page size).
- Give mobile card view equivalent capability (sort + paginate) despite
  having no clickable header row.
- Verify the four existing consumers still make sense under this (right
  columns sortable, no accessor needed for plain-text columns, a couple of
  non-textual columns explicitly excluded or given an accessor).

**Non-Goals:**
- No server-side sorting/pagination (data is already fetched whole per
  screen; these lists are classroom/institute-scale, not paginated at the
  DB level).
- No persisting sort/page-size choice across navigations or sessions — resets
  to defaults (unsorted, page size 20) on each mount, consistent with the
  existing (also unpersisted) search query.
- No new `Select` UI primitive — reuse the native-`<select>` + token-class
  convention already used elsewhere, rather than introducing a shadcn
  `Select` for this change.

## Decisions

### `DataTableColumn<T>` grows two optional fields
```ts
sortable?: boolean; // default false — a column must opt in
/**
 * Value to compare when sorting, when `render`'s output isn't directly
 * comparable (e.g. non-text nodes, or a number that should sort numerically
 * rather than as its stringified text). Defaults to the column's rendered
 * text (via the same `stringify` helper the search filter already uses).
 */
sortValue?: (row: T) => string | number | null;
```
Reusing `stringify()` as the default sort-value source (instead of requiring
every sortable column to also declare `sortValue`) means most columns (plain
`render: (row) => row.name` etc.) become sortable with just `sortable: true`
— zero extra code in the common case. Columns whose `render` isn't
comparable text (`Avatar`, a checkbox) simply aren't marked `sortable`, since
there's no reasonable default; giving them a bespoke `sortValue` is a later,
per-screen decision if ever wanted; this change doesn't add one preemptively
where the proposal didn't ask for it.

### Sort state and toggle behavior
State: `sort: { key: string; direction: "asc" | "desc" } | null` (default
`null` — unsorted, i.e. the array order the caller passed in, matching
current behavior exactly until the user acts). Clicking a sortable column
header:
- if it's not the active sort column → become the active column, `asc`
- if it's already `asc` → flip to `desc`
- if it's already `desc` → flip to `asc`

This is a plain two-state toggle once a column is active (never falls back
to "unsorted" by clicking) — matches "clicar la capçalera ordena asc/desc (i
toggle)" as a binary toggle rather than a three-state
asc→desc→unsorted→asc cycle, which would be an extra, unrequested state.

### Comparison rules
- Numbers compare numerically.
- Strings compare case-insensitively via `localeCompare` (Catalan text — the
  same "ca" collation feel already used implicitly by the browser's default
  locale; no explicit locale forced, to match whatever the deployment
  environment already renders elsewhere).
- `null`/`undefined`/empty sort-value rows sort to the end regardless of
  direction (so "—" placeholder rows don't jump to the top on `desc`).
- Sorting is stable relative to the incoming array order for equal keys
  (JS's `Array.prototype.sort` is stable per spec in the Node/browser
  versions this project targets).

### Pagination state and page-size options
State: `pageSize: 10 | 20 | 30 | "all"` (default `20`) and `page: number`
(default `1`, 1-indexed). "Tots" (`pageSize === "all"`) skips slicing
entirely — every filtered+sorted row renders, matching current (pre-change)
behavior for anyone who picks it. Total pages = `Math.ceil(sorted.length /
pageSize)` (only when `pageSize !== "all"`); `page` is clamped into
`[1, totalPages]` (minimum 1) whenever the sorted set shrinks (e.g. a filter
narrows results below the current page's range) so the view never shows an
empty out-of-range page silently.

### Resetting to page 1
`page` resets to `1` whenever `query`, `sort`, or `pageSize` changes — a
plain effect-free reset done inside the same handlers that update those
three pieces of state (no `useEffect`; each setter for query/sort/pageSize
also sets `page` back to `1` in the same state update), so there's no risk of
an intermediate render showing a stale page against new results.

### Header UI (desktop table)
A sortable column's `<TableHead>` becomes a `<button>`-like clickable element
(a real `<button type="button">` wrapping the header text, for keyboard/
screen-reader semantics — not a `<div onClick>`) with a lucide direction icon
(`ArrowUp`/`ArrowDown`) shown only next to the active sort column;
non-sortable headers stay plain text, unchanged from today.

### Mobile UI (card view)
Above the card list (and reusing the same state), a "Ordena per…" native
`<select>` lists the sortable columns by header label (plus an implicit
"unsorted" default option), paired with the same direction-toggle button used
on desktop (disabled/hidden while unsorted). Both drive the identical `sort`
state the desktop headers do — there are not two separate sort
implementations.

### Pagination controls placement
One shared control row (page-size `<select>` + previous/next + "Pàgina X de
Y" indicator) is rendered once, below both the mobile card block and the
desktop table block — not duplicated per breakpoint — since both consume the
same paginated slice.

### Consumer verification (per proposal's "verify each screen")
- **users**: all 5 columns are safely sortable (plain strings/booleans-as-
  text); mark all `sortable: true`.
- **groups**: `name`, `code`, `classroom`, `tutor` sortable as text;
  `observers` (count) sortable with `sortValue: (g) => g.observerCount` for
  numeric ordering.
- **competencies**: `name`, `description` sortable as text.
- **students**: `name`, `email`, `birthDate`, `locality` sortable as text;
  `photo` and `promotes` left **not** sortable (no reasonable default: an
  avatar and a live-editable checkbox aren't meaningful sort keys), per
  Non-Goals above.

## Risks / Trade-offs

- **[Risk]** Clamping `page` on every render when the filtered/sorted length
  shrinks could cause a jarring jump if done via `useState` derived
  incorrectly → **Mitigation**: clamp inline in the same `useMemo` that
  computes the paginated slice (derived value, not separately-stored state),
  so there's no stale-`page`-state render to guard against.
- **[Trade-off]** No `sortValue` default for non-textual columns means
  `Avatar`/checkbox columns simply can't be sorted in this change → accepted,
  matches the proposal's scope (no bespoke per-column work beyond what's
  asked) and avoids inventing sort semantics (e.g. "sort by promotes" order)
  nobody requested.
- **[Trade-off]** Native `<select>` instead of a new shadcn `Select`
  component keeps this change scoped to `DataTable` and its consumers, but
  means the page-size/sort-field dropdowns look like the plain browser-styled
  selects already used for login-method — consistent with existing code, but
  a future design-system `Select` primitive would style all of them
  uniformly at once.
