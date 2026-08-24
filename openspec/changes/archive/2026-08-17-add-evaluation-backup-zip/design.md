## Context

`evaluation-export` already generates a single group's Avaluació matrix as an
in-memory xlsx `Buffer` (`exportEvaluationXlsx(groupId)` → `buildEvaluationWorkbookBuffer`
+ `buildExportFilename`), served by `GET /api/groups/[id]/evaluation/export` behind
`requireGroupRead`. `groups.service.listGroups()` already returns every group's
summary (id, code, ...). This change adds a system-wide backup that fans out over
every group, reuses the existing per-group export untouched, and zips the results.
No new DB access beyond what `listGroups` + `exportEvaluationXlsx` already do.

## Goals / Non-Goals

**Goals:**
- One admin-only endpoint that returns a `.zip` containing one `.xlsx` per group,
  each built by the existing `exportEvaluationXlsx`.
- Deterministic, collision-free entry names inside the zip, consistent with the
  single-group export's filename slug.
- Works with zero groups (empty zip, still 200 OK) and with groups that have no
  grades yet (header-only xlsx, same as today's single export).

**Non-Goals:**
- No new backup formats (SQL dump, JSON, photos) — xlsx-per-group only.
- No scheduling/automation of backups — manual, on-demand download only.
- No pagination/streaming of very large group counts in this iteration; the
  in-memory approach is accepted (see Risks).
- No changes to `evaluation-export`'s public contract.

## Decisions

- **New module `server/modules/evaluation-backup/`** with a single service
  function `buildEvaluationBackupZip(): Promise<{ buffer: Buffer; filename: string }>`.
  It calls `listGroups()`, then for each group calls `exportEvaluationXlsx(group.id)`
  (sequentially — see Risks — or via `Promise.all`, decided below), and adds each
  `{ buffer, filename }` pair to the zip. No repository layer needed here: it has
  no SQL of its own, it only orchestrates two existing services (consistent with
  how `evaluation-export.service.ts` itself has no repository).
- **Zip library: `jszip`** over `archiver`. `archiver` is stream/event-based (pipe
  to a `Writable`, listen for `finish`), which is a poor fit for a codebase where
  every export builder is a plain `async function(...): Promise<Buffer>`
  (`buildEvaluationWorkbookBuffer`, `workbook.xlsx.writeBuffer()`). `jszip`'s
  `zip.file(name, buffer)` + `await zip.generateAsync({ type: "nodebuffer" })` is a
  direct buffer-in/buffer-out call, mirrors the existing `exceljs` usage pattern,
  and is trivial to unit-test without mocking streams.
- **Filenames inside the zip**: reuse `buildExportFilename(group)` from
  `evaluation-export.builder.ts` unchanged (already produces
  `avaluacio-[codi-grup]-[data].xlsx` with the sanitized slug and id-fallback for
  empty codes). Since `buildExportFilename` includes a fallback to `group.id` when
  the slug is empty, and each group has a unique id, entries can only collide if
  two groups share the same non-empty sanitized code *and* the same date — codes
  are expected unique in practice, but as a safety net the backup service
  de-duplicates by appending `-2`, `-3`, ... on collision rather than silently
  overwriting an entry.
- **Zip filename**: `backup-avaluacions-[data].zip`, date formatted with the same
  `formatDate` helper style already in `evaluation-export.builder.ts` (extracted or
  duplicated as a one-line pure function — duplicating a 4-line date formatter is
  preferable to exporting internals across module boundaries).
- **Sequencing**: groups are exported **sequentially** (`for...of` + `await`), not
  `Promise.all`. Each `exportEvaluationXlsx` call does its own DB round-trip
  (`getGroupById` + `getMatrix`); sequential keeps peak DB connection usage bounded
  regardless of group count, at the cost of total latency — acceptable for a manual,
  infrequent admin action (see Risks).
- **Route**: `GET /api/admin/evaluation-backup`, guarded by `requireAdmin(session?.user)`
  (same guard/pattern as `app/api/groups/route.ts`), returning the zip buffer with
  `Content-Type: application/zip`, `Content-Disposition: attachment; filename="..."`,
  `Cache-Control: private, no-store` — mirroring the existing export route's headers.
- **UI**: a "Descarrega còpia de seguretat" button on the admin groups screen
  (`app/(app)/admin/groups/groups-admin.tsx`), placed near existing header actions.
  Plain link/anchor-style download (`<a href="/api/admin/evaluation-backup">` or a
  fetch-then-blob-download handler) — no dialog, no confirmation needed since it's
  read-only. Follows existing icon-button/action conventions from the design system
  for its trigger, with a text label since this is a standalone action, not a table
  row icon.

## Risks / Trade-offs

- **[Risk]** Sequential per-group export scales linearly with group count; a
  school with many groups could make the request slow. → **Mitigation**: acceptable
  for a manual, infrequent, admin-only action; if it becomes a problem, the fix is
  parallelizing with a concurrency cap, not changing the response shape — deferred.
- **[Risk]** Building the entire zip in memory before responding means one slow or
  failing group export can fail the whole backup. → **Mitigation**: `getMatrix`/
  `exportEvaluationXlsx` failures are not expected in normal operation (same code
  path as the already-shipped single-group export); if one group throws, the whole
  request fails with a clear Catalan error rather than silently omitting a group —
  correctness over partial success.
- **[Risk]** New runtime dependency (`jszip`). → **Mitigation**: small, no native
  bindings, MIT-licensed, matches the existing buffer-based export style.
- **[Trade-off]** No streaming response: the zip is fully buffered before
  `NextResponse` is returned, same approach as the existing xlsx export. Consistent
  with the rest of the codebase; revisit only if payload sizes become a real issue.

## Migration Plan

Additive only: new module, new route, new UI button, new dependency. No schema
changes, no migration, nothing to roll back beyond reverting the change.

## Open Questions

None outstanding — filename collision handling, sequencing, and the zip library
choice are settled above.
