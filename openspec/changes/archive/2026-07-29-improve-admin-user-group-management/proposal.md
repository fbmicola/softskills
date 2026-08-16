## Why

The admin management screens shipped in `add-user-and-group-management`, but
they are minimal — a plain list with create/edit on a separate page and a
native browser confirm dialog — and the data model lacks fields the school
actually needs to identify groups and staff. This change adds those fields
and reworks the management screens into the shared, fluid "Data-management
screens" pattern that `CLAUDE.md` now mandates for every list/CRUD screen.

## What Changes

- **New fields** (migration + specs):
  - `groups`: add `name`, `code` (unique), and `classroom` (aula).
  - `users`: add `codi_docent` (unique, nullable).
  - Forms and lists show and edit these fields, with validation and
    server-enforced uniqueness (`groups.code`, `users.codi_docent`).
- **UX rework of the users and groups lists** to the `CLAUDE.md`
  "Data-management screens" pattern:
  - A keyword **search box pinned at the top**, filtering rows **live as you
    type** (client-side, debounced) across the visible columns.
  - A real **data table** with a **header row per column** and hairline row
    separators.
  - **Alternating row tint derived from the accent token** (a subtle wash,
    re-themes with the user's accent — never hardcoded stripes).
  - **Create and edit happen in a modal/dialog over the same list** — no
    navigation to a separate page. The dialog has a clear cancel / X and
    closes on backdrop/Escape.
  - Feels fluid: snappy updates, no full-page reloads, focus moved into the
    dialog on open, list re-filtered instantly.
  - Built as **reusable tokenized primitives** — a `DataTable` and an
    `EditDialog` in `components/` — so a management screen is just columns +
    a form and inherits search, headers, zebra, and modal editing for free.
- **Corrections**:
  - Plain-text API errors (Catalan, never a raw object) are **already in
    place** from the prior change; this change **keeps** that behavior and
    extends it to the new fields' validation/uniqueness messages.
  - Replace the native `window.confirm` deletion prompt with an **in-app
    confirmation dialog built from the design system** (not a browser
    popup), still reachable from the list, still showing a clear message
    when a delete is blocked (e.g. a user who is a group's tutor).

**Out of scope**: students, competencies, grades, photos.

## Capabilities

### New Capabilities
_None — this modifies the existing `users` and `groups` capabilities; the
`DataTable`/`EditDialog` primitives are shared UI implementation, not a new
spec-level capability._

### Modified Capabilities
- `users`: add the `codi_docent` field (unique, nullable) to the user model
  and its management operations; tighten the management-screen requirements
  to the searchable-table + in-app-modal + in-app-confirmation pattern.
- `groups`: add `name`, `code` (unique), and `classroom` to the group model
  and its management operations; same management-screen pattern requirements.

## Impact

- **New migration** (`0005`): add `name`, `code`, `classroom` to `groups`
  and `codi_docent` to `users`, with unique constraints on `groups.code`
  and `users.codi_docent`. Must handle any existing rows (e.g. add `name`/
  `code` nullable then backfill/tighten, or provide defaults) — no group
  can be left violating a new NOT NULL/unique constraint. `codi_docent` is
  nullable, so a partial unique index (unique where not null) is needed so
  multiple users without a `codi_docent` remain valid.
- **`server/modules/users`** and **`server/modules/groups`**: extend types,
  zod schemas (new fields + uniqueness validation), repository (columns +
  uniqueness lookups / duplicate handling), service, and tests.
- **API routes** (`app/api/users*`, `app/api/groups*`): accept and validate
  the new fields on create/update; keep returning plain-text Catalan errors.
- **New shadcn/ui primitives**: `Dialog` and `Table` (Input already exists),
  plus reusable `components/DataTable` and `components/EditDialog` (and an
  in-app confirmation dialog).
- **Admin UI**: rewrite `app/(app)/admin/users` and `app/(app)/admin/groups`
  to the table + modal pattern; the separate `new/` and `[id]/` create/edit
  pages are replaced by in-list modal editing.
- **No impact** on auth/login, student data, or grades.
