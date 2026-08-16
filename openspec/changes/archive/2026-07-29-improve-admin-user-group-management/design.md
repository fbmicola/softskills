## Context

`add-user-and-group-management` shipped admin CRUD for `users` and `groups`
as plain lists with create/edit on separate pages and a native
`window.confirm` deletion prompt. `CLAUDE.md` now mandates a shared
"Data-management screens" pattern (searchable table + in-list modal editing +
accent-derived zebra) for every list/CRUD screen, and the domain needs group
identity fields (`name`, `code`, `classroom`) and a staff code
(`users.codi_docent`). The dev DB already has 2 `groups` and 2 `users` rows,
so new required columns must be backfilled, not assumed empty. Only
`avatar`, `button`, `collapsible`, `input`, `switch` shadcn primitives exist
today — the table/dialog primitives this pattern needs are not yet present.

## Goals / Non-Goals

**Goals:**
- Add `groups.name`, `groups.code` (unique), `groups.classroom`, and
  `users.codi_docent` (unique, nullable), surfaced in forms and lists with
  validation and server-enforced uniqueness.
- Rewrite the users and groups admin screens onto one reusable, tokenized
  `DataTable` + `EditDialog` pattern: top live keyword search, column
  headers, accent-derived zebra striping, in-list modal create/edit, no
  page navigation, no full reloads.
- Replace `window.confirm` with an in-app, design-system confirmation
  dialog; keep the clear blocked-delete message.

**Non-Goals:**
- Students, competencies, grades, photos.
- A new client data-fetching library (TanStack Query) — kept out to avoid
  scope creep; re-sync uses server components + `router.refresh()`.
- Changing auth, sessions, or the per-group authorization guards.

## Decisions

### 1. Migration `0005`: additive, backfill existing rows, never destructive
Add the columns in one migration. Because the dev DB has real rows:
- `groups.classroom` — nullable `TEXT` (an aula may be unassigned); plain
  `ADD COLUMN`.
- `groups.name` and `groups.code` — required going forward. Add each as
  nullable, **backfill the 2 existing rows** with a non-colliding
  placeholder derived from the row's own `id` (e.g. `name = 'Grup ' ||
  left(id::text, 4)`, `code = 'G-' || left(replace(id::text,'-',''), 8)` —
  the `id` is unique, so derived values are unique), then
  `ALTER COLUMN ... SET NOT NULL` and add a `UNIQUE` constraint on `code`.
  Alternative considered: delete the 2 existing test groups first — rejected,
  they may be groups the admin created while testing; deleting user-created
  data as a migration side effect is not acceptable.
- `users.codi_docent` — nullable `TEXT`, with a **partial unique index**
  (`UNIQUE ... WHERE codi_docent IS NOT NULL`). A plain `UNIQUE` would also
  permit many NULLs (Postgres treats NULLs as distinct), but the partial
  index states the intent explicitly and is robust to future
  `NULLS NOT DISTINCT` changes.

### 2. `DataTable` primitive — generic, tokenized, client-side filter
`components/data-table.tsx` renders a shadcn `Table` with a pinned search
`Input` above it. It is generic over a row type and takes:
- `columns`: `{ key, header, render? }[]`,
- `rows`,
- an optional `searchText(row)` accessor (defaults to concatenating the
  rendered/visible column values) used for **live, debounced, client-side**
  filtering (admin lists are small; filtering happens in memory),
- optional per-row actions (edit / delete) and a "new" action slot.

Zebra striping uses a **new `--row-alt` token derived from the accent**
(e.g. `color-mix(in oklch, var(--accent) 6%, transparent)`) applied to even
rows, so it re-themes with the user's accent and is never a hardcoded
stripe. Hairline row separators use the existing `--border` token.
Alternative considered: a bespoke table per screen — rejected, that is
exactly what the `CLAUDE.md` pattern forbids; the primitive lets a new
management screen be "columns + a form" and inherit search/zebra/modal for
free.

### 3. `EditDialog` + `ConfirmDialog` on shadcn `Dialog`
Add the shadcn `Dialog` primitive, then:
- `components/edit-dialog.tsx` — titled dialog wrapping a form body, with a
  cancel / X control, closing on backdrop/Escape without saving.
- `components/confirm-dialog.tsx` — a small confirm/cancel dialog that
  **replaces `window.confirm`** for deletions, styled from the design
  system. It surfaces the server's plain-text error inline (e.g. the
  blocked-delete message when a user is a group's tutor) rather than a
  browser popup.
Both live in `components/` (not `components/ui/`, which holds the raw shadcn
primitives) as composed, app-level primitives.

### 4. Data flow: server-fetched initial rows + client mutations + refresh
Each management page stays a server component that fetches the list and the
supporting data (e.g. the users available as tutors/observers) and passes
them to a client `DataTable` wrapper. Mutations call the existing JSON API
and then `router.refresh()` to re-run the server component and stream fresh
data — no full-page reload, matching the "feels fluid" requirement — with
local state closing the dialog immediately for snappiness. Alternative
considered: introduce TanStack Query / SWR for cache + optimistic updates —
deferred as unnecessary for small admin lists and out of this change's
scope.

### 5. Screens collapse to a single page each; separate new/[id] pages removed
`app/(app)/admin/users` and `.../groups` each become one page: the
`DataTable` with a "Nou…" button opening an `EditDialog`, and per-row edit
opening the same dialog pre-filled. The existing `new/` and `[id]/` route
folders and the `user-form.tsx` / `group-form.tsx` page-forms are removed;
their form logic moves into the dialog body components. Plain-text error
handling (already in place) is preserved — the dialog and confirm components
render the server's Catalan message string, never an object.

### 6. Uniqueness enforced in the service, surfaced as ConflictError
`groups.code` and `users.codi_docent` uniqueness is checked in the service
(look up by the value before insert/update; on conflict throw
`ConflictError` with a Catalan message) **and** backed by the DB constraint
as the last line of defence. The route maps `ConflictError` → 409 with the
plain-text message, consistent with the existing duplicate-email handling.

## Risks / Trade-offs

- **[Risk] Backfilled placeholder `name`/`code` on the 2 existing groups
  look ugly** → Mitigation: acceptable — they are dev test rows, and the
  admin can edit them to real values via the new form immediately after.
- **[Risk] Client-side-only search misleads if lists grow large** →
  Mitigation: fine for admin-scale data now; if lists ever grow, the
  `DataTable` contract can add server-side search without changing callers.
- **[Risk] Removing the `new/[id]` pages breaks any bookmarks/links** →
  Mitigation: nothing links to them yet (only sidebar → list); safe to
  remove.
- **[Trade-off] `router.refresh()` re-fetch vs. optimistic local mutation**:
  slightly less instant than a full optimistic cache, but far simpler and
  still reload-free; accepted for admin-scale lists.

## Migration Plan

1. Add migration `0005`: `groups.name`/`code`/`classroom`,
   `users.codi_docent`, with backfill of existing group rows and the
   uniqueness constraints/partial index described in Decision 1.
2. Extend `server/modules/users` and `server/modules/groups` (types, zod
   schema, repository incl. uniqueness lookups, service, tests) for the new
   fields.
3. Extend the API routes to accept/validate the new fields (keep plain-text
   errors).
4. Add shadcn `Dialog` and `Table` primitives; build `components/data-table`,
   `components/edit-dialog`, `components/confirm-dialog`; add the `--row-alt`
   accent-derived token.
5. Rewrite `app/(app)/admin/users` and `.../groups` onto the new pattern;
   remove the `new/` and `[id]/` pages and the old page-forms.
6. Run migration + full test suite; manually verify search, modal
   create/edit, zebra re-theming with a changed accent, uniqueness errors,
   and in-app delete confirmation (including the blocked-tutor message).

## Open Questions

- Exact `--row-alt` alpha/step for the zebra wash — to tune during
  implementation so it is visible but subtle in both the default green and a
  custom accent; not a design blocker.
