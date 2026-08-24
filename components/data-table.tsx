"use client";

import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, X } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { paginate, sortRows, type PageSize, type SortDirection, type SortValue } from "./data-table.utils";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  /**
   * Hide this (non-essential) column below the given breakpoint in the desktop
   * table view. Below `md` the table collapses into per-row cards that always
   * show every column, so this only affects the `md`+ table (e.g. `lg` hides a
   * column between `md` and `lg`). Optional.
   */
  hideBelow?: "sm" | "md" | "lg";
  /** Opt this column into header-click sorting. Defaults to false. */
  sortable?: boolean;
  /**
   * Value to compare when sorting, for columns whose `render` output isn't
   * directly comparable (non-text nodes, or a number that should sort
   * numerically). Defaults to the column's rendered text (via `stringify`).
   */
  sortValue?: (row: T) => SortValue;
}

// Static class strings so Tailwind's JIT keeps them.
const HIDE_BELOW_CLASS: Record<NonNullable<DataTableColumn<unknown>["hideBelow"]>, string> = {
  sm: "hidden sm:table-cell",
  md: "hidden md:table-cell",
  lg: "hidden lg:table-cell",
};

const SELECT_CLASS = "h-control-md rounded-radius border border-border bg-surface px-3 text-sm";
const PAGE_SIZE_OPTIONS: PageSize[] = [10, 20, 30, "all"];

export interface DataTableSelection {
  selectedKeys: Set<string>;
  onSelectedKeysChange: (keys: Set<string>) => void;
}

interface DataTableProps<T> {
  rows: T[];
  columns: DataTableColumn<T>[];
  /** Row identity for React keys. */
  rowKey: (row: T) => string;
  /**
   * Concatenated searchable text for live keyword filtering. Defaults to the
   * stringified visible column values.
   */
  searchText?: (row: T) => string;
  /** Placeholder for the pinned keyword search box. */
  searchPlaceholder?: string;
  /** Optional per-row actions cell (e.g. edit / delete controls). */
  renderActions?: (row: T) => ReactNode;
  /** Optional slot above the table on the right (e.g. a "New…" button). */
  toolbar?: ReactNode;
  /** Shown when there are no rows at all. */
  emptyMessage?: string;
  /** Optional extra content rendered under a row (e.g. an inline error). */
  renderRowExtra?: (row: T) => ReactNode;
  /**
   * Opt-in row selection: a checkbox column (table) / per-card checkbox
   * (mobile) plus a header "select all" checkbox. Omitted entirely, the
   * table renders with no selection UI and no behavior change. State is
   * controlled by the consumer, keyed by `rowKey`, so it survives filter/
   * sort/page changes on its own.
   */
  selection?: DataTableSelection;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  searchText,
  searchPlaceholder = "Cerca…",
  renderActions,
  toolbar,
  emptyMessage = "No hi ha resultats.",
  renderRowExtra,
  selection,
}: DataTableProps<T>) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: string; direction: SortDirection } | null>(null);
  const [pageSize, setPageSize] = useState<PageSize>(20);
  const [page, setPage] = useState(1);

  const sortableColumns = useMemo(() => columns.filter((c) => c.sortable), [columns]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    const toText =
      searchText ??
      ((row: T) => columns.map((c) => stringify(c.render(row))).join(" "));
    return rows.filter((row) => toText(row).toLowerCase().includes(q));
  }, [rows, query, searchText, columns]);

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    const column = columns.find((c) => c.key === sort.key);
    if (!column) return filtered;
    const accessor: (row: T) => SortValue =
      column.sortValue ??
      ((row: T) => {
        const text = stringify(column.render(row));
        return text === "" ? null : text;
      });
    return sortRows(filtered, accessor, sort.direction);
  }, [filtered, sort, columns]);

  const { pageRows, totalPages, page: currentPage } = useMemo(
    () => paginate(sorted, page, pageSize),
    [sorted, page, pageSize],
  );

  function handleQueryChange(value: string) {
    setQuery(value);
    setPage(1);
  }

  function toggleSort(column: DataTableColumn<T>) {
    if (!column.sortable) return;
    setSort((prev) => {
      if (!prev || prev.key !== column.key) return { key: column.key, direction: "asc" };
      return { key: column.key, direction: prev.direction === "asc" ? "desc" : "asc" };
    });
    setPage(1);
  }

  function handlePageSizeChange(value: string) {
    setPageSize(value === "all" ? "all" : (Number(value) as PageSize));
    setPage(1);
  }

  // Selection scope is the current filtered+sorted result set (all pages),
  // not just the visible page — so "select all" means "all matching the
  // current search", and the header checkbox's indeterminate state reflects
  // that same scope.
  const selectableKeys = useMemo(() => sorted.map(rowKey), [sorted, rowKey]);
  const selectedInScope = selection
    ? selectableKeys.filter((key) => selection.selectedKeys.has(key)).length
    : 0;
  const allSelected = selection !== undefined && selectableKeys.length > 0 && selectedInScope === selectableKeys.length;
  const someSelected = selection !== undefined && selectedInScope > 0 && !allSelected;

  function toggleAll() {
    if (!selection) return;
    if (allSelected) {
      const next = new Set(selection.selectedKeys);
      for (const key of selectableKeys) next.delete(key);
      selection.onSelectedKeysChange(next);
    } else {
      const next = new Set(selection.selectedKeys);
      for (const key of selectableKeys) next.add(key);
      selection.onSelectedKeysChange(next);
    }
  }

  function toggleRow(key: string) {
    if (!selection) return;
    const next = new Set(selection.selectedKeys);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    selection.onSelectedKeysChange(next);
  }

  function clearSelection() {
    selection?.onSelectedKeysChange(new Set());
  }

  const columnCount = columns.length + (renderActions ? 1 : 0) + (selection ? 1 : 0);

  return (
    <div className="mt-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <Input
          value={query}
          onChange={(e) => handleQueryChange(e.target.value)}
          placeholder={searchPlaceholder}
          className="max-w-xs"
          aria-label={searchPlaceholder}
        />
        {toolbar}
      </div>

      {selection && selection.selectedKeys.size > 0 && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>{selection.selectedKeys.size} seleccionats</span>
          <button
            type="button"
            onClick={clearSelection}
            className="inline-flex items-center gap-1 text-foreground hover:underline"
          >
            <X className="size-3.5" />
            Esborra selecció
          </button>
        </div>
      )}

      {/*
        Below `md`: a stacked card list — one card per row, each column shown as
        a label + value pair, with the row actions as icon buttons. At `md` and
        up: the normal table. Horizontal scroll on the table is a last-resort
        fallback for exceptionally wide data, not the default mobile mechanism.
      */}
      <div className="flex flex-col gap-3 md:hidden">
        {sortableColumns.length > 0 && (
          <div className="flex items-center gap-2">
            <select
              value={sort?.key ?? ""}
              onChange={(e) => {
                const key = e.target.value;
                if (!key) {
                  setSort(null);
                } else {
                  setSort((prev) => ({ key, direction: prev?.key === key ? prev.direction : "asc" }));
                }
                setPage(1);
              }}
              aria-label="Ordena per…"
              className={SELECT_CLASS}
            >
              <option value="">Ordena per…</option>
              {sortableColumns.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.header}
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={!sort}
              aria-label={sort?.direction === "desc" ? "Descendent" : "Ascendent"}
              title={sort?.direction === "desc" ? "Descendent" : "Ascendent"}
              onClick={() =>
                setSort((prev) => (prev ? { ...prev, direction: prev.direction === "asc" ? "desc" : "asc" } : prev))
              }
            >
              {sort?.direction === "desc" ? (
                <ArrowDown className="size-4" />
              ) : (
                <ArrowUp className="size-4" />
              )}
            </Button>
          </div>
        )}

        {sorted.length === 0 ? (
          <p className="rounded-radius-lg border border-border p-4 text-muted-foreground">
            {emptyMessage}
          </p>
        ) : (
          pageRows.map((row) => {
            const extra = renderRowExtra?.(row);
            const key = rowKey(row);
            return (
              <div
                key={key}
                className="rounded-radius-lg border border-border p-4"
              >
                {selection && (
                  <input
                    type="checkbox"
                    checked={selection.selectedKeys.has(key)}
                    onChange={() => toggleRow(key)}
                    aria-label="Selecciona"
                    className="mb-2"
                  />
                )}
                <dl className="flex flex-col gap-2">
                  {columns.map((column) => (
                    <div
                      key={column.key}
                      className="flex items-baseline justify-between gap-4 text-sm"
                    >
                      <dt className="text-muted-foreground">{column.header}</dt>
                      <dd className="text-right">{column.render(row)}</dd>
                    </div>
                  ))}
                </dl>
                {renderActions && (
                  <div className="mt-3 flex justify-end gap-1 border-t border-border pt-3">
                    {renderActions(row)}
                  </div>
                )}
                {extra && <div className="mt-3">{extra}</div>}
              </div>
            );
          })
        )}
      </div>

      <div className="hidden overflow-x-auto rounded-radius-lg border border-border md:block">
        <Table>
          <TableHeader>
            <TableRow>
              {selection && (
                <TableHead className="w-10">
                  <IndeterminateCheckbox
                    checked={allSelected}
                    indeterminate={someSelected}
                    onChange={toggleAll}
                    aria-label="Selecciona-ho tot"
                  />
                </TableHead>
              )}
              {columns.map((column) => (
                <TableHead
                  key={column.key}
                  className={column.hideBelow ? HIDE_BELOW_CLASS[column.hideBelow] : undefined}
                >
                  {column.sortable ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(column)}
                      className="inline-flex items-center gap-1"
                    >
                      {column.header}
                      {sort?.key === column.key &&
                        (sort.direction === "asc" ? (
                          <ArrowUp className="size-3.5" />
                        ) : (
                          <ArrowDown className="size-3.5" />
                        ))}
                    </button>
                  ) : (
                    column.header
                  )}
                </TableHead>
              ))}
              {renderActions && <TableHead className="text-right">Accions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="text-muted-foreground">
                  {emptyMessage}
                </TableCell>
              </TableRow>
            ) : (
              pageRows.map((row) => {
                const extra = renderRowExtra?.(row);
                const key = rowKey(row);
                return (
                  <Fragment key={key}>
                    <TableRow className="odd:bg-row-alt">
                      {selection && (
                        <TableCell>
                          <input
                            type="checkbox"
                            checked={selection.selectedKeys.has(key)}
                            onChange={() => toggleRow(key)}
                            aria-label="Selecciona"
                          />
                        </TableCell>
                      )}
                      {columns.map((column) => (
                        <TableCell
                          key={column.key}
                          className={column.hideBelow ? HIDE_BELOW_CLASS[column.hideBelow] : undefined}
                        >
                          {column.render(row)}
                        </TableCell>
                      ))}
                      {renderActions && (
                        <TableCell className="text-right">{renderActions(row)}</TableCell>
                      )}
                    </TableRow>
                    {extra && (
                      <TableRow>
                        <TableCell colSpan={columnCount}>{extra}</TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {rows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <select
            value={String(pageSize)}
            onChange={(e) => handlePageSizeChange(e.target.value)}
            aria-label="Files per pàgina"
            className={SELECT_CLASS}
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size === "all" ? "Tots" : size}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}
              aria-label="Pàgina anterior"
              title="Pàgina anterior"
            >
              <ArrowLeft className="size-4" />
            </Button>
            <span>
              Pàgina {currentPage} de {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={currentPage >= totalPages}
              onClick={() => setPage(currentPage + 1)}
              aria-label="Pàgina següent"
              title="Pàgina següent"
            >
              <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * A checkbox that can render a visual indeterminate state (native `<input>`
 * only exposes this via the DOM property, not an HTML attribute/React prop).
 */
function IndeterminateCheckbox({
  checked,
  indeterminate,
  onChange,
  "aria-label": ariaLabel,
}: {
  checked: boolean;
  indeterminate: boolean;
  onChange: () => void;
  "aria-label": string;
}) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      onChange={onChange}
      aria-label={ariaLabel}
    />
  );
}

function stringify(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(stringify).join(" ");
  // React elements: fall back to their text children if present.
  if (typeof node === "object" && "props" in node) {
    const props = (node as { props?: { children?: ReactNode } }).props;
    return props?.children ? stringify(props.children) : "";
  }
  return "";
}
