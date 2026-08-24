/** Raw values read from a CSV row's first four columns. */
export interface ParsedRow {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export type ImportMode = "local" | "google";

export type SkipReason =
  | "missing-name"
  | "invalid-email"
  | "missing-password"
  | "password-too-short"
  | "duplicate-in-file"
  | "duplicate-in-db";

export interface ImportSummary {
  created: number;
  skipped: { reason: SkipReason; count: number }[];
  encodingWarning: boolean;
}
