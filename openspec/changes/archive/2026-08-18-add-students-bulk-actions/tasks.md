## 1. DataTable selection support

- [x] 1.1 Add optional `selection?: { selectedKeys: Set<string>;
      onSelectedKeysChange: (keys: Set<string>) => void }` prop to
      `DataTableProps` in `components/data-table.tsx`.
- [x] 1.2 Render a checkbox column (desktop table: header cell + one cell per
      row; mobile cards: one checkbox per card) only when `selection` is
      passed. Header checkbox reflects/toggles selection over the current
      `filtered`/`sorted` result set (not just `pageRows`), with an
      indeterminate state for a partial selection.
- [x] 1.3 Add an "esborra selecció" control (visible when
      `selection.selectedKeys.size > 0`) that calls
      `onSelectedKeysChange(new Set())`.
- [x] 1.4 Verify existing consumers (users, groups, competency catalog admin
      screens) are unaffected: no `selection` prop passed, no checkbox column
      renders, existing behavior/tests unchanged.

## 2. Backend: bulk delete

- [x] 2.1 Add `bulkRemove(groupId, studentIds)` to
      `server/modules/students/students.repository.ts`: within a
      `pool.connect()` transaction (mirroring `moveStudents`), run
      `DELETE FROM students WHERE id = ANY($1::uuid[]) AND group_id = $2`,
      compare `rowCount` to `studentIds.length`; if they differ, `ROLLBACK`
      and return a typed failure (`{ ok: false, reason:
      "students-not-in-group" }`); otherwise `COMMIT` and return `{ ok: true
      }`.
- [x] 2.2 Add `bulkDeleteStudents(groupId, input)` to
      `server/modules/students/students.service.ts`: validates `input` with a
      new `bulkDeleteStudentsSchema` (`{ studentIds: z.array(z.string().uuid()).min(1, "...") }`),
      calls `bulkRemove`, translates a `students-not-in-group` failure into a
      `ValidationError` with a plain-Catalan message.
- [x] 2.3 Create `app/api/groups/[id]/students/bulk-delete/route.ts` with a
      `POST` handler: resolve the session, `requireGroupWrite(session?.user,
      id)`, parse the body with `bulkDeleteStudentsSchema` (`safeParse`,
      matching the existing route convention), call
      `bulkDeleteStudents(id, parsed.data)`, return `204` on success,
      `errorToResponse` on failure.

## 3. Backend tests

- [x] 3.1 Unit-test `bulkDeleteStudentsSchema`: rejects an empty
      `studentIds`, accepts a valid payload.
- [x] 3.2 Unit-test `bulkRemove` against the test DB
      (`students.repository.test.ts`): deletes every listed student and their
      owned data (grades, snapshot_grades, photo) when all belong to the
      group; rolls back entirely (deletes nobody) when one id belongs to a
      different group.
- [x] 3.3 Unit-test `bulkDeleteStudents` (`students.service.test.ts`, mocking
      the repository): delegates to the repository on a valid payload;
      rejects an empty `studentIds` without calling the repository; surfaces
      a `ValidationError` when the repository reports
      `students-not-in-group`.

## 4. UI: Alumnes tab

- [x] 4.1 In `students-manager.tsx`, add `selectedIds: Set<string>` state and
      pass `selection={{ selectedKeys: selectedIds, onSelectedKeysChange:
      setSelectedIds }}` to the `DataTable`, with a checkbox column enabled
      whenever `canWrite` (observers keep a read-only, selection-less list).
- [x] 4.2 Render the "Amb l'alumnat seleccionat…" bulk-actions bar when
      `selectedIds.size > 0`, showing the selected count, an "Esborrar"
      button (whenever `canWrite`), and a "Moure a un altre grup" control
      (destination dropdown + button) shown only when `isAdmin`.
- [x] 4.3 Wire "Moure a un altre grup" to a `ConfirmDialog` with the same
      consequence copy as the existing promoted-students move; on confirm,
      POST `{ studentIds: [...selectedIds], destinationGroupId }` to the
      existing `/api/groups/[id]/students/move`, clear `selectedIds`, and
      `router.refresh()` on success; show a plain-Catalan error on failure.
- [x] 4.4 Wire "Esborrar" to a separate `ConfirmDialog` (hard-delete copy,
      distinct from the single-row delete dialog) whose description states
      the exact selected count (e.g. "S'esborraran 7 alumnes…", using
      `selectedIds.size` at the moment the dialog opens) — this is the
      safety net against deleting more than what's currently visible under
      the active search filter, since selection persists across filter
      changes. On confirm, POST `{ studentIds: [...selectedIds] }` to
      `/api/groups/[id]/students/bulk-delete`, clear `selectedIds`, and
      `router.refresh()` on success; show a plain-Catalan error on failure.

## 5. Verification

- [x] 5.1 Run `npm run test` and confirm all new and existing tests pass.
      (251 tests, all green.)
- [x] 5.2 Run `tsc --noEmit` and `npm run lint`, confirm both are clean.
      (Both clean.)
- [x] 5.3 Manually run the app: select a mix of students on the Alumnes tab,
      confirm the header checkbox/indeterminate state, confirm selection
      survives a search/sort/page change, bulk-move a subset as admin,
      bulk-delete a subset as a tutor, and confirm a tutor never sees "Moure a
      un altre grup". Confirm the users/groups/competency-catalog screens are
      visually and behaviorally unchanged.
