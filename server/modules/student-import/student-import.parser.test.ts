import { describe, expect, it } from "vitest";
import { ValidationError } from "@/server/shared/errors";
import { parseIedukaRoster } from "./student-import.parser";

function table(headerCells: string[], rows: string[][]): string {
  const header = `<tr>${headerCells.map((c) => `<th>${c}</th>`).join("")}</tr>`;
  const body = rows
    .map((row) => `<tr>${row.map((c) => `<td>${c}</td>`).join("")}</tr>`)
    .join("");
  return `<table>${header}${body}</table>`;
}

describe("parseIedukaRoster", () => {
  it("parses a standard row", () => {
    const html = table(
      ["Nom complet", "Correu electrònic"],
      [["Abreu Sosa , Aarón", "aaron@example.com"]],
    );

    expect(parseIedukaRoster(html)).toEqual([
      { firstName: "Aarón", lastName: "Abreu Sosa", email: "aaron@example.com" },
    ]);
  });

  it("finds the header regardless of column order or extra columns", () => {
    const html = table(
      ["Grup", "Correu electrònic", "Data naixement", "Nom complet"],
      [["1r ESO A", "aaron@example.com", "2010-01-01", "Abreu Sosa , Aarón"]],
    );

    expect(parseIedukaRoster(html)).toEqual([
      { firstName: "Aarón", lastName: "Abreu Sosa", email: "aaron@example.com" },
    ]);
  });

  it("rejects a file missing the expected header", () => {
    const html = table(["Nom", "Email"], [["Aarón", "aaron@example.com"]]);

    expect(() => parseIedukaRoster(html)).toThrow(ValidationError);
  });

  it("allows an empty email cell", () => {
    const html = table(["Nom complet", "Correu electrònic"], [["Abreu Sosa , Aarón", ""]]);

    expect(parseIedukaRoster(html)).toEqual([
      { firstName: "Aarón", lastName: "Abreu Sosa", email: "" },
    ]);
  });

  it("returns empty first/last name for an unparseable full-name cell", () => {
    const html = table(["Nom complet", "Correu electrònic"], [["No comma here", "a@example.com"]]);

    expect(parseIedukaRoster(html)).toEqual([
      { firstName: "", lastName: "", email: "a@example.com" },
    ]);
  });
});
