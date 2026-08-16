## Context

The project has Next.js (App Router), TypeScript, and Tailwind CSS v4 already
scaffolded (from `add-authentication`), plus a session that carries `role`
and `tutorId`/`adminId`. No shadcn/ui, no design tokens, and no app shell
exist yet. Every future feature screen (dashboard, groups, students, grades,
snapshots) depends on this foundation, so decisions here need to hold up
across the whole app, not just one screen.

## Goals / Non-Goals

**Goals:**
- One semantic token layer (CSS variables) that Tailwind utilities and
  shadcn/ui primitives read — no component hardcodes colour/spacing/radius.
- Per-tutor accent + density preferences, persisted in a real
  `tutor_preferences` table, applied at runtime with no page-specific logic.
- One reusable authenticated app-shell layout (sidebar + content panel),
  role-aware, built as a tokenized primitive.
- shadcn/ui wired in as the primitive component layer on top of the tokens.

**Non-Goals:**
- Dark mode implementation (tokens must not block it, but no dark theme
  ships in this change).
- Any real feature screens (dashboard content, groups, students, grades,
  snapshots) beyond placeholder panels needed to prove the shell works.
- Admin-specific preferences beyond what's needed to prove role-aware
  sidebar options (admin gets its own item set, no admin theming beyond
  what tutors get, unless later specced).

## Decisions

### 1. Tokens as CSS custom properties on `:root`, consumed via Tailwind v4 `@theme`
Define semantic variables (`--accent`, `--surface`, `--text`, `--border`,
`--radius`, `--radius-lg`, control heights, spacing scale) in `app/globals.css`
under `:root`, and map them into Tailwind v4's `@theme` block so utilities
like `bg-accent` or `rounded-radius` resolve to the tokens. Alternative
considered: a JS/TS theme object consumed only via inline styles — rejected
because it bypasses Tailwind utilities entirely and would fragment styling
between two systems; CSS variables let both Tailwind utilities and arbitrary
CSS reference the same source of truth, and they are also what makes runtime
theme-swapping (below) cheap.

### 2. Runtime theming via attribute-scoped CSS variable overrides
The tutor's `accent_color` and `density` are rendered as inline style
overrides / data attributes on the root layout element on the server (from
the session-loaded preferences), e.g. `style="--accent: <value>"` and
`data-density="compact"`. Derived accent tints are computed with a small
pure function (e.g. HSL lighten/darken) at render time from the single
accent value, not stored separately. Alternative considered: recompiling
Tailwind config per tutor — rejected, Tailwind classes are generated at
build time and can't branch on a runtime DB value; CSS variables are the
only mechanism that lets one build serve N accent colours per request.
`data-density` maps to spacing/control-height token overrides via CSS
attribute selectors (`[data-density="compact"] { --control-height: ...; }`).

### 3. `tutor_preferences` as its own 1:1 table, own module
A new table `tutor_preferences` (`tutor_id` PK/FK unique, `accent_color`,
`density`, `sidebar_collapsed`, timestamps) backs a new
`server/modules/tutor-preferences` module (repository/service/types/schema/
tests), mirroring the `auth` module's layering. Alternative considered:
adding these columns directly to `tutor` — rejected to keep `auth`'s schema
free of UI-preference concerns and because this module has a different
owner/lifecycle (UI foundation vs. identity), consistent with the project's
one-module-per-concern rule. Default row: created lazily (upsert) on first
preference read/write if missing, defaulting to institute green + comfortable
+ expanded, so no separate seed step is needed per tutor.

### 4. Preferences endpoint is self-service only, admin excluded from theming for now
`app/api/tutor-preferences` exposes GET (read own) and PATCH (update own),
guarded by a self-only check: session role must be `tutor` and the row
acted on must belong to that `tutorId` (same shape as `requireTutorOwning`,
but ownership here is "own preferences row", not "owns a group" — no stub
needed since the tutor row's own id is always known and doesn't depend on
groups). Admin does not get a theming settings screen in this change; the
shell still renders for admin with the default tokens.

### 5. shadcn/ui added as copied primitives, not a runtime dependency
Follow shadcn/ui's standard approach: components are generated/copied into
`components/ui/` (not installed as an npm package with its own styling),
configured to read Tailwind's token-backed utility classes. This keeps every
primitive editable and tokenized, matching the "components never hardcode
raw values" rule — a plain `npm install shadcn-ui` component library would
ship its own default colours that would have to be overridden per component
instead of inheriting tokens for free.

### 6. App shell as one layout component wrapping all authenticated routes
Add an `app/(app)/layout.tsx` segment (Next.js route group) that renders
`AppShell` (sidebar + content panel) around all authenticated pages, reading
the session (role) and tutor preferences (sidebar collapsed state) server-
side. `Sidebar` accepts a role-aware list of nav items (admin vs tutor sets,
defined in one place, not scattered). Collapse/expand toggling is a client
component that optimistically updates local UI state and persists the new
`sidebar_collapsed` value via the preferences PATCH endpoint.

## Risks / Trade-offs

- **[Risk] Inline `style` accent override on the root could be seen as an
  inline-hex violation of the "never hardcode colour" rule** → Mitigation:
  the *value* is still data-driven (from the tutor's stored preference, not a
  hardcoded literal in a component), and it's the single, intentional
  injection point for the whole token system — no other component ever sets
  `--accent` or any raw colour itself.
- **[Risk] Computing accent tints at render time (lighten/darken) could drift
  from designer-intended tints for certain hues** → Mitigation: use a
  well-tested HSL-based utility with fixed lightness steps, and revisit with
  real design review once more than the default green has been tried in
  practice.
- **[Risk] Self-service preferences endpoint could be confused with
  `requireTutorOwning(groupId)` from the auth module** → Mitigation: name it
  distinctly (e.g. `requireSelfTutor` or an inline check), and document in
  code that it is unrelated to group ownership.
- **[Trade-off] Lazy upsert of the preferences row vs. seeding one row per
  tutor at creation time**: avoids coupling this change to wherever tutors
  get created, at the cost of a slightly more complex read path (read-or-
  default-and-create). Accepted since tutor creation lives outside this
  change's scope.

## Migration Plan

1. Add migration creating `tutor_preferences` (1:1 with `tutor`, sensible
   column defaults so a lazily-created row needs no extra logic beyond the
   FK).
2. Add `server/modules/tutor-preferences` (repository, service, schema,
   guards/self-check, tests).
3. Add `app/api/tutor-preferences` GET/PATCH route handlers.
4. Define the token layer in `app/globals.css` + Tailwind v4 `@theme`
   mapping; wire root layout to read session + preferences and set
   `style`/`data-density`.
5. Add shadcn/ui primitives under `components/ui/` needed for the shell and
   settings form (button, sheet/collapsible for sidebar, avatar, switch/
   select for density, etc.).
6. Build `AppShell`/`Sidebar`/`ContentPanel` as tokenized primitives; add the
   `app/(app)/layout.tsx` route group wrapping authenticated pages.
7. Build the settings screen/panel (accent picker + density toggle) wired to
   the preferences endpoint.
8. No data migration/rollback concerns beyond the new table — additive only.

## Open Questions

- Exact accent-tint derivation formula (HSL steps) — to finalize during
  implementation with a couple of test swatches.
- Whether `sidebar_collapsed` persistence should debounce/throttle PATCH
  calls on rapid toggling — to decide during implementation based on feel.
