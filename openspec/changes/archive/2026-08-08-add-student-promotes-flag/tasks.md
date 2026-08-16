## 1. Database

- [x] 1.1 Add `server/db/migrations/0008_add_student_promotes.sql`: add
      `promotes boolean NOT NULL DEFAULT false` to `students`
- [x] 1.2 Run `npm run db:migrate` on a scratch DB; confirm the column exists
      with the default

## 2. Students module

- [x] 2.1 `students.types.ts`: add `promotes: boolean` to `Student`
- [x] 2.2 `students.schema.ts`: add `promotes` to the shared fields as an
      optional boolean defaulting to `false`
- [x] 2.3 `students.repository.ts`: include `promotes` in the column projection,
      insert, and update; add `setPromotes(groupId, studentId, promotes)`
      (group-scoped, returns whether a row matched)
- [x] 2.4 `students.service.ts`: carry `promotes` through create/edit; add
      `setStudentPromotes(groupId, studentId, promotes)` throwing NotFound when
      no row matches
- [x] 2.5 Update `students.service.test.ts` / `students.repository.test.ts`:
      cover the `promotes` default (false on create) and the toggle
      (set true/false; NotFound when the student is not in the group)

## 3. API

- [x] 3.1 Add `app/api/groups/[id]/students/[studentId]/promotes/route.ts`:
      `PATCH` with body `{ promotes: boolean }`, guarded by `requireGroupWrite`,
      group+student scoped; plain-text errors

## 4. UI

- [x] 4.1 `students-manager.tsx`: add a "Promociona" column with a per-row
      checkbox bound to `promotes`; for a writer, toggling it PATCHes the
      promotes endpoint immediately (optimistic update; on failure revert and
      show a plain-Catalan error); for observers the checkbox is disabled
      (read-only)

## 5. Verification

- [x] 5.1 Run `npm run lint`, `npx tsc --noEmit`, and `npm run test`; confirm all
      pass
- [x] 5.2 Manually verify at phone/tablet/desktop widths: new students default to
      not promoting; a tutor toggles promotes per row with an immediate save;
      observers see the state read-only
