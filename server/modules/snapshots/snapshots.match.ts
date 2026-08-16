// Pure competency-set matching for snapshot restore. Matching is by catalog
// competency identity (competency_id), robust to renames. A null id (its catalog
// competency was deleted) can never match, so such a snapshot is unrestorable.

/**
 * True when the snapshot's competency set equals the group's current set, by
 * identity. Any null in the snapshot ids (a deleted competency) makes it false.
 */
export function competenciesMatch(
  snapshotIds: (string | null)[],
  currentIds: string[],
): boolean {
  if (snapshotIds.some((id) => id === null)) return false;

  const snapshot = new Set(snapshotIds as string[]);
  const current = new Set(currentIds);
  if (snapshot.size !== current.size) return false;

  for (const id of snapshot) {
    if (!current.has(id)) return false;
  }
  return true;
}
