## 1. Migration

- [x] 1.1 Create `server/db/migrations/0012_add_studies.sql`: `CREATE TABLE
      studies (id uuid PK default gen_random_uuid(), name TEXT NOT NULL
      UNIQUE, num_courses INT NOT NULL CHECK (num_courses >= 1))`.
- [x] 1.2 In the same migration, `ALTER TABLE groups ADD COLUMN study_id uuid
      REFERENCES studies(id) ON DELETE RESTRICT` (nullable) and `ADD COLUMN
      level INT` (nullable, no `CHECK` — range depends on `studies.num_courses`
      and is enforced in the service).
- [x] 1.3 Run the migration locally and confirm `npm run db:migrate` succeeds
      against a disposable/test database.

## 2. Studies module (server)

- [x] 2.1 Create `server/modules/studies/studies.types.ts`: `Study { id,
      name, numCourses }`.
- [x] 2.2 Create `server/modules/studies/studies.schema.ts` with zod:
      `name` required trimmed non-empty, unique (checked in service);
      `numCourses` required integer ≥ 1. Catalan messages, mirroring
      `server/modules/competencies/competencies.schema.ts`.
- [x] 2.3 Create `server/modules/studies/studies.repository.ts`: `listStudies`,
      `findStudyById`, `findStudyByName`, `createStudy`, `updateStudy`,
      `deleteStudy` (catch the FK violation from `groups.study_id` and
      re-throw as the repository's typed error, same pattern as
      `competencies.repository.ts`'s delete-restrict handling).
- [x] 2.4 Create `server/modules/studies/studies.service.ts`: `listStudies`,
      `createStudy`/`updateStudy` (validate via schema, enforce unique name
      via `ConflictError`), `deleteStudy` (translate the restrict violation
      into a Catalan `ConflictError`, e.g. "No es pot eliminar l'estudi
      perquè està assignat a un grup.").
- [x] 2.5 Unit tests: `studies.repository.test.ts` and
      `studies.service.test.ts` covering create, duplicate name rejection,
      update, delete of an unused study, and delete-restrict of an in-use
      study.

## 3. Studies API routes (admin-only)

- [x] 3.1 Create `app/api/studies/route.ts`: `GET` and `POST` (create), both
      `requireAdmin` — matching the competencies precedent, since studies
      are only consulted from the admin-only groups/studies screens.
- [x] 3.2 Create `app/api/studies/[id]/route.ts`: `PATCH` (update,
      `requireAdmin`) and `DELETE` (`requireAdmin`), mapping thrown errors
      via the existing `errorToResponse`.

## 4. Studies admin UI

- [x] 4.1 Create `app/(app)/admin/studies/page.tsx` +
      `app/(app)/admin/studies/studies-admin.tsx`, mirroring
      `app/(app)/admin/competencies/` — `DataTable` with `name` and
      `num_courses` columns, search, sort, pagination, create/edit modal,
      delete via `ConfirmDialog` (surfacing the Catalan conflict message on
      a blocked delete).
- [x] 4.2 Add an "Estudis" entry to the sidebar (admin-only), using the same
      icon-set convention as the other admin entries.

## 5. Groups: study + level on create/edit

- [x] 5.1 Extend `server/modules/groups/groups.types.ts`: add `studyId:
      string | null` and `level: number | null` to `Group`, `studyName:
      string | null` and `level: number | null` to `GroupSummary`.
- [x] 5.2 Extend `server/modules/groups/groups.schema.ts`: add required
      `studyId` (uuid) and `level` (integer ≥ 1) fields to
      `createGroupSchema`/`updateGroupSchema`, Catalan messages matching the
      existing field style.
- [x] 5.3 Extend `server/modules/groups/groups.repository.ts`: include
      `study_id`, `level`, and (via join) the study's `name` in the group
      select columns used by `findGroupById`/`findGroupByCode`/
      `findGroupByName`, `listGroups`, and `listGroupsForUser`; pass
      `study_id`/`level` through `createGroup`/`updateGroup` (both now
      re-read the joined row via `findGroupById` after writing, since
      `INSERT/UPDATE ... RETURNING` can't express the join).
- [x] 5.4 Extend `server/modules/groups/groups.service.ts`:
      `createGroup`/`updateGroup` look up the selected study (`ConflictError`
      if missing) and validate `level` is between 1 and that study's
      `num_courses`, in Catalan, before writing.
- [x] 5.5 Unit tests: extend `groups.service.test.ts` /
      `groups.repository.test.ts` for required study/level, level out of
      range rejected, level within range accepted, and (existing groups)
      that a null study/level from before this change still reads back
      cleanly.

## 6. Groups UI: form, list, dashboard header

- [x] 6.1 In the group create/edit form (`groups-admin.tsx`), add a study
      `<select>` and a level `<select>` whose options are `1..num_courses`
      of the currently chosen study, disabled when no study is selected;
      both marked required with the shared red-asterisk convention. Studies
      are fetched server-side in `admin/groups/page.tsx` and passed as a
      prop, matching the existing `users` prop pattern (not a client
      fetch — the admin groups screen already fetches its option lists
      server-side).
- [x] 6.2 Show study name + level as a column (desktop table) / field
      (mobile card) in the groups list, with a neutral "—" for groups with
      no study/level.
- [x] 6.3 Show study name + level in the group dashboard header
      (`app/(app)/groups/[id]`), same neutral empty state when unset.

## 7. Verification

- [x] 7.1 Run `npm run test` and confirm all new and existing tests pass.
- [x] 7.2 Manually verify: create a study, create/edit a group assigning
      that study and a level, confirm level-out-of-range is rejected,
      confirm deleting an in-use study is blocked with a Catalan message,
      and confirm an existing (pre-migration) group still displays with the
      neutral empty study/level indicator.
