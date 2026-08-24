export interface Group {
  id: string;
  name: string;
  code: string;
  classroom: string | null;
  tutorId: string;
  studyId: string | null;
  studyName: string | null;
  level: number | null;
}

export interface GroupSummary {
  id: string;
  name: string;
  code: string;
  classroom: string | null;
  tutorId: string;
  tutorName: string;
  observerCount: number;
  studyId: string | null;
  studyName: string | null;
  level: number | null;
}

export interface ObserverSummary {
  id: string;
  name: string;
  email: string;
}

/**
 * A user eligible to be added as an observer of a group (neither its tutor
 * nor already one of its observers). Deliberately minimal — never the full
 * `User` record — so a tutor picking a candidate never receives another
 * user's email or admin flag.
 */
export interface ObserverCandidate {
  id: string;
  name: string;
}
