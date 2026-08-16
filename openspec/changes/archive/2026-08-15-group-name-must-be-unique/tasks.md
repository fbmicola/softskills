## 1. Database migration

- [x] 1.1 Create `server/db/migrations/0011_add_group_name_unique.sql`: backfill
      any pre-existing duplicate `groups.name` values by suffixing collisions
      with their `id`, then `ALTER TABLE groups ADD CONSTRAINT
      groups_name_unique UNIQUE (name)`.
- [x] 1.2 Run the migration locally against the dev database and confirm it
      applies cleanly.

## 2. Repository

- [x] 2.1 Add `findGroupByName(name): Promise<Group | null>` to
      `server/modules/groups/groups.repository.ts`, mirroring
      `findGroupByCode`.
- [x] 2.2 Add/update repository tests in
      `server/modules/groups/groups.repository.test.ts` covering
      `findGroupByName` (found / not found).

## 3. Service

- [x] 3.1 Add `assertNameAvailable(name, excludeGroupId?)` to
      `server/modules/groups/groups.service.ts`, mirroring
      `assertCodeAvailable`, throwing
      `ConflictError("Ja existeix un grup amb aquest nom.")` on collision.
- [x] 3.2 Call `assertNameAvailable` from `createGroup` and `updateGroup`
      alongside the existing `assertCodeAvailable` call (edit path excludes
      the group's own id so re-saving its own unchanged name is accepted).
- [x] 3.3 Add/update service tests in
      `server/modules/groups/groups.service.test.ts` covering: duplicate name
      rejected on create, duplicate name rejected on edit, editing a group
      with its own unchanged name accepted, distinct name accepted.

## 4. Verification

- [x] 4.1 Run `npm run test` and confirm all groups module tests pass.
- [x] 4.2 Manually verify in the groups admin screen that creating/editing a
      group with a duplicate name shows the same clear, readable rejection
      message pattern as duplicate code.
