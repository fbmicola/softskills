# Project: Key Competencies Manager (Gestor de Capacitats Clau)

## Purpose

Web application that lets a group **tutor** manage the portfolio of students
assigned to their group and track each student's **key competencies** (skills
such as autonomy, teamwork, etc.). Each student holds a grade per assigned
competency; those grades roll up into a final competency score via a
**per-group configurable weighted average**.

Users and access:
- Every person is a **user** with an email and a login method (**local**
  password or **Google**). Login method and permissions are independent — a user
  can sign in either way regardless of what they can do.
- **Admin**: write access **everywhere** (manages users, groups, competencies,
  all data).
- Per-group roles — a user can hold **different roles on different groups at the
  same time**:
  - **Tutor** of a group → **write** access to that group. A group has exactly
    one tutor (mandatory); a user may be tutor of **several** groups.
  - **Observer** of a group → **read-only** access to that group. A group may
    have **many** observers; a user may observe **many** groups.
- **Google** sign-in is gated by a **database allow-list** (the email must match
  a registered user); the email domain is **not** enforced. **Local** users sign
  in with email + password. A bootstrap admin is seeded from the environment.

## Domain glossary

- **User** (usuari): anyone who can sign in. Fields: first name, last name,
  email, **teacher code** (`codi_docent`, unique), login method
  (`local` | `google`), password hash (local users only), and the `admin` flag.
  Also owns personal **UI preferences** (see User preferences).
- **Admin**: a user with the admin flag — write access **everywhere**; manages
  users, groups, the competency catalog and all data from the admin dashboard.
  A single bootstrap admin is seeded from the environment; further admins are
  created by an admin.
- **Tutor** (tutor): a user's **write** role over a specific group. Each group
  has exactly one tutor (mandatory); a user may be tutor of several groups. This
  is the term for whoever can edit a group's data.
- **Observer** (observador): a user's **read-only** role over a specific group.
  A group may have many observers; a user may observe many groups.
- **User preferences** (preferències): per-user UI settings edited from the
  user's own settings screen. Currently: **accent colour** (default the institute
  green `#1D9E75`) and **interface density** (comfortable | compact). They affect
  only that user's view and load with their session.
- **Group** (grup): a class with exactly one tutor (its writer). Identifying
  fields: **name** (`nom`, unique), **code** (`codi`, unique — a human
  identifier distinct from the DB id), and **classroom** (`aula`, the room it
  resides in). Classified by a **study** (`study_id`) and a **level** (`nivell`,
  the course number within that study). Owns the set of competencies in play,
  their weights, its students, and its observers.
- **Study** (estudi): a classification catalog entry a group belongs to. Fields:
  **name** (`nom`, unique) and **number of courses** (`num_courses`, now
  informational — used for the level dropdown, not for any automatic rollover).
- **Student** (alumne): belongs to one group at a time. Fields: full name, email,
  date of birth, photo, town/locality, postal address, a **promotes** flag
  (`promociona`, a boolean the tutor sets from the student list to mark
  end-of-year promotion), plus a grade per competency. A student can be **moved
  between groups** (admin-only) — see the mobility rule under Business rules.
- **Competency / Key skill** (capacitat clau / skill): a trackable ability
  (autonomy, teamwork, ...). Assigned at the **group** level; every student in
  the group inherits the assigned competencies.
- **Grade** (nota): a student's score for one competency.
- **Weight** (pes): the contribution of a competency to the final score,
  configured per group.
- **Final competency score** (nota final de capacitats): weighted average of a
  student's competency grades using the group's weights.
- **Snapshot** (foto): a frozen record of the **whole group's** key-competency
  grades at a given moment, identified by the **date** it was taken (no name).
  Kept as history so a tutor can revisit any past date and restore it.
- **Feedback**: a per-student email summarising that student's competency
  scores and final grade, composed from a deterministic template (never AI),
  sent by a group writer to eligible students. See Business rules.
- **Dashboard** (tauler): the landing screen after login. Admins see a
  centre-wide overview (counts, grade distribution, system-health issues,
  recent activity); a tutor/observer sees only their own groups' overview.
- **App settings** (configuració): a single-row global configuration edited
  only by admins — currently the session **inactivity timeout** and the
  **institute logo** (stored in the DB, shown on the login screen).

## Domain model (initial)

```
User (id, email, codi_docent unique, login_method, password_hash?, is_admin, first/last name)
Study (id, name unique, num_courses)       # classification catalog
Group (id, name unique, code unique, classroom, tutor_id, study_id, level)
Group (N) ──── (1) Study                    # study_id: RESTRICT
Group (N) ──── (1) User                    # tutor_id: exactly one tutor per group
                                           #  (NOT NULL, NOT unique — a user may
                                           #  tutor many groups)
GroupObserver (group_id, user_id)          # M:N read-only observers
Group (1) ──── (N) Student
Group (1) ──── (N) GroupCompetency         # competency + weight for this group
Student (1) ── (N) StudentCompetencyGrade  # grade per group competency
Group (1) ──── (N) CompetencySnapshot      # whole-group grades frozen at a date
User (1) ───── (1) UserPreferences         # accent colour, density
Competency (catalog, reusable across groups)
```

Admin is a user-level flag (write everywhere). Tutor and observer are
**per-group roles**, so one user can be tutor of one group and observer of
others at the same time; effective access is the union (admin overrides all).

Notes:
- A student's set of gradeable competencies is derived from their group's
  `GroupCompetency` rows. Grades reference the group competency, not the raw
  catalog entry, so weights and membership stay consistent.
- Final score = Σ(grade_i × weight_i) over the group's competencies, where the
  weights are percentages that **must sum to exactly 100%** (see Business
  rules). The score is only computed when **all** grades are present.

### Grade scale (decided)

- Each competency grade is **quantitative, 0–10, one decimal** (e.g. `7.4`).
- The final competency score is computed as above (keeps one decimal for the
  raw value) and **displayed rounded to an integer** using standard
  half-up rounding: `7.4 → 7`, `7.5 → 8`.
- Store the raw weighted value with precision; round only for display so
  recomputation stays exact.

### Business rules (decided)

- **Weights sum to 100%**: a group's competency weights must always total
  exactly 100%. Reject any save (competency add/remove or weight edit) that
  breaks this invariant.
- **All grades required**: the final score is not computed while any assigned
  competency is ungraded. Entering every grade is mandatory. If a competency
  cannot be graded, the tutor removes it from the group's formula and
  redistributes the weights over the remaining competencies (back to 100%).
- **Editing weights with existing grades**: allowed, but the UI must **warn**
  that it re-computes and affects the marks of the **whole group**. After the
  change, recompute all affected students' final scores.
- **Date format**: configurable by the admin in the dashboard;
  **default `DD/MM/YYYY`**.
- **Photos**: stored **in the database** (as bytea/blob), not on a filesystem
  or object store. Enforce size/format limits at upload.
- **Competency snapshots (history)**: a tutor can save a **snapshot** of the
  **whole group's** key-competency grades at a moment in time. Snapshots have
  **no name** — they are identified by the **date** they were taken, **one
  snapshot per date** (saving again the same day replaces that date's snapshot).
  The tutor sees a list of dates and, by clicking a date, can **restore**
  (reload) that snapshot's grades **and weights** as the current values for the
  group — the group returns to the snapshot's state. Restoring overwrites both
  the current grades and the current weights. The UI must **advise the tutor to
  save the current state as a snapshot first**, so they can recover it later.
  A snapshot records **which key competencies** it froze. **Restore is only
  allowed when the group's current key competencies match the snapshot's**; if
  they diverge, restore is **blocked** and the UI shows which key competencies
  the snapshot has and states it cannot be restored until the group's
  competencies match those.
- **Deletion**: **hard delete** — deleting removes the record permanently, with
  a mandatory confirmation step first. No recycle bin / soft delete. Deleting a
  student purges **everything** belonging to them (grades, snapshots, photo)
  — no orphaned or anonymized entries remain.
- **Student mobility (move between groups)**: promotion is **manual**, not an
  automatic academic-year rollover (students redistribute across groups, so the
  destination can't be derived). Groups are **permanent containers**; students
  are moved between them by an **admin-only**, transactional operation. Moving a
  student **resets their grades**, **deletes their snapshot rows in the origin
  group** (that history is left behind), and **resets `promotes` to false** —
  the destination group grades them fresh. In-app confirmation names these
  losses before the move.
- **Feedback emails**: a group writer can email each eligible student a summary
  of their competency scores and final grade. The body is a **deterministic
  template** (no AI): scores + rounded final + a fixed "automated, no-reply,
  contact your tutor" footer; the tutor's editable base template supplies the
  surrounding prose and each body may be edited in situ before sending. Only
  students with a **complete final score and an email on file** are eligible;
  the rest are skipped and reported. Sent via **Postmark** (fixed sender, BCC
  the tutor); at most **one bulk send per group per hour**; every attempt is
  recorded for audit and the rate limit, but the **body is never stored**.
- **Session inactivity**: sessions auto-close after an **admin-configurable
  idle timeout** (default 5 min), enforced client-side (warning + logout) and
  server-side (session invalidation, fails closed), plus a fixed session
  ceiling.

## Architecture

Single Next.js project (monorepo-in-one-repo). The backend lives **inside** the
same project as a dedicated folder — no separate service.

```
/                       # Next.js (App Router) + TypeScript
  app/                  # Frontend routes + UI + API route handlers
    api/                # Thin HTTP layer -> delegates to server modules
  server/               # Backend. Domain-oriented, framework-agnostic.
    modules/
      auth/                 # local + Google sign-in, session, authorization
      admin/                # admin dashboard operations
      users/                # users + per-group roles (tutor / observer)
      studies/              # study classification catalog
      groups/               # incl. study/level + observer management
      students/             # incl. ieduca import + move between groups
      competencies/
      grades/
      snapshots/            # competency-grade history + restore
      evaluation-export/    # per-group grade matrix -> xlsx
      evaluation-backup/    # all groups' xlsx bundled -> zip (admin)
    <each module>/
      <module>.repository.ts   # Raw SQL (node-postgres). No ORM.
      <module>.service.ts      # Business logic. No SQL, no HTTP.
      <module>.types.ts        # Domain types.
      <module>.schema.ts       # Input validation (zod).
      <module>.test.ts         # Unit tests.
    db/
      client.ts                # pg pool, single connection source.
      migrations/              # Plain SQL migrations, ordered.
      queries/                 # Optional: named SQL kept out of TS if large.
    shared/                    # Errors, result types, logging, config.
  components/           # Reusable UI (Catalan-facing).
  lib/                  # Frontend helpers (fetch client, formatting).
```

### Layering rules (strict)

- **Route handler (api/)**: parse request, authenticate, authorize, call a
  service, map result to HTTP. No business logic, no SQL.
- **Service**: business rules and orchestration. Pure TypeScript, testable
  without a database or HTTP. No SQL strings.
- **Repository**: the *only* place that talks to Postgres. Raw parameterized
  SQL via `pg`. Returns domain types, not raw rows leaking to callers.
- Dependencies point inward: `api -> service -> repository`. Never the reverse.
- Each competency/feature is added as a self-contained module so the codebase
  grows organically, one OpenSpec change at a time.

## Tech decisions

- **Frontend**: Next.js (App Router) + TypeScript + Tailwind CSS.
  Suggested additions: **shadcn/ui** (accessible component primitives on top of
  Tailwind) and **TanStack Query** for client-side data fetching/caching.
- **Backend**: Node.js inside Next.js route handlers delegating to `server/`.
  Database access with **node-postgres (`pg`)** using **raw, parameterized
  SQL** — no ORM, no query builder.
- **Database**: PostgreSQL. Schema changes via ordered plain-SQL migrations
  (e.g. `node-pg-migrate` or a hand-rolled runner). Never edit the DB by hand.
- **Auth**: one **users** table, two sign-in mechanisms on **Auth.js
  (NextAuth)**, and role-based authorization:
  - **Local** → Credentials provider: any user with `login_method='local'` and a
    password hash (argon2/bcrypt, never plaintext) signs in with email +
    password — not only the admin.
  - **Google** → Google provider, gated by a **DB allow-list**: sign-in succeeds
    only if the Google email matches a user row. The email **domain is not
    enforced** (no `hd`). The admin is responsible for keeping the allow-list
    accurate.
  - **Authorization** is derived server-side from the user's `is_admin` flag and
    their per-group roles: admin writes everywhere; a group's tutor writes that
    group; observers read their assigned groups. Fail closed; never trust the
    client. A bootstrap admin is seeded from the environment.
- **Validation**: **zod** at every trust boundary (API input, config).
- **Tests**: **Vitest** for unit tests (services + repositories with a test
  DB). **Playwright** later for end-to-end auth/UI flows.
- **Config/secrets**: environment variables, never committed. `.env.example`
  documents required keys.

## Design language

One consistent visual language across every screen, present and future. It must
not degrade as the app grows. See `CLAUDE.md` (UI & design system) for the
enforceable rules; the intent:

- **Token-driven**: components read semantic design tokens (CSS variables), never
  hardcoded colour/spacing/radius. A new screen composes tokenized primitives and
  inherits the look automatically.
- **Per-user theming**: accent colour (default institute green `#1D9E75`) and
  density (comfortable | compact) are per-user preferences, applied globally at
  runtime via a single accent token and a `data-density` root attribute.
- **Tone**: modern, warm, human, uncluttered — clearly a school tool, not a
  generic template. Two type weights, sentence case, hairline borders, semantic
  use of colour (accent = identity/primary; green/amber/red = grade meaning),
  plain Catalan microcopy.
- **Built to extend**: dark mode and future accents/densities must be possible
  without touching components — only tokens change.

### App shell & navigation

A single persistent layout wraps every authenticated screen, WordPress-admin
style:

- **Left sidebar (nav)**: lists all the sections/options. **Collapsible** via an
  icon toggle — expanded shows label + icon, collapsed shows icons only. Its
  collapsed/expanded state persists per user.
- **Bottom of the sidebar (account area)**: the logged-in user's profile photo
  and name, a **settings** entry (where accent colour and density live), and
  **log out**. Pinned to the bottom-left, classic app layout.
- **Main panel (content)**: the large central area that renders whatever option
  is selected in the sidebar. Screens are built to fill this panel.
- The shell reads the user's theming (accent, density) so the whole frame and
  content stay consistent. All users share the same shell; the sidebar options
  shown depend on the user's permissions (admin vs per-group tutor/observer).
- Build the shell once as a tokenized layout primitive; every new section plugs
  into it rather than reinventing page chrome.

## Non-functional requirements

- **Data protection (RGPD/LOPD)**: students' personal data (birth date, photo,
  postal address) is sensitive and likely belongs to **minors**. Treat this as
  a first-class requirement: least-privilege access, encryption in transit,
  encrypted storage for photos, a data-retention and deletion policy, and a
  documented lawful basis. This must be specced before storing real student data.
- **Authorization**: enforced server-side on every query (row-level checks).
  Access derives from the user's admin flag and per-group roles (tutor = write,
  observer = read). A user must never load or modify a group they are not admin,
  tutor or observer of.
- **Accessibility & i18n**: UI in Catalan, accessible (shadcn/ui helps).
- **Testing**: business logic covered by unit tests; auth/authorization covered
  by tests before launch.

## Conventions for OpenSpec changes

- One competency/feature = one change proposal. Keep changes small and shippable.
- Every change touching student data restates the data-protection impact.
- Specs written in English; domain/UI terminology in Catalan.
- New backend code follows the module + layering rules above.

## Decided

- **Users & roles**: one users table; login method (`local` | `google`) is
  independent of permissions. **Admin** = write everywhere; **tutor** = write a
  group (each group has one tutor; a user may tutor several groups); **observer**
  = read assigned groups (M:N). Google gated by DB allow-list (no domain check);
  local sign-in for any local user; a bootstrap admin is seeded from env.
- **Data protection**: minors' data stored; family consent handled offline.
  Technical RGPD/LOPD safeguards still required (see Non-functional).
- **Grade scale**: 0–10 with one decimal; final score displayed rounded to an
  integer, half-up (see Grade scale).
- **Weights, missing grades, weight editing, photo storage, competency
  snapshots, deletion, date format**: see Business rules.
- **Deletion is total**: deleting a student purges all their data — no
  orphaned/anonymized entries.
- **History via snapshots**: no fixed academic terms. History is modelled as
  **whole-group** snapshots of competency grades, identified by date (no name),
  browsable by clicking a date and restorable. On restore the UI advises saving
  the current state as a snapshot first.
- **Groups classified by study + level**: each group belongs to a **study**
  (catalog, unique name) and carries a **level** (course number within the
  study). `num_courses` is informational only — there is **no** automatic
  year rollover; promotion is manual (see Student mobility).
- **Promotion is manual, not an academic-year rollover**: groups are permanent;
  students move between them via the admin-only move operation. The full
  academic-year model is **shelved**; lightweight history is served by the
  admin **backup ZIP** (one xlsx per group).
- **Schedule**: out of scope for now — to be revisited later if adopted.

## Open questions (to spec before/at implementation)

_None outstanding. The domain, rules, and architecture are settled enough to
start the first OpenSpec change._
