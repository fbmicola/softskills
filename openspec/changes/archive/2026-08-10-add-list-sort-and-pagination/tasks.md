## 1. Pure sort/pagination logic

- [x] 1.1 Create `components/data-table.utils.ts` with framework-free helpers
      so the tricky logic is unit-testable without a component-testing
      framework (mirrors how `grades.calc.ts` keeps core logic pure and
      DB/React-free):
      - `compareValues(a, b): number` — numeric-aware, case-insensitive text
        compare, with `null`/`undefined` always sorting last regardless of
        direction.
      - `sortRows<T>(rows: T[], sortValue: (row: T) => string | number | null, direction: "asc" | "desc"): T[]`
        — stable sort using `compareValues`, flipping for `desc` without
        breaking the empty-last rule.
      - `paginate<T>(rows: T[], page: number, pageSize: number | "all"): { pageRows: T[]; totalPages: number; page: number }`
        — returns the clamped, in-range `page` alongside the slice, and
        `totalPages: 1` when `pageSize === "all"`.
- [x] 1.2 Extend `DataTableColumn<T>` in `components/data-table.tsx` with
      `sortable?: boolean` and `sortValue?: (row: T) => string | number | null`
      (defaulting to the column's rendered text via the existing `stringify`
      helper when `sortable` is true but no `sortValue` is given).

## 2. DataTable state and pipeline

- [x] 2.1 Add `sort: { key: string; direction: "asc" | "desc" } | null` state
      (default `null`) and a header-click handler implementing the two-state
      asc/desc toggle described in design.md (no third "unsorted" click
      state); resets `page` to `1` in the same update.
- [x] 2.2 Add `pageSize: 10 | 20 | 30 | "all"` state (default `20`) and
      `page` state (default `1`); changing `pageSize` resets `page` to `1`.
      Changing the search `query` also resets `page` to `1`.
- [x] 2.3 Wire the pipeline: `filtered` (existing) → sort via `sortRows` using
      the active column's `sortValue` (or default stringified text) → paginate
      via `paginate`, using the clamped `page` it returns for the page
      indicator (don't trust the raw `page` state directly for display).

## 3. Desktop header UI

- [x] 3.1 For a `sortable` column, render its `<TableHead>` content as a
      `<button type="button">` (keyboard/screen-reader accessible) that calls
      the header-click handler; show a lucide `ArrowUp`/`ArrowDown` icon only
      on the active sort column, matching its direction. Non-sortable columns
      render as plain text, unchanged.

## 4. Mobile UI

- [x] 4.1 Above the stacked card list, add a native `<select>` ("Ordena
      per…", styled like the existing login-method select in
      `users-admin.tsx`) listing the sortable columns by header label plus an
      unsorted default option, paired with a direction-toggle button
      (disabled while unsorted) — both driving the same `sort` state as the
      desktop headers.

## 5. Pagination controls

- [x] 5.1 Add one shared control row, rendered once below both the mobile
      card block and the desktop table block: a page-size `<select>` (10 /
      20 / 30 / Tots), previous/next buttons, and a "Pàgina X de Y"
      indicator. The row always renders whenever there is at least one row
      (so the page-size selector, including "Tots", is always reachable);
      disable previous on page 1 and next on the last page rather than
      hiding the row conditionally.

## 6. Consumer verification

- [x] 6.1 `users-admin.tsx`: mark all 5 columns `sortable: true`.
- [x] 6.2 `groups-admin.tsx`: mark `name`, `code`, `classroom`, `tutor`
      `sortable: true`; mark `observers` `sortable: true` with
      `sortValue: (g) => g.observerCount` for numeric ordering.
- [x] 6.3 `competencies-admin.tsx`: mark `name`, `description`
      `sortable: true`.
- [x] 6.4 `students-manager.tsx`: mark `name`, `email`, `birthDate`,
      `locality` `sortable: true`; leave `photo` and `promotes` unmarked
      (no `sortable` key) per design.md.

## 7. Docs

- [x] 7.1 Update `CLAUDE.md`'s "Data-management screens" section to document
      sorting (clickable sortable headers, direction indicator, mobile
      "Ordena per…") and pagination (10/20/30/Tots, default 20, prev/next +
      indicator) as part of the standard shared `DataTable` pattern.

## 8. Tests

- [x] 8.1 `components/data-table.utils.test.ts`: `compareValues` — numeric
      vs numeric, text vs text (case-insensitive), null/undefined always
      last in both directions.
- [x] 8.2 `sortRows` — ascending and descending, stability for equal keys,
      empty-value rows pushed to the end in both directions.
- [x] 8.3 `paginate` — default slice, `"all"` returns everything on one
      "page", `page` clamps down when it's beyond the available range,
      `totalPages` computed correctly (including the boundary case of exactly
      a multiple of `pageSize`).

## 9. Verification

- [x] 9.1 Run `npm run test` and confirm all tests pass. (186/186 pass,
      including the 14 new `data-table.utils.test.ts` tests.)
- [x] 9.2 Run `npm run lint`. (clean)
- [x] 9.3 Run `npx tsc --noEmit`. (clean)
- [x] 9.4 Manually verify each of the four screens (users, groups, students,
      competencies) at desktop and mobile widths: header sort toggle + icon,
      mobile "Ordena per…" + toggle, page-size options including "Tots",
      prev/next + indicator, and that search → sort → paginate compose as
      expected (query reset to page 1, etc.). (Confirmed by the user in the
      running app.)
