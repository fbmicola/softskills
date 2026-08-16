import type { FinalScore } from "@/server/modules/grades/grades.calc";

export interface SnapshotSummary {
  id: string;
  date: string; // YYYY-MM-DD
}

/** A frozen column: the competency's identity (may be null if deleted), name, weight. */
export interface SnapshotColumn {
  competencyId: string | null;
  name: string;
  weight: number;
}

export interface SnapshotRow {
  studentId: string;
  firstName: string;
  lastName: string;
  /** Frozen grades keyed by a stable column key (see repository). */
  grades: Record<string, number>;
  final: FinalScore | null;
}

export interface SnapshotView {
  id: string;
  date: string;
  columns: SnapshotColumn[];
  rows: SnapshotRow[];
  /** The snapshot's competency ids (null when a competency was deleted). */
  competencyIds: (string | null)[];
  /** Whether the group's current competencies match this snapshot's. */
  restorable: boolean;
}
