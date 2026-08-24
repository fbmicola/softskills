# CLAUDE.md

Project-wide rules for Claude Code. Always applies. For domain, data model and
architecture rationale, see `openspec/project.md` (the source of truth for
*what* we build; this file is *how* we work).

## Language

- Code, comments, commit messages, docs, specs, and identifiers: **English**.
- User-facing UI text and domain terminology: **Catalan**
  (tutor, grup, alumne, capacitats clau, horari, nota).
- Keep user-facing strings in a dedicated place (not hard-coded in logic) so
  the Catalan UI stays consistent.

## Spec-driven workflow (OpenSpec)

- This project uses **OpenSpec**. Non-trivial features start as a change
  proposal under `openspec/changes/`, not as ad-hoc code.
- Follow the instructions in `openspec/AGENTS.md` for the change lifecycle.
- Before writing code, confirm the relevant spec/tasks exist and are approved.
- One feature/competency = one small, shippable change.

## Tech stack (summary)

- Next.js (App Router) + TypeScript + Tailwind CSS; shadcn/ui + TanStack Query.
- Backend inside the same project under `server/` (no separate service).
- PostgreSQL via **node-postgres (`pg`)** with **raw parameterized SQL**.
  **No ORM and no query builder.**
- Auth.js (NextAuth) over one **users** table: Credentials provider (any local
  user, email + password, hashed with argon2/bcrypt) + Google provider gated by
  a **DB allow-list** (sign-in only if the Google email matches a user row; email
  domain **not** enforced). Login method is independent of permissions. A
  bootstrap admin is seeded from env.
- Validation with **zod**. Tests with **Vitest** (+ Playwright for e2e later).

## Architecture rules (non-negotiable)

- Layering: `app/api` (HTTP) → `server/modules/*/service` (logic) →
  `server/modules/*/repository` (SQL). Dependencies point inward only.
- **SQL lives only in repositories.** Services and route handlers never contain
  SQL. Always use parameterized queries — never string-concatenate input.
- Each feature is a **self-contained module** with repository, service, types,
  schema, and tests. Design for organic growth, one change at a time.
- Keep functions small, single-responsibility, and separated by folder.
  Prefer composition over inheritance. Avoid circular dependencies.
- Route handlers must authenticate the session and enforce **authorization** on
  every request, derived server-side from the user's `is_admin` flag and their
  per-group roles: **admin** writes everywhere; a group's **tutor** writes that
  group; **observers** read their assigned groups (read-only). A user can be
  tutor of some groups and observer of others at once — access is the union.
  Fail closed. Never trust the client.
- The weighted-average calculation is core logic: grades 0–10 with one decimal;
  the final score is displayed rounded to an integer, half-up (`7.5 → 8`). Keep
  the raw value precise; round only at display. Unit-test this thoroughly.

### Grading invariants (enforce server-side)

- A group's competency **weights must sum to exactly 100%**. Reject any save
  (add/remove competency, edit weight) that violates this.
- The final score is computed **only when every assigned competency is graded**.
  Grades are mandatory; do not average over a partial set.
- Editing weights when grades already exist is allowed but must **recompute all
  affected students** and surface a warning that it changes the whole group.
- **Photos are stored in the database** (bytea); validate size/format on upload.
- **Deletion is hard delete** with a required confirmation — no soft delete.
  Deleting a student cascades to **all** their data (grades, snapshots, photo);
  leave no orphaned or anonymized rows.
- **Competency snapshots**: a tutor can freeze the **whole group's** grades at a
  moment; snapshots are identified by **date** (no name), browsable by clicking
  a date, and restorable (overwrites current grades **and weights** — the group
  returns to the snapshot's state; only allowed when the group's competencies
  match the snapshot's). Before restoring, advise the tutor to snapshot the
  current state first so nothing is lost.

## UI & design system

The visual language must stay identical across every screen — current and
future. The only way to guarantee that is: **components never hardcode colour,
spacing, radius or type. They read design tokens (CSS variables).** A new screen
is built by composing tokenized primitives, so it inherits the look for free.

- **Stack**: Tailwind CSS v4 + shadcn/ui. Use shadcn/ui primitives; style only
  through tokens/utilities, never inline hex or magic pixel values.
- **Tokens are the single source of truth.** Define semantic CSS variables on a
  root element (e.g. `--accent`, `--surface`, `--text`, `--border`, `--radius`,
  control heights, spacing scale). Components reference these, never raw values.
- **Theming is per-user and runtime-swappable** (stored in user preferences,
  see `project.md`):
  - **Accent colour**: default is the institute green `#1D9E75`. Each user can
    override it from their settings. Implement as a single `--accent` token (plus
    derived tints) so one value re-themes the whole app. Never scatter the accent
    hex across components.
  - **Density**: comfortable (default) vs compact, chosen by the user. Implement
    as a `data-density` attribute on the root that remaps spacing / control-height
    tokens. Components must not set fixed paddings that ignore density.
  - Both preferences load with the session and apply globally; nothing per-screen.
- **Colour meaning, not decoration**: accent for identity/primary actions only;
  reserve green/amber/red for genuine success/warning/danger (e.g. the grade
  badge scale). One accent per view. Text on a tinted background uses a dark
  shade of that same hue, never plain black.
- **Typography**: two weights only (400 regular, 500 medium). Clear hierarchy by
  size, not by piling on bold. Sentence case everywhere — never Title Case or
  ALL CAPS.
- **Shape & space**: hairline borders (~0.5px), `--radius` for controls, larger
  radius (~12px) for cards. Generous, consistent whitespace driven by the
  spacing scale.
- **Microcopy (Catalan)**: warm, plain, human. Sentence case, verb-first
  actions, no exclamation marks on system messages, no "clica aquí". Errors say
  what happened and what to do. Keep strings centralized (see Language).
- **Forms**: mark required fields with a **red asterisk (`*`)** next to the
  label (a shared token/colour for the required marker), the professional
  convention — never rely on the word "obligatori" alone. Optional fields carry
  no marker. Validation errors appear inline next to the offending field in
  plain Catalan. Apply this uniformly across every form (users, groups,
  students, and future ones).
- **Accessibility**: every colour pairing must pass contrast in the user's
  chosen accent; interactive elements are keyboard-reachable and labelled;
  respect `prefers-reduced-motion`.
- **Dark mode**: build with tokens so a dark theme can be added later without
  touching components. Never hardcode a colour that would break it.
- **Responsive (mobile-first)**: every screen must work from phone width up to
  desktop. Use Tailwind breakpoints; never assume a fixed wide viewport. The
  **app shell sidebar collapses into a toggleable drawer/menu on narrow screens**
  (hidden by default on mobile, opened by a hamburger button) instead of taking
  fixed horizontal space. **Data tables must NOT require horizontal scrolling on
  small screens**: on narrow (mobile) viewports the table **collapses into a
  stacked card/list layout** — one card per row, showing label + value pairs
  vertically with the row actions as icon buttons — while at `md` and up it
  renders as the normal table. (Horizontal scroll is a last-resort fallback only
  for exceptionally wide data, never the default.) Modals/dialogs fit the
  viewport (full-width sheet on mobile if needed). Touch targets stay comfortably
  tappable.

When adding a screen, reuse existing tokenized components and patterns; if a new
pattern is needed, add it as a tokenized primitive so the whole app can share it.

- **App shell (WordPress-admin style)**: one persistent layout for every
  authenticated screen — a **collapsible left sidebar** (icon toggle; label+icon
  expanded, icons-only collapsed, state persisted per user) whose **bottom-left**
  holds the profile photo + name, a settings entry, and log out; plus a large
  **central content panel** that renders the selected option. Build it once as a
  tokenized layout primitive; new sections plug into it, never re-create page
  chrome. Sidebar options shown depend on the user's permissions (admin vs
  per-group tutor/observer).

- **Data-management screens (lists + editing)** — every list/CRUD screen (users,
  groups, and future ones) uses ONE shared, tokenized pattern, not a bespoke
  layout per screen:
  - A real **data table** with a **header row** per column, hairline row
    separators, and **alternating row tint** derived from the accent token (a
    very subtle wash, e.g. `--accent` at low alpha or a neutral surface step) so
    it re-themes with the user's accent — never hardcoded stripes.
  - A **keyword search box pinned at the top** of the list that **filters rows
    live as you type** (client-side, debounced), matching across the visible
    columns.
  - **Create and edit happen in a modal/dialog overlaid on the same list** —
    never a navigation to a separate page. The dialog has a clear **cancel / X**
    that closes without saving, and closing on backdrop/Escape is allowed.
  - **Feels fluid**: optimistic or snappy updates, no full-page reloads, focus
    moved into the dialog on open, list re-filtered instantly.
  - **Sortable columns**: clickable sortable headers toggle ascending/descending
    with a direction indicator (two-state toggle, not a cycle back to unsorted);
    numeric columns sort numerically, text case-insensitively, empty values last.
    On mobile (card view, no clickable headers) an "Ordena per…" control drives
    the same sort state. Columns opt in per column; non-textual columns (avatars,
    live checkboxes) stay unsortable.
  - **Pagination**: a page-size selector (**10 / 20 / 30 / Tots**, default 20;
    "Tots" shows all) plus previous/next and a page indicator. Client-side.
    Combined pipeline is always **filter → sort → paginate**; changing the query,
    sort, or page size resets to page 1.
  - **Row actions are icon buttons** (edit, delete, …), using the **same icon
    set as the sidebar** — never text labels like "Edita"/"Esborra". Each icon
    button carries an accessible label (`aria-label`/tooltip); destructive
    actions (delete) use the danger colour.
  - Build this as a **reusable tokenized table + dialog primitive** (e.g. a
    `DataTable` + `EditDialog` in `components/`), so a new management screen is
    just columns + a form, and inherits search, sorting, pagination, headers,
    zebra, and modal editing for free. Reuse shadcn/ui `Dialog`, `Table`, `Input`
    primitives.

- **Group dashboard (per-group page `app/(app)/groups/[id]`)** — the command
  centre for one group, laid out as a **hybrid**:
  - A **group header**: name, code, classroom, tutor, plus a **summary metric
    strip** always visible (alumnes, capacitats, weight sum with its 100% state,
    group average) for an at-a-glance read without entering any section.
  - **Tabs** below give each section the full width: **Alumnes**, **Capacitats**,
    **Avaluació** (the default/opening tab), and **Feedback**.
    The Avaluació tab hosts the students × competencies grade matrix (built in
    the grades change); the final score shows only when all of a student's
    competencies are graded.
  - Header action **"Guardar avaluació actual"** = the group snapshot ("foto");
    never labelled "foto" in the UI (a teacher reads that literally). Snapshot
    history is browsed by date.
  - **"Exportar xlsx"** (Avaluació toolbar) exports the group's grade matrix.
  - The **Feedback** tab is shipped: it composes a deterministic per-student
    email (competency scores + rounded final + a fixed "automated, no-reply"
    footer; the tutor's editable base template supplies the surrounding prose,
    and each body can be edited in situ before sending) and sends it via
    **Postmark** (`From = info@insbaixcamp.org`, BCC the tutor), only to
    students with a complete final score and an email on file, at most **one
    bulk send per group per hour**, recording every attempt in `feedback_sends`
    without ever persisting the body. See `Data & security`.
  - Reuses the shell, tokens, `DataTable`/dialogs, mobile card layout, icon
    actions and plain-Catalan errors — the dashboard is a composition, not new
    chrome.

## Data & security

- Student data (birth date, photo, address) is sensitive and likely belongs to
  **minors**. Apply least privilege, validate all input, and enforce per-group
  isolation server-side on every query. See RGPD/LOPD notes in `project.md`.
- Secrets come from environment variables only. Never commit `.env`; keep
  `.env.example` current. Prod secrets (DB URL, `NEXTAUTH_SECRET`, Google
  OAuth, `POSTMARK_SERVER_TOKEN`) live in the host's env config.
- **Email (feedback)**: sent through **Postmark** via an isolated gateway that
  reads `POSTMARK_SERVER_TOKEN` from env. The email **body is never persisted**
  (only recipient, status and Postmark id land in `feedback_sends`). Emailing a
  minor's grades is sensitive: keep the audit trail, never log the body.
- **Global config & sessions**: system-wide admin settings (idle-logout
  timeout, institute logo bytes) live in a **single-row `app_settings`** table,
  edited only by admins from the shared "Configuració" screen. Sessions
  auto-expire after the configured **inactivity** window — enforced both
  client-side (idle watcher + warning) and server-side (JWT invalidation, fails
  closed) — on top of the fixed session ceiling. The institute logo is the only
  publicly readable setting (needed pre-login); everything else requires a
  session.

## Database changes

- All schema changes go through **ordered SQL migrations** in
  `server/db/migrations/`. Never modify schema by hand or outside a migration.
- One connection source: `server/db/client.ts` (a single `pg` pool).

## Testing

- Write **Vitest** unit tests alongside the code (`*.test.ts`).
- Cover service business logic (e.g. the weighted-average calculation) and
  authorization checks. Run tests before considering a change done.
- Repository tests run against a disposable test database, not production.

## Code style

- TypeScript strict mode. No `any` unless justified with a comment.
- Return typed domain objects from repositories; don't leak raw DB rows upward.
- Handle errors explicitly; don't swallow them. Fail closed on auth.

## Commands

> Fill in once the toolchain is scaffolded, then keep these accurate.

- Install: `npm install`
- Dev: `npm run dev`
- Build: `npm run build`
- Test: `npm run test`
- Lint / format: `npm run lint` / `npm run format`
- Migrate: `npm run db:migrate`
