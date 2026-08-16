export interface Competency {
  id: string;
  name: string;
  description: string | null;
}

/** A catalog competency assigned to a group with its per-group weight. */
export interface GroupCompetency {
  competencyId: string;
  name: string;
  weight: number;
}
