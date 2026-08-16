## Why

The app shell and the admin management screens were built for desktop: the
sidebar takes fixed horizontal space (unusable on a phone), the data tables
can overflow narrow viewports, and row actions are text links ("Editar" /
"Esborrar"). `CLAUDE.md` now mandates a mobile-first responsive UI and
icon-button row actions (same icon set as the sidebar). This change brings
the existing UI in line with those rules — no data model or migration
changes.

## What Changes

- **App shell → responsive drawer**: on narrow screens the left sidebar
  becomes a toggleable drawer/menu — hidden by default, opened by a
  hamburger button — instead of occupying fixed horizontal space. On
  desktop it behaves exactly as today (collapsible, persisted state). The
  whole shell works from phone width up to desktop.
- **Management screens (users & groups) → responsive**: the `DataTable`
  collapses into a stacked card/list layout below `md` (one card per row,
  label + value pairs, icon row actions) instead of scrolling horizontally,
  and renders the normal table at `md` and up; the create/edit and confirm
  dialogs fit the viewport (full-width sheet on mobile if needed); touch
  targets stay comfortably tappable.
- **Row actions → icon buttons**: the text "Editar" / "Esborrar" row
  actions (and the observer "Treure" / "Afegir" controls) become icon
  buttons using the same lucide icon set as the sidebar, each with an
  accessible label (`aria-label` / tooltip). Destructive actions (delete)
  use the danger colour. No text labels on row actions.

**Out of scope**: students, competencies, grades; any data/schema change.

## Capabilities

### New Capabilities
- `app-shell`: the persistent authenticated layout (collapsible sidebar +
  content panel, role-aware nav, per-user collapse-state persistence) and
  its responsive behavior. This capability has no prior main spec — the
  foundational shell change (`add-ui-foundation`) was archived without
  syncing its specs — so this change introduces the `app-shell` spec as a
  self-documenting capability: it restates the shell's core structural
  requirements (recovered from the archived `add-ui-foundation` spec) and
  adds the new responsive drawer requirement.

### Modified Capabilities
- `users`: the "User management screen uses the shared data-management
  pattern" requirement gains responsive behavior (mobile-usable table,
  viewport-fitting dialogs) and icon-button row actions.
- `groups`: the "Group management screen uses the shared data-management
  pattern" requirement gains the same responsive + icon-action behavior.

## Impact

- **Modified**: `components/shell/*` — `Sidebar` becomes a drawer on narrow
  widths (hamburger toggle, hidden by default on mobile, overlay/off-canvas)
  while keeping desktop behavior; `AppShell`/layout wire the mobile toggle.
- **Modified**: `components/data-table.tsx` — collapses into a per-row card
  layout below `md` (label + value pairs, icon row actions) and renders the
  normal table at `md`+; the optional per-column "hide below breakpoint" is
  kept but now only trims the desktop table.
- **Modified**: `app/(app)/admin/users/users-admin.tsx` and
  `.../groups/groups-admin.tsx` — swap text row actions for icon buttons;
  the observer add/remove controls in the group dialog become icons too.
- **Modified**: `components/{edit-dialog,confirm-dialog}.tsx` and/or the
  shadcn `Dialog` sizing — dialogs fit small viewports.
- **New (maybe)**: a small shadcn `Tooltip` primitive and/or an
  `IconButton` helper if needed for accessible icon actions; reuse
  `lucide-react` (already a dependency).
- **No impact** on auth/session, data model, or the server modules — this
  is a presentation-layer change only.
