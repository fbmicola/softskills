## Why

The product's whole purpose is assessing students against **capacitats clau**
(competencies), each carrying a **weight** in the final score. We now have
groups and students but no competencies and no weights, so there is nothing to
grade against. This change introduces the competency catalog and per-group
weighted assignment — the structure the grading logic (a later change) will
build on — with the core invariant that a group's weights sum to exactly 100%.

## What Changes

- **Competency catalog** (migration `0007`): a new `competencies` table
  (`name` unique, optional `description`), reusable across groups. Admin-only
  CRUD (`requireAdmin`) via the shared data-management pattern
  (DataTable + modal + confirmation).
- **Per-group competency weights**: a new `group_competencies` table
  (`group_id`, `competency_id`, `weight`) assigning catalog competencies to a
  group with an integer weight (0–100, whole percent). Managed by the group's
  tutor or an admin (`requireGroupWrite`); read with `requireGroupRead`.
- **Weight invariant (server-enforced)**: a group with **no** competencies is
  valid (sum 0); a group **with** competencies MUST have weights summing to
  **exactly 100%**. Any save that would violate it — adding or removing a
  competency, or editing a weight — is rejected with a clear Catalan message.
- **Deletion rules**:
  - Deleting a catalog competency that is assigned to any group is **blocked**
    (it must be removed from those groups first), surfaced as a readable reason.
  - Removing a competency from a group requires the remaining weights to be
    rebalanced back to 100% before the change is accepted.
- **UI**:
  - An admin screen for the competency catalog (shared management pattern).
  - Within a group's page, a section to assign/remove competencies and edit
    their weights, with a **live sum indicator** and 100% validation.
  - Both follow the design system: required marker on mandatory fields, mobile
    card layout, icon row actions, plain-Catalan errors.

**Out of scope**: grades and the final score (and the "editing weights when
grades exist recomputes affected students" rule), plus snapshots — all in the
next change. No student, user, or auth change.

## Capabilities

### New Capabilities
- `competencies`: the competency catalog (admin-managed, reusable, unique name)
  and the per-group weighted assignment (`group_competencies`) with the
  sum-to-100% invariant, per-group authorization, deletion rules, and the two
  management surfaces (catalog admin screen + in-group weights section).

### Modified Capabilities
<!-- None at the spec level. `group_competencies` references groups/competencies
     via FKs without changing the groups spec; the admin "Capacitats" sidebar
     entry is covered by app-shell's existing permission-aware-nav requirement
     (a new admin option, not a changed requirement). -->

## Impact

- **New**: `server/db/migrations/0007_create_competencies.sql` — `competencies`
  and `group_competencies` tables (FKs; catalog delete blocked while assigned;
  `group_competencies` cascades when its group is deleted).
- **New**: `server/modules/competencies/*` — repository, service (weight-sum
  invariant enforced transactionally), types, schema (zod, Catalan), tests.
- **New**: `app/api/competencies/**` (admin catalog CRUD) and
  `app/api/groups/[id]/competencies/**` (per-group assignment + weights) route
  handlers with the appropriate guards.
- **New**: an admin catalog screen (`app/(app)/admin/competencies`) plus a
  competencies/weights section on `app/(app)/groups/[id]`; a new admin
  "Capacitats" sidebar nav item (`components/shell/nav-items.ts`).
- **Reused, unchanged**: `requireAdmin` / `requireGroupRead` /
  `requireGroupWrite`, the shared `DataTable` / `EditDialog` / `ConfirmDialog` /
  `FieldLabel` primitives, and the `groups` table.
- **No impact** on students, users, auth, or existing migrations.
