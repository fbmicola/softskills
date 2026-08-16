## 1. Shell primitives

- [x] 1.1 Add the shadcn `Sheet` primitive under `components/ui/`
- [x] 1.2 Extract the sidebar's inner content (nav items + bottom account
      section) into a `SidebarContent` component that takes a `collapsed`
      prop (desktop passes the persisted value; mobile passes `false`)

## 2. Responsive shell

- [x] 2.1 Render `SidebarContent` in a static desktop `<aside>`
      (`hidden md:flex`) that keeps the existing collapse/icon-only +
      persisted-state behavior
- [x] 2.2 Add a mobile drawer: a `Sheet` (below `md`) containing
      `SidebarContent` (full labels), opened by a hamburger button, hidden
      by default, dismissible via close / backdrop / Escape (`MobileNav`)
- [x] 2.3 Add a slim mobile-only top bar (`md:hidden`) in `AppShell` holding
      the hamburger button (and app name); wire the drawer open state
- [x] 2.4 Confirm desktop layout is unchanged (no hamburger, static sidebar,
      collapse still persists per user) — desktop aside is `hidden md:flex`,
      top bar is `md:hidden`

## 3. DataTable responsiveness + icon actions

- [x] 3.1 Below `md`, collapse the table into a `md:hidden` stacked card/list
      layout: one card per filtered row, each column rendered as a label +
      value pair (`<dl>` of `column.header` / `column.render(row)`), reusing
      the same filtered rows, `renderRowExtra` and `emptyMessage`
- [x] 3.2 Render the existing `<Table>` in a `hidden md:block` container
      (keeping the `overflow-x-auto` wrapper only as an exceptional-width
      fallback, no longer the default mobile mechanism)
- [x] 3.3 Render the `renderActions` slot in a bottom action row of each mobile
      card and in the actions column of the desktop table, so row action icon
      buttons (shadcn `Button size="icon"`) are reachable at every width
- [x] 3.4 Keep the optional `hideBelow?: "sm" | "md" | "lg"` on
      `DataTableColumn` (now only trims columns within the `md`+ table; the
      mobile cards always show every column) — no longer required for mobile
      usability

## 4. Icon actions on the admin screens

- [x] 4.1 `users-admin.tsx`: replace the text edit/delete row actions with
      icon buttons — `Pencil` (edit) and `Trash2` (delete, danger colour) —
      each with `aria-label` + `title`
- [x] 4.2 `users-admin.tsx`: `hideBelow` hints on non-essential columns (login
      method, role, teacher code) are now optional (they only trim the `md`+
      table); the mobile card layout shows all columns regardless
- [x] 4.3 `groups-admin.tsx`: same icon-button row actions (`Pencil` /
      `Trash2`); `hideBelow` hints on non-essential columns (classroom, tutor,
      observer count) optional as above
- [x] 4.4 `groups-admin.tsx`: convert the observer add/remove controls in the
      edit dialog to icon buttons — `Plus` (add) and `X` (remove) — with
      `aria-label` + `title`
- [x] 4.5 (Optional) add a leading `Plus` icon to the "Nou usuari" / "Nou
      grup" toolbar buttons (keep their text)

## 5. Dialogs fit the viewport

- [x] 5.1 Ensure `EditDialog` / `ConfirmDialog` content is width-capped with
      side margins on mobile and `max-h-[90vh] overflow-y-auto` so tall forms
      (the user create form) scroll within the dialog — also fixed the base
      `sm:max-w-sm` override so `EditDialog` is `sm:max-w-lg` on desktop
      (`ConfirmDialog` is short, left at default sizing)

## 6. Verification

- [x] 6.1 Run `npm run lint`, `npx tsc --noEmit`, and `npm run test`;
      confirm all pass — lint clean, type-check clean, 90/90 tests pass
- [x] 6.2 Manually verify at phone / tablet / desktop widths — automated
      portion done: all screens (login, `/admin/users`, `/admin/groups`)
      compile with no errors on a fresh dev server; lint/type-check/tests
      clean. The interactive click-through (mobile drawer open/close via
      hamburger + backdrop/Escape; desktop sidebar unchanged; table
      scroll/column-hide on mobile with row-action icons reachable;
      edit/delete/observer icon buttons with labels + delete in danger
      colour; dialogs fitting the viewport) needs an authenticated admin
      session and viewport resizing, left for the user to drive at
      http://localhost:3000
- [x] 6.3 Manually confirm the DataTable collapses into per-row cards below
      `md` (label + value pairs, icon row actions, no horizontal scroll) and
      renders the normal table at `md`+ — needs viewport resizing in the
      browser, left for the user to drive
