## Context

The shell (`components/shell/*`) and the admin `DataTable`
(`components/data-table.tsx`) were built desktop-first: the sidebar uses an
inline pixel width with no breakpoints, tables can overflow narrow viewports,
and row actions are text links. `CLAUDE.md` now requires a mobile-first
responsive UI (sidebar → drawer on narrow screens, tables usable on mobile,
dialogs fitting the viewport) and icon-button row actions using the sidebar's
icon set. There is no `app-shell` main spec (the foundational change was
archived unsynced), so this change also (re)introduces the `app-shell`
capability. No data model, migration, or server-module change.

## Goals / Non-Goals

**Goals:**
- Sidebar becomes a hidden-by-default drawer with a hamburger toggle on
  narrow screens; unchanged (collapsible, persisted) on desktop.
- `DataTable` stays usable on small screens by collapsing into a stacked
  card/list layout below `md` (one card per row, label + value pairs, icon
  row actions); at `md` and up it renders the normal table.
- Create/edit and confirm dialogs fit the viewport and scroll when tall.
- Row actions (and observer add/remove) become accessible icon buttons with
  the sidebar's lucide icon set; delete uses the danger colour.

**Non-Goals:**
- Students, competencies, grades; any data/schema change.
- Reworking auth, sessions, or server modules.
- A full visual redesign — this is responsiveness + icon actions only.

## Decisions

### 1. Breakpoint: Tailwind `md` splits mobile drawer from desktop sidebar
Below `md` (~768px) the sidebar is an off-canvas drawer; at `md` and up it is
the static sidebar exactly as today. `md` is the natural tablet/desktop
threshold and Tailwind's default. Alternative considered: `lg` — rejected, a
768–1024px tablet comfortably fits the static sidebar, so gating it at `lg`
would needlessly drawer-ify tablets.

### 2. One sidebar content, two containers (static aside + shadcn `Sheet`)
Extract the sidebar's inner content (nav items + bottom account section) into
a `SidebarContent` piece rendered in both:
- a static `<aside class="hidden md:flex …">` (desktop, keeps the
  collapse/icon-only + persisted-state behavior), and
- a mobile drawer built on the shadcn **`Sheet`** primitive (added in this
  change), opened by a hamburger button, hidden by default, closing on
  backdrop/Escape.
Alternative considered: hand-roll the off-canvas with fixed positioning +
a backdrop — rejected, `CLAUDE.md` says reuse shadcn primitives, and `Sheet`
gives focus-trap, Escape, and backdrop for free. The mobile drawer always
shows full labels (the desktop icon-only collapse is a desktop affordance).

### 3. Hamburger lives in a slim mobile-only top bar in the shell
`AppShell` renders a top bar shown only below `md` (`md:hidden`) containing
the hamburger button (and the app/section name); it controls the `Sheet`
open state. On desktop the top bar is absent and the layout is unchanged.
Sidebar collapse state stays desktop-only and per-user persisted as today;
the mobile drawer's open/closed state is ephemeral UI state (not persisted).

### 4. `DataTable` collapses into a card/list layout below `md`
`CLAUDE.md` (Responsive section) mandates that data tables must NOT require
horizontal scrolling on small screens: on narrow viewports the table collapses
into a stacked card/list layout — one card per row, showing label + value pairs
vertically with the row actions as icon buttons — while at `md` and up it
renders the normal table. Horizontal scroll is a last-resort fallback only for
exceptionally wide data, never the default.

Implement inside the shared `DataTable` primitive so every management screen
(users, groups, and future ones) inherits it for free:
- render a `md:hidden` card list (one `<div>` card per filtered row; a `<dl>`
  of `dt` = `column.header` / `dd` = `column.render(row)` pairs; the
  `renderActions` slot in a bottom action row), and
- render the existing `<Table>` in a `hidden md:block` wrapper (keeping the
  `overflow-x-auto` container as the exceptional-width fallback).

Both branches reuse the same filtered rows, `renderActions`, `renderRowExtra`
and `emptyMessage`, so behavior is identical across the breakpoint. The
per-column `hideBelow?: "sm" | "md" | "lg"` token on `DataTableColumn` is kept
but is no longer needed to make the mobile view usable (the cards show every
column); it now only affects which columns hide within the `md`+ table.
Alternative considered: horizontal scroll + per-column hiding on mobile —
rejected, it contradicts the `CLAUDE.md` Responsive rule (no horizontal scroll
as the default, no hidden information on mobile).

### 5. Row actions = shadcn `Button size="icon"` with lucide icons + labels
Replace the text links with icon buttons using the sidebar's lucide set:
`Pencil` (edit) and `Trash2` (delete); observer controls use `Plus` (add)
and `X` (remove). Each carries an `aria-label` and a native `title` tooltip;
delete uses the destructive styling (danger colour). A native `title`
satisfies the "aria-label / tooltip" rule without a new dependency; a shadcn
`Tooltip` primitive is deferred unless richer tooltips are wanted. The "Nou
usuari" / "Nou grup" toolbar buttons keep their text (they are primary
create actions, not row actions) but may gain a leading `Plus` icon.

### 6. Dialogs fit the viewport
Ensure `EditDialog`/`ConfirmDialog` content is width-capped with side margins
on mobile (shadcn `DialogContent` already centres with a max-width) and add
`max-h-[90vh] overflow-y-auto` so tall forms (the user create form) scroll
within the dialog instead of overflowing the screen. No full-screen sheet is
strictly required; a viewport-fitting centred dialog meets the rule.

## Risks / Trade-offs

- **[Risk] Extracting `SidebarContent` could regress the desktop collapse
  behavior** → Mitigation: keep the collapse state and icon-only rendering in
  the desktop `<aside>` wrapper; `SidebarContent` takes a `collapsed` prop so
  desktop passes the persisted value and mobile passes `false`.
- **[Resolved] Hiding columns on mobile hides information** → The mobile card
  layout shows every column as a label + value pair, so no information is
  dropped on narrow viewports; the edit dialog remains available for full
  editing.
- **[Trade-off] Native `title` tooltips vs a shadcn `Tooltip`**: native is
  simpler and accessible enough (paired with `aria-label`); richer tooltips
  can be added later without changing call sites much.
- **[Risk] `Sheet` primitive not yet present** → Mitigation: add it via
  shadcn like `Dialog`/`Table` were; it shares the same Radix/base-ui base.

## Migration Plan

1. Add the shadcn `Sheet` primitive under `components/ui/`.
2. Extract `SidebarContent` (nav + account section) from `Sidebar`; render it
   in a static desktop `<aside>` and a mobile `Sheet`.
3. Add the mobile-only top bar + hamburger to `AppShell`, wiring the drawer
   open state.
4. Extend `DataTable`: add a `md:hidden` card/list layout (one card per row,
   label + value pairs, icon row actions) and wrap the existing `<Table>` in a
   `hidden md:block` container; render row actions via an actions renderer that
   uses icon buttons.
5. Update `users-admin.tsx` and `groups-admin.tsx`: icon-button row actions
   (`Pencil`/`Trash2`), icon observer controls (`Plus`/`X`). Column `hideBelow`
   hints are optional now (they only trim the `md`+ table) and no longer drive
   mobile usability.
6. Make `EditDialog`/`ConfirmDialog` viewport-fitting/scrollable.
7. Verify lint/type-check/tests, and manually check phone/tablet/desktop
   widths (drawer, table→card collapse below `md`, dialogs, icon actions +
   labels).

## Open Questions

- Whether to add a shadcn `Tooltip` primitive now or rely on native `title` —
  leaning native `title` for this change; revisit if design wants styled
  tooltips.
- Exact per-screen column-hiding choices — to finalize during implementation
  by eye at mobile width.
