// Pure, DB-free CSV parsing (mirrors how student-import.parser.ts keeps
// parsing DB-free). Hand-rolled rather than a library: the file is small,
// the fields are simple, and this project favors zero new dependencies for
// bounded, testable parsing logic.

import type { ParsedRow } from "./user-import.types";

// Common double-encoding mojibake: UTF-8 bytes mis-decoded as Latin-1, then
// re-encoded as UTF-8. Fixed table of literal replacements, lower + upper
// case counterparts, plus common smart-quote artifacts.
const MOJIBAKE_REPLACEMENTS: [string, string][] = [
  ["Ã©", "é"],
  ["Ã¨", "è"],
  ["Ã³", "ó"],
  ["Ã²", "ò"],
  ["Ã±", "ñ"],
  ["Ã§", "ç"],
  ["Ã¼", "ü"],
  ["Ã¡", "á"],
  ["Ã­", "í"],
  ["Ãº", "ú"],
  ["Ã‰", "É"],
  ["Ã“", "Ó"],
  ["Ã‘", "Ñ"],
  ["Ã‡", "Ç"],
  ["â€™", "’"],
  ["â€œ", "“"],
  ["â€", "”"],
  ["â€“", "–"],
];

/** Best-effort repair of common double-encoding mojibake. */
export function repairMojibake(text: string): string {
  let repaired = text;
  for (const [broken, fixed] of MOJIBAKE_REPLACEMENTS) {
    repaired = repaired.split(broken).join(fixed);
  }
  return repaired;
}

/** Whether text still looks like unrepaired double-encoding mojibake. */
export function hasSuspiciousEncoding(text: string): boolean {
  return text.includes("Ã") || text.includes("â€");
}

/**
 * Counts unquoted occurrences of `char` in `line` (a quoted char doesn't
 * count as a delimiter).
 */
function countUnquoted(line: string, char: string): number {
  let count = 0;
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      inQuotes = !inQuotes;
    } else if (c === char && !inQuotes) {
      count++;
    }
  }
  return count;
}

/** Detects comma vs semicolon from the first non-empty line; comma wins ties. */
export function detectDelimiter(text: string): "," | ";" {
  const firstLine = text.split("\n").find((line) => line.trim() !== "") ?? "";
  const commas = countUnquoted(firstLine, ",");
  const semicolons = countUnquoted(firstLine, ";");
  return semicolons > commas ? ";" : ",";
}

/**
 * RFC4180-ish CSV parsing: fields may be quoted with `"`; `""` inside a
 * quoted field is a literal `"`; a quoted field may contain the delimiter or
 * a newline. Strips a leading BOM and normalizes line endings.
 */
export function parseCsv(text: string, delimiter: string): string[][] {
  const normalized = text.replace(/^﻿/, "").replace(/\r\n?/g, "\n");

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < normalized.length; i++) {
    const c = normalized[i];

    if (inQuotes) {
      if (c === '"') {
        if (normalized[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
      continue;
    }

    if (c === '"') {
      inQuotes = true;
    } else if (c === delimiter) {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }

  // Flush the last field/row (a file may or may not end with a newline).
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => !(r.length === 1 && r[0] === ""));
}

/**
 * Parses the uploaded CSV into rows: repairs mojibake, detects the
 * delimiter, parses, detects and skips a header row when present (heuristic:
 * row 0's 3rd column — the Email Address position — has no `@`), and maps
 * each remaining row's first four columns to a ParsedRow, ignoring any
 * further columns.
 */
export function parseUserImportRows(text: string): {
  rows: ParsedRow[];
  encodingWarning: boolean;
} {
  const repaired = repairMojibake(text);
  const delimiter = detectDelimiter(repaired);
  const allRows = parseCsv(repaired, delimiter);

  const hasHeader = allRows.length > 0 && !(allRows[0][2] ?? "").includes("@");
  const dataRows = hasHeader ? allRows.slice(1) : allRows;

  const rows: ParsedRow[] = dataRows.map((cells) => ({
    firstName: (cells[0] ?? "").trim(),
    lastName: (cells[1] ?? "").trim(),
    email: (cells[2] ?? "").trim(),
    password: (cells[3] ?? "").trim(),
  }));

  const encodingWarning = rows.some(
    (r) =>
      hasSuspiciousEncoding(r.firstName) ||
      hasSuspiciousEncoding(r.lastName) ||
      hasSuspiciousEncoding(r.email),
  );

  return { rows, encodingWarning };
}
