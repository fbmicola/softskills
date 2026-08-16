## Why

Every future screen (admin dashboard, tutor group view, students, grades,
snapshots) needs to look and feel identical, support per-tutor theming, and
sit inside the same authenticated app shell. Building that foundation now —
before any feature screen exists — means every later change composes
tokenized primitives inside an existing shell instead of re-deriving layout,
colour, or spacing decisions per screen.

## What Changes

- Add a **design token system**: semantic CSS variables (`--accent`,
  `--surface`, `--text`, `--border`, `--radius`, control heights, spacing
  scale) defined on a root element. Tailwind CSS v4 + shadcn/ui primitives
  consume these tokens; no component hardcodes hex colours, pixel spacing, or
  radii.
- Add **per-tutor theming**, loaded with the session and applied globally:
  - **Accent colour**: defaults to `#1D9E75` (institute green), overridable
    per tutor via a single `--accent` token (plus derived tints).
  - **Density**: `comfortable` (default) or `compact`, applied via a
    `data-density` attribute on the root that remaps spacing/control-height
    tokens.
  - Preferences are **persisted now** in a new `tutor_preferences` table
    (1:1 with `tutor`), added via a new migration — no stub.
- Add the **authenticated app shell** (WordPress-admin style): a persistent
  layout for every authenticated screen with a collapsible left sidebar
  (icon toggle; expanded shows label+icon, collapsed shows icons-only;
  collapsed/expanded state persisted per tutor), bottom-left of the sidebar
  holding profile photo + name, a settings entry, and log out, plus a large
  central content panel. Sidebar options are role-aware (`admin` vs `tutor`).
  Built once as a tokenized layout primitive; future features plug screens
  into it rather than recreating page chrome.
- Add a **settings screen** (or panel) where a tutor changes accent colour
  and density; changes apply immediately and persist.

**Out of scope**: no dark mode implementation (tokens must merely not block
adding it later), no actual feature screens/content (dashboard content,
groups, students, grades) beyond placeholder panels needed to demonstrate the
shell, no admin-specific preference management beyond what's needed to prove
role-aware sidebar options.

## Capabilities

### New Capabilities
- `design-tokens`: the CSS-variable token system (colour, spacing, radius,
  type, control heights) that Tailwind/shadcn primitives consume; the rule
  that components never hardcode raw values.
- `tutor-theming`: per-tutor accent colour and density preferences, their
  persistence (`tutor_preferences` table), loading with the session, and
  runtime application via tokens/attributes.
- `app-shell`: the persistent authenticated layout (collapsible sidebar +
  content panel), role-aware sidebar options, and sidebar collapsed-state
  persistence.

### Modified Capabilities
_None — `auth` is unaffected; this change only reads the existing session
(`role`, `tutorId`) to drive shell/theming behavior, it doesn't change auth's
requirements._

## Impact

- **New**: `server/db/migrations/` — migration adding `tutor_preferences`
  (columns: `tutor_id` FK unique, `accent_color`, `density`, sidebar
  collapsed-state, timestamps).
- **New**: `server/modules/tutor-preferences/` — repository, service, types,
  schema (zod), tests, following the standard module layering.
- **New**: `app/api/tutor-preferences/` — route handler(s) to read/update the
  current tutor's preferences (`requireTutorOwning`-style self-only access:
  a tutor may only read/write their own row).
- **New**: `components/` — tokenized layout primitives (`AppShell`,
  `Sidebar`, `ContentPanel`) and a settings form for accent/density, built on
  shadcn/ui.
- **New/Modified**: root layout and global CSS — token definitions, root
  `data-density` attribute wiring, Tailwind v4 + shadcn/ui setup if not
  already present.
- **No impact** on student personal data; no impact on the `auth` module's
  requirements (only consumes its session output).
