// Pure, framework-free sort/pagination logic for DataTable — kept separate so
// the tricky bits (comparison rules, stability, page clamping) are unit
// testable without a component-testing framework, the same way grades.calc.ts
// keeps core calculation logic DB/React-free.

export type SortDirection = "asc" | "desc";
export type SortValue = string | number | null | undefined;

/**
 * Compares two sort values: numeric values compare numerically, text
 * compares case-insensitively, and `null`/`undefined` always sorts after any
 * defined value — regardless of direction (the caller is responsible for
 * negating the result for `desc`, but this function itself never reorders an
 * empty value ahead of a present one).
 */
export function compareValues(a: SortValue, b: SortValue): number {
  const aEmpty = a === null || a === undefined;
  const bEmpty = b === null || b === undefined;
  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1;
  if (bEmpty) return -1;

  if (typeof a === "number" && typeof b === "number") return a - b;

  return String(a).localeCompare(String(b), undefined, { sensitivity: "base" });
}

/**
 * Stable sort by `sortValue(row)`, flipped for `desc` without breaking the
 * empty-last rule (empty values stay last in both directions).
 */
export function sortRows<T>(
  rows: T[],
  sortValue: (row: T) => SortValue,
  direction: SortDirection,
): T[] {
  const withKeys = rows.map((row, index) => ({ row, key: sortValue(row), index }));

  withKeys.sort((x, y) => {
    const xEmpty = x.key === null || x.key === undefined;
    const yEmpty = y.key === null || y.key === undefined;
    // Empty values sort last regardless of direction — never flipped.
    if (xEmpty || yEmpty) {
      const cmp = compareValues(x.key, y.key);
      return cmp !== 0 ? cmp : x.index - y.index;
    }
    const cmp = compareValues(x.key, y.key);
    if (cmp !== 0) return direction === "asc" ? cmp : -cmp;
    return x.index - y.index; // stable for equal keys
  });

  return withKeys.map((w) => w.row);
}

export type PageSize = 10 | 20 | 30 | "all";

export interface PaginateResult<T> {
  pageRows: T[];
  totalPages: number;
  /** The clamped, in-range page actually used (may differ from the requested one). */
  page: number;
}

/**
 * Slices `rows` for the given (1-indexed) `page`/`pageSize`. `pageSize ===
 * "all"` returns every row on a single page. `page` is clamped into
 * `[1, totalPages]` so an out-of-range request (e.g. after the row count
 * shrinks) never yields an empty page silently.
 */
export function paginate<T>(rows: T[], page: number, pageSize: PageSize): PaginateResult<T> {
  if (pageSize === "all") {
    return { pageRows: rows, totalPages: 1, page: 1 };
  }

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const clampedPage = Math.min(Math.max(1, page), totalPages);
  const start = (clampedPage - 1) * pageSize;

  return { pageRows: rows.slice(start, start + pageSize), totalPages, page: clampedPage };
}
