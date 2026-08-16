## Why

Group `name` is currently required but not unique — only `code` is enforced as
unique. Two groups can end up with the same `name`, which is confusing in any
list, dropdown, or search that displays groups by name (the `code` is not
always shown) and makes groups hard to tell apart at a glance.

## What Changes

- Enforce that a group's `name` is unique across all groups, alongside the
  existing uniqueness constraint on `code`.
- Reject group creation or edit when the submitted `name` already belongs to
  another group, surfacing the same single, human-readable message pattern
  already used for duplicate `code`.
- Add a database-level uniqueness constraint on `groups.name` via a migration
  (defence in depth, consistent with how `code` is already enforced), plus the
  corresponding service/repository validation.

## Capabilities

### New Capabilities
(none)

### Modified Capabilities
- `groups`: the "Admin can create, edit, and delete groups" requirement gains
  a uniqueness constraint on `name` (in addition to the existing `code`
  uniqueness), with matching rejection behavior on duplicate name.

## Impact

- `server/modules/groups/repository` — add unique constraint handling /
  duplicate-name detection alongside existing duplicate-code handling.
- `server/modules/groups/service` — validate name uniqueness on create/edit.
- `server/db/migrations/` — new migration adding a `UNIQUE` constraint on
  `groups.name`.
- Groups admin screen error messaging — duplicate name now produces the same
  clear, readable rejection message as duplicate code.
