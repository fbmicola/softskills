## Context

Groups and students exist; there are no competencies and no weights yet. This
change adds the competency catalog and per-group weighted assignment — the
structure the later grading change builds on. The hard constraint (from
`CLAUDE.md` / `project.md`) is that a group's competency weights sum to exactly
100%. Reused building blocks: `requireAdmin` / `requireGroupRead` /
`requireGroupWrite`, the shared `DataTable` / `EditDialog` / `ConfirmDialog` /
`FieldLabel` primitives, the module layering (SQL only in repositories,
parameterized), and the ordered SQL migrations. See `proposal.md` for scope.
No grades, final score, or snapshots here.

## Goals / Non-Goals

**Goals:**
- A reusable, admin-managed competency catalog (unique name, optional
  description).
- Per-group assignment of catalog competencies with an integer weight, edited
  and saved as one atomic set that must sum to exactly 100% (or be empty).
- Per-group authorization for the assignment; admin-only for the catalog.
- Deletion rules: catalog delete blocked while assigned; per-group removal only
  as part of a set that still sums to 100.

**Non-Goals:**
- Grades, the weighted-average/final score, and the "editing weights when grades
  exist recomputes affected students" rule (next change).
- Snapshots. Any student/user/auth change.

## Decisions

### 1. Two tables: `competencies` catalog + `group_competencies` assignment
Migration `0007_create_competencies.sql`:
- `competencies`: `id uuid pk`, `name text NOT NULL UNIQUE`, `description text`
  (nullable).
- `group_competencies`: `id uuid pk`, `group_id uuid NOT NULL REFERENCES
  groups(id) ON DELETE CASCADE`, `competency_id uuid NOT NULL REFERENCES
  competencies(id) ON DELETE RESTRICT`, `weight int NOT NULL`, a `UNIQUE
  (group_id, competency_id)` (a competency appears at most once per group), and
  a `CHECK (weight BETWEEN 1 AND 100)`.

`ON DELETE CASCADE` on `group_id` means deleting a group drops its assignments;
`ON DELETE RESTRICT` on `competency_id` is what blocks deleting a catalog
competency that is still assigned (Decision 5). Alternative considered: a single
table embedding competency name per group — rejected, it breaks reuse and the
unique-name catalog.

### 2. The per-group weights are edited and saved as one atomic set
The group's assignment is replaced **as a whole** in a single operation, never
row-by-row. The client submits the full desired set — every competency and its
weight — and the server validates the sum **once, at the end**, then writes the
whole set in one transaction.

Rationale: row-by-row editing is impossible under a strict 100% invariant — a
50/50 group could never add a third competency without transiently breaking
100%. Saving the entire set atomically (add / remove / re-weight together,
validating the total at the end) is what makes it viable and is exactly what the
"rebalance before accepting" rule requires. The API is therefore a **replace**
(PUT-like) of the group's competency set, not per-competency POST/PATCH/DELETE.

Alternative considered: per-row endpoints with a "draft/publish" toggle —
rejected as far more complex for no benefit; the atomic set-save is simpler and
inherently consistent.

### 3. The invariant is enforced server-side, transactionally
The service validates the submitted set before writing:
- an **empty** set is valid (sum 0 — a group with no competencies);
- a **non-empty** set MUST sum to exactly 100, each weight an integer 1–100,
  and no duplicate competency ids, all catalog ids must exist.
On violation it throws a domain error surfaced as a plain Catalan message
("Els pesos han de sumar 100%.", etc.). The repository then performs the write
inside a transaction: `BEGIN`, delete the group's existing `group_competencies`
rows, insert the new set, `COMMIT` (rollback on any error). This uses a
dedicated pooled client (`pool.connect()` + `client.query`), a new pattern for
this repo (existing repos use auto-commit `pool.query`); it is the first place
that needs multi-statement atomicity. The DB `CHECK` is a backstop; the
authoritative sum check is in the service (a cross-row sum the DB can't easily
enforce without triggers).

### 4. Endpoints
- **Catalog (admin only, `requireAdmin`)**:
  `GET/POST /api/competencies`, `PATCH/DELETE /api/competencies/[id]`.
- **Per-group set (`requireGroupRead` / `requireGroupWrite`)**:
  `GET /api/groups/[id]/competencies` (the current assignment: competency +
  weight), `PUT /api/groups/[id]/competencies` (replace the whole set). No
  per-competency write routes under the group — Decision 2.

### 5. Deletion rules
- Deleting a catalog competency assigned to any group is **blocked**: the
  `ON DELETE RESTRICT` FK raises, which the service maps to a readable Catalan
  ConflictError ("No es pot esborrar: la capacitat està assignada a un o més
  grups; treu-la d'aquests grups primer."). A pre-check (`SELECT 1 FROM
  group_competencies WHERE competency_id = $1`) gives the same message without
  relying on the driver error.
- Removing a competency from a group is not a standalone action; it happens by
  submitting a new set that omits it, which must still sum to 100 (Decision 2/3).

### 6. UI
- **Catalog**: `app/(app)/admin/competencies` using the shared management
  pattern (DataTable + `EditDialog` + `ConfirmDialog`); a new admin "Capacitats"
  sidebar item. A blocked delete shows the reason in the confirm dialog.
- **Per-group weights**: a section on `app/(app)/groups/[id]` listing the group's
  competencies with editable weights, an "add competency" picker (from the
  catalog, excluding already-assigned), remove buttons, a **live sum indicator**
  (e.g. "Suma: 90% / 100%") and a save disabled / error state until the set sums
  to 100. One save submits the whole set. Required marker on mandatory inputs,
  mobile card layout, icon actions, plain-Catalan errors. Shown read-only to
  observers (no write affordances), editable for tutor/admin.

## Risks / Trade-offs

- **[Risk] Sum invariant bypassed by a direct/partial write** → Mitigation: the
  only write path is the atomic set-replace that validates the total; the DB
  `CHECK` bounds each weight; no per-row endpoints exist.
- **[Risk] First transactional repository code** → Mitigation: encapsulate the
  `connect`/`BEGIN`/`COMMIT`/`ROLLBACK`/`release` in one repository function;
  unit-test the invariant in the service (pure) and the replace in a repo test.
- **[Risk] Catalog delete error leaks a raw FK message** → Mitigation: pre-check
  assignment and throw a readable ConflictError before attempting the delete.
- **[Trade-off] Integer weights 1–100 (no fractions, no zero)** → simplest and
  matches whole-percent weighting; a zero-weight assignment is meaningless (omit
  the competency instead). Revisit if fractional weights are ever needed.

## Migration Plan

1. Add `0007_create_competencies.sql` (both tables, FKs, unique + check).
2. `competencies` module: types, schema (zod, Catalan), repository (catalog CRUD
   + `getGroupCompetencies` + transactional `replaceGroupCompetencies` +
   assignment pre-check for delete), service (catalog logic + set-sum invariant),
   tests (invariant: empty ok, sum≠100 rejected, duplicates rejected, unknown id
   rejected; catalog delete blocked while assigned).
3. Route handlers: catalog (`requireAdmin`) and per-group set
   (`requireGroupRead`/`requireGroupWrite`).
4. UI: admin catalog screen + sidebar item; group page weights section with live
   sum + single atomic save.
5. Verify `npm run lint`, `npx tsc --noEmit`, `npm run test`, and
   `npm run db:migrate` on a scratch DB.

Rollback: additive (new tables, module, routes, screens); revert = drop the two
tables and remove the new files. No existing schema/behaviour changes.

## Open Questions

- ~~Weight granularity?~~ **Resolved**: weights are integers 1–100 (whole
  percents, no fractions, no zero). Grade values (0–10, one decimal) are a
  separate later concern.
