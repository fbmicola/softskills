import { finalScore, type CompetencyWeight } from "@/server/modules/grades/grades.calc";
import { ConflictError, NotFoundError } from "@/server/shared/errors";
import { competenciesMatch } from "./snapshots.match";
import {
  createForToday,
  currentCompetencyIds,
  deleteSnapshotRow,
  getSnapshot,
  listDates,
  restore as restoreRow,
  snapshotBelongsToGroup,
  snapshotCompetencyIds,
} from "./snapshots.repository";
import type { SnapshotColumn, SnapshotRow, SnapshotSummary, SnapshotView } from "./snapshots.types";

const NOT_FOUND_MESSAGE = "No s'ha trobat la foto d'avaluació.";
const MISMATCH_MESSAGE =
  "No es pot restaurar: les capacitats del grup no coincideixen amb les de la foto.";

export async function createSnapshot(groupId: string): Promise<SnapshotSummary> {
  return createForToday(groupId);
}

export async function listSnapshots(groupId: string): Promise<SnapshotSummary[]> {
  return listDates(groupId);
}

export async function viewSnapshot(groupId: string, snapshotId: string): Promise<SnapshotView> {
  const snapshot = await getSnapshot(groupId, snapshotId);
  if (!snapshot) throw new NotFoundError(NOT_FOUND_MESSAGE);

  const columns: SnapshotColumn[] = snapshot.columns.map((c) => ({
    competencyId: c.competency_id,
    name: c.competency_name,
    weight: c.weight,
  }));
  // Column key for grades / calc: the (unique) frozen competency name.
  const weights: CompetencyWeight[] = columns.map((c) => ({
    groupCompetencyId: c.name,
    weight: c.weight,
  }));

  const rowsByStudent = new Map<string, SnapshotRow>();
  for (const g of snapshot.grades) {
    let row = rowsByStudent.get(g.student_id);
    if (!row) {
      row = {
        studentId: g.student_id,
        firstName: g.first_name,
        lastName: g.last_name,
        grades: {},
        final: null,
      };
      rowsByStudent.set(g.student_id, row);
    }
    row.grades[g.competency_name] = g.grade;
  }

  const rows = [...rowsByStudent.values()].map((row) => ({
    ...row,
    final: finalScore(weights, new Map(Object.entries(row.grades))),
  }));

  const competencyIds = columns.map((c) => c.competencyId);
  const restorable = competenciesMatch(competencyIds, await currentCompetencyIds(groupId));

  return { id: snapshotId, date: snapshot.date, columns, rows, competencyIds, restorable };
}

/**
 * Restores a snapshot into the group's current grades. Rejects if the snapshot
 * is not the group's (NotFound) or if the group's competencies do not match the
 * snapshot's (ConflictError with a readable reason). Never touches weights.
 */
export async function restoreSnapshot(groupId: string, snapshotId: string): Promise<void> {
  const belongs = await snapshotBelongsToGroup(groupId, snapshotId);
  if (!belongs) throw new NotFoundError(NOT_FOUND_MESSAGE);

  const [snapshotIds, currentIds] = await Promise.all([
    snapshotCompetencyIds(snapshotId),
    currentCompetencyIds(groupId),
  ]);
  if (!competenciesMatch(snapshotIds, currentIds)) {
    throw new ConflictError(MISMATCH_MESSAGE);
  }

  await restoreRow(groupId, snapshotId);
}

/** Deletes a snapshot. Rejects if the snapshot is not the group's (NotFound). */
export async function deleteSnapshot(groupId: string, snapshotId: string): Promise<void> {
  const deleted = await deleteSnapshotRow(groupId, snapshotId);
  if (!deleted) throw new NotFoundError(NOT_FOUND_MESSAGE);
}
