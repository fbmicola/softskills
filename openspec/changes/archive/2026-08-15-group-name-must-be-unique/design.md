## Context

Groups already enforce a unique `code` (`groups_code_unique`, added in
migration `0005_add_group_and_user_fields.sql`), validated in
`groups.service.ts` via `assertCodeAvailable` before insert/update, with the
repository backing it and a DB-level constraint as defence in depth. `name`
has no such check today — two groups can share a `name`, which is what this
change fixes. The existing code-uniqueness path is a direct template for the
new name-uniqueness path.

## Goals / Non-Goals

**Goals:**
- Reject create/edit when a group's `name` collides with another group's,
  case-sensitively for now (matching the existing `code` check, which is also
  a plain equality lookup with no case-folding).
- Add a DB-level `UNIQUE` constraint on `groups.name` so uniqueness holds even
  outside the service layer.
- Reuse the exact pattern already used for `code`: a repository lookup
  (`findGroupByName`), a service-level `assertNameAvailable` guard, and the
  same `ConflictError` + Catalan message convention.

**Non-Goals:**
- No change to `code` behavior or to any other group field's validation.
- No case-insensitive or whitespace-normalized uniqueness — `name` is already
  trimmed by the schema (`z.string().trim()`), and comparison is a plain
  equality match on the trimmed value, same as `code`.
- No backfill/rename tooling for any pre-existing duplicate names; see
  Migration Plan for how the migration itself handles that.

## Decisions

- **Repository**: add `findGroupByName(name): Promise<Group | null>`,
  mirroring `findGroupByCode` exactly (same shape, same `GROUP_COLUMNS`
  select).
- **Service**: add `assertNameAvailable(name, excludeGroupId?)`, mirroring
  `assertCodeAvailable`, called from both `createGroup` and `updateGroup`
  alongside the existing `assertCodeAvailable` call. Throws
  `ConflictError("Ja existeix un grup amb aquest nom.")` on collision — same
  message shape as the code error, just naming "nom" instead of "codi".
- **Migration**: new file `0011_add_group_name_unique.sql` that backfills any
  pre-existing duplicate `name` values (extremely unlikely in this
  single-tenant admin tool, but the `code` migration set this precedent) by
  suffixing collisions with their `id`, then adds
  `ALTER TABLE groups ADD CONSTRAINT groups_name_unique UNIQUE (name)`.
- **Error surface**: the DB constraint is a safety net, not the primary UX
  path — the service-level check is expected to catch virtually all cases and
  produce the clean Catalan message. A raw DB unique-violation (a race
  condition) is not specifically re-mapped in this change, consistent with
  how the existing `code` constraint is handled today (no such mapping
  exists for it either).

## Risks / Trade-offs

- [Race condition between the service check and the insert/update] → Accepted:
  this is a low-traffic single-tenant admin tool (one tutor/admin editing
  groups at a time in practice); the DB constraint still prevents a data
  integrity violation even if the raw DB error isn't prettified, matching the
  existing `code` behavior.
- [Pre-existing duplicate group names in the database would block the
  migration] → Mitigation: the migration backfills any duplicates by
  appending a disambiguating suffix before adding the constraint, so it never
  fails to apply regardless of current data.
