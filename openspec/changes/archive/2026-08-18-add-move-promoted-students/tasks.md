## 1. Schema

- [x] 1.1 Add `moveStudentsSchema` to `server/modules/students/students.schema.ts`:
      `{ studentIds: z.array(z.string().uuid()).min(1, "..."), destinationGroupId: z.string().uuid() }`
      with a plain-Catalan message on the empty-array case.

## 2. Repository

- [x] 2.1 Add `moveStudents(originGroupId, studentIds, destinationGroupId)` to
      `server/modules/students/students.repository.ts`: opens a
      `pool.connect()` client, `BEGIN`s a transaction, `SELECT id FROM students
      WHERE group_id = $1 AND id = ANY($2) FOR UPDATE` to confirm every
      `studentId` belongs to the origin group (return a typed result the
      service can check the count of), `SELECT id FROM groups WHERE id = $1`
      to confirm the destination exists, then in order: `DELETE FROM
      snapshot_grades WHERE student_id = ANY($ids) AND snapshot_id IN (SELECT
      id FROM group_snapshots WHERE group_id = $origin)`, `DELETE FROM grades
      WHERE student_id = ANY($ids)`, `UPDATE students SET group_id =
      $destination, promotes = false WHERE id = ANY($ids)`. `COMMIT` on
      success, `ROLLBACK` in a `catch`, always `release()` the client.

## 3. Service

- [x] 3.1 Add `moveStudentsToGroup(originGroupId, input)` to
      `server/modules/students/students.service.ts`: parses `input` with
      `moveStudentsSchema`, rejects with `ValidationError` if
      `destinationGroupId === originGroupId`, calls the repository function,
      and translates its origin-membership / destination-not-found failures
      into `ValidationError` / `NotFoundError` with plain-Catalan messages.

## 4. API route

- [x] 4.1 Create `app/api/groups/[id]/students/move/route.ts` with a `POST`
      handler: resolve the session, `requireAdmin(session?.user)`, parse the
      JSON body, call `moveStudentsToGroup(id, body)`, return `204` (or a
      small success payload) on success, `errorToResponse` on failure.

## 5. Unit tests

- [x] 5.1 Unit-test the schema: rejects empty `studentIds`, accepts a valid
      payload.
- [x] 5.2 Unit-test the repository (`students.repository.test.ts`, against the
      test DB): moving students updates `group_id` and `promotes`, deletes
      their `grades`, deletes only their origin-group `snapshot_grades` (a
      snapshot row tied to a different group survives), and rolls back
      entirely when a `studentId` doesn't belong to the origin group or the
      destination doesn't exist.
- [x] 5.3 Unit-test the service (`students.service.test.ts`, mocking the
      repository): rejects `destinationGroupId === originGroupId` before
      calling the repository; delegates to the repository otherwise and
      surfaces its errors.

## 6. UI: Alumnes tab

- [x] 6.1 Thread `isAdmin: boolean` and the destination groups list (`{ id,
      name, code }[]`, every group except the current one) from
      `app/(app)/groups/[id]/page.tsx` through `group-dashboard.tsx` into
      `students-manager.tsx` (new props alongside the existing `canWrite`).
- [x] 6.2 In `students-manager.tsx`, add the "Moure l'alumnat que promociona
      a…" control (dropdown of destination groups), visible only when
      `isAdmin`; disable it with an inline "cap alumne marcat" message when no
      current student has `promotes = true` (computed client-side).
- [x] 6.3 Wire the control to the existing `ConfirmDialog` primitive: the
      confirmation description names the three consequences (grades reset,
      snapshot history lost, merge with destination group's students). On
      confirm, POST the ids of the currently promoted students plus the
      chosen `destinationGroupId` to `/api/groups/[id]/students/move`, show a
      plain-Catalan error on failure, and `router.refresh()` on success.

## 7. Verification

- [x] 7.1 Run `npm run test` and confirm all new and existing tests pass.
      (243 tests, all green.)
- [x] 7.2 Run `tsc --noEmit` and `npm run lint`, confirm both are clean.
      (Both clean.)
- [x] 7.3 Manually run the app: mark a few students as promoting, move them to
      another group as admin, and confirm their grades/snapshot history in the
      origin group are gone, `promotes` is reset, and they now appear in the
      destination group's student list merged with its existing students.
      Confirm the control is absent for a tutor session.
