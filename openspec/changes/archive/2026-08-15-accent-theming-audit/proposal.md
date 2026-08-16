## Why

CLAUDE.md requires that a user's accent colour re-theme the *whole* app from a
single `--accent` token. In practice, changing the accent in Settings only
re-tints a handful of elements (avatar, some buttons, switch); the sidebar
active item, tabs, links, focus rings, and most primary actions stay the
institute green regardless of the chosen accent. A quick check already rules
out hardcoded hex/`green-*` Tailwind classes in components — the leak is
upstream, in how the token chain is wired. We need to name the actual root
cause and fix the wiring so the accent promise in CLAUDE.md holds everywhere,
without touching semantic (success/warning/danger) colours.

## What Changes

- **Diagnose the root cause** of why most "identity" elements don't follow
  `--accent` and record it in `design.md` before any fix is written. Candidate
  causes to confirm or rule out: elements using semantic tokens (`--success`)
  instead of `--accent`; the shadcn compatibility chain (`--primary`,
  `--ring`, `--sidebar-primary`, etc.) not actually resolving against the
  live per-user `--accent` at runtime; Tailwind's `@theme` step baking in
  values at build time instead of staying dynamic.
- Re-wire every identity/primary/accent surface to follow `--accent` (or its
  `--accent-subtle` / `--accent-muted` / `--accent-strong` tints, or the
  shadcn `--primary` / `--ring` / `--sidebar-primary` tokens once those are
  confirmed to chain correctly) — including: active tab, identity
  selected/hover states, links, focus rings, the active sidebar item, primary
  buttons, and any other brand/identity highlight.
- Leave semantic colours untouched: the grade traffic-light scale
  (green/amber/red) and success/warning/danger states represent meaning, not
  identity, and must keep their current colours independent of the accent.
- Verify that saving a new accent in Settings re-themes the app immediately
  (client-side re-paint, no full reload needed) across all of the above
  elements — not just the few that already work.
- No data model, API, or migration changes. Presentation only.

## Capabilities

### New Capabilities
- `accent-theming`: defines that a single `--accent` token (with its derived
  tints) is the sole source for every identity/primary/brand surface in the
  app, applies immediately on change, and never leaks into semantic
  (success/warning/danger) colour usage. This is the first spec to describe
  design-token/theming behaviour as a testable requirement — CLAUDE.md states
  the intent, but no existing `openspec/specs/*` capability captures it.

### Modified Capabilities
_(none — no existing spec currently owns theming/design-token requirements to
amend; see New Capabilities.)_

## Impact

- `app/globals.css`: token chain (`--accent` → `--primary`/`--ring`/
  `--sidebar-primary`/etc. and the `@theme inline` block).
- `app/(app)/layout.tsx`: where the per-user `--accent` override is applied
  (currently scoped to `#app-shell-root`).
- `app/(app)/settings/settings-form.tsx`: client-side immediate re-theme logic
  (`applyAccentColor`).
- Sidebar, tabs, links, focus-ring, and primary-button components across
  `components/` that render identity/primary state.
- No changes to `server/`, database schema, or APIs.
- Out of scope: density theming (separate, tracked in `NOTES-roadmap.md`) and
  any business logic.
