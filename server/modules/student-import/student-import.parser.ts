import { parse } from "node-html-parser";
import { ValidationError } from "@/server/shared/errors";
import type { ParsedRow } from "./student-import.types";

const FULL_NAME_HEADER = "Nom complet";
const EMAIL_HEADER = "Correu electrònic";

const BAD_HEADER_MESSAGE =
  "El fitxer no té el format esperat (falten les columnes «Nom complet» i/o «Correu electrònic»).";

/**
 * Parses the iEduca roster export — an HTML table despite its `.xls`
 * extension — into rows of raw first/last name and email. The header row is
 * located by column name, not position; every other column is ignored.
 *
 * A row whose "Nom complet" does not split into a usable first and last name
 * is still returned (with empty firstName/lastName) so the caller can count
 * it as ignored rather than aborting the whole import.
 */
export function parseIedukaRoster(html: string): ParsedRow[] {
  const root = parse(html);
  const rows = root.querySelectorAll("tr");

  let fullNameIndex = -1;
  let emailIndex = -1;
  let headerRowIndex = -1;

  for (let i = 0; i < rows.length; i++) {
    const cells = rows[i].querySelectorAll("th,td").map((cell) => cell.text.trim());
    const foundFullName = cells.indexOf(FULL_NAME_HEADER);
    const foundEmail = cells.indexOf(EMAIL_HEADER);

    if (foundFullName !== -1 && foundEmail !== -1) {
      fullNameIndex = foundFullName;
      emailIndex = foundEmail;
      headerRowIndex = i;
      break;
    }
  }

  if (headerRowIndex === -1) {
    throw new ValidationError(BAD_HEADER_MESSAGE);
  }

  const parsedRows: ParsedRow[] = [];
  for (let i = headerRowIndex + 1; i < rows.length; i++) {
    const cells = rows[i].querySelectorAll("th,td").map((cell) => cell.text.trim());
    const fullName = cells[fullNameIndex] ?? "";
    const email = (cells[emailIndex] ?? "").trim();

    parsedRows.push({ ...splitFullName(fullName), email });
  }

  return parsedRows;
}

/**
 * Splits "Cognoms , Nom" (a space before the comma) on the first comma,
 * trimming both sides. Returns empty strings when the cell doesn't contain a
 * comma, so the caller can treat the row as ignored.
 */
function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const commaIndex = fullName.indexOf(",");
  if (commaIndex === -1) return { firstName: "", lastName: "" };

  const lastName = fullName.slice(0, commaIndex).trim();
  const firstName = fullName.slice(commaIndex + 1).trim();
  return { firstName, lastName };
}
