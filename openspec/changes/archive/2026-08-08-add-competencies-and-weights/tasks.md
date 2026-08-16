## 1. Database

- [x] 1.1 Add `server/db/migrations/0007_create_competencies.sql`: `competencies`
      (`id`, `name` NOT NULL UNIQUE, `description` nullable) and
      `group_competencies` (`id`, `group_id` NOT NULL REFERENCES groups ON
      DELETE CASCADE, `competency_id` NOT NULL REFERENCES competencies ON DELETE
      RESTRICT, `weight int NOT NULL CHECK (weight BETWEEN 1 AND 100)`, UNIQUE
      (`group_id`, `competency_id`))
- [x] 1.2 Run `npm run db:migrate` on a scratch DB; confirm both tables, the
      cascade/restrict FKs, unique and check constraints exist

## 2. Competencies module

- [x] 2.1 `competencies.types.ts`: `Competency` (catalog) and
      `GroupCompetency` (competency + weight) domain types
- [x] 2.2 `competencies.schema.ts`: zod schemas (Catalan messages) — catalog
      create/edit (name required, description optional); and a group-set schema
      (array of `{ competencyId, weight }`, weight int 1–100)
- [x] 2.3 `competencies.repository.ts`: parameterized SQL — catalog `list` /
      `findByName` / `create` / `update` / `delete`; `isAssignedToAnyGroup`;
      `getGroupCompetencies`; and a transactional `replaceGroupCompetencies`
      (`connect` → BEGIN → delete existing → insert set → COMMIT / ROLLBACK)
- [x] 2.4 `competencies.service.ts`: catalog CRUD with unique-name check and
      assigned-delete block (readable Catalan ConflictError); `getGroupSet`; and
      `saveGroupSet` that validates the whole set (empty OK; else sum === 100,
      each weight 1–100, no duplicate competency ids, ids exist) before the
      atomic replace
- [x] 2.5 `competencies.service.test.ts` + `competencies.repository.test.ts`:
      cover unique-name rejection, delete-blocked-while-assigned, and the
      invariant (empty OK, sum ≠ 100 rejected, out-of-range/duplicate rejected,
      valid set replaces atomically; invalid set leaves prior set unchanged)

## 3. API

- [x] 3.1 `app/api/competencies/route.ts` (GET/POST) and
      `app/api/competencies/[id]/route.ts` (PATCH/DELETE), all `requireAdmin`;
      zod parse → plain-text errors
- [x] 3.2 `app/api/groups/[id]/competencies/route.ts`: `GET` (current set) with
      `requireGroupRead`; `PUT` (replace whole set) with `requireGroupWrite`

## 4. Catalog admin screen

- [x] 4.1 `app/(app)/admin/competencies/page.tsx` (admin-guarded) +
      `competencies-admin.tsx`: shared DataTable + `EditDialog` (name required
      via `FieldLabel`, optional description) + `ConfirmDialog`; icon row
      actions; a blocked delete shows its reason in the dialog
- [x] 4.2 Add a "Capacitats" admin item to `components/shell/nav-items.ts`
      (`ADMIN_NAV_ITEMS`) linking to `/admin/competencies`

## 5. Per-group weights section

- [x] 5.1 On `app/(app)/groups/[id]`, load the group's competency set and the
      catalog; compute group-write to gate affordances
- [x] 5.2 Build a competencies/weights section: list assigned competencies with
      editable integer weights, an "add competency" picker (catalog minus
      already-assigned), remove buttons, and a live sum indicator
      ("Suma: N% / 100%")
- [x] 5.3 Save the whole set in one request (`PUT`); disable save and show the
      error until a non-empty set sums to 100 (empty is allowed); render the
      section read-only for observers; errors in plain Catalan

## 6. Verification

- [x] 6.1 Run `npm run lint`, `npx tsc --noEmit`, and `npm run test`; confirm all
      pass (catalog logic, delete block, weight-sum invariant, atomic replace)
- [x] 6.2 Manually verify at phone/tablet/desktop widths: admin catalog CRUD and
      blocked delete; per-group assign/remove/re-weight saved as one set with the
      live sum + 100% gate; observer read-only
