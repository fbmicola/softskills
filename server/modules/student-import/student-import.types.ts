export interface ParsedRow {
  firstName: string;
  lastName: string;
  email: string;
}

export interface ImportSummary {
  added: number;
  skipped: number;
  ignored: number;
}
