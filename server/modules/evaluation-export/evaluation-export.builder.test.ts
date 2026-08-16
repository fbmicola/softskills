import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import type { EvaluationMatrix } from "@/server/modules/grades/grades.types";
import { buildEvaluationWorkbookBuffer, buildExportFilename } from "./evaluation-export.builder";

async function readSheet(buffer: Buffer) {
  const workbook = new ExcelJS.Workbook();
  // exceljs's own .d.ts shadows `Buffer` with a bare `extends ArrayBuffer`
  // interface that Node's real Buffer doesn't structurally satisfy; cast
  // through the type-only mismatch (the runtime call is unaffected).
  await workbook.xlsx.load(buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]);
  const sheet = workbook.worksheets[0];
  const rows: unknown[][] = [];
  sheet.eachRow((row) => {
    rows.push(row.values as unknown[]);
  });
  return rows;
}

const matrix: EvaluationMatrix = {
  columns: [
    { groupCompetencyId: "a", name: "Comunicació", weight: 60 },
    { groupCompetencyId: "b", name: "Autonomia", weight: 40 },
  ],
  rows: [
    {
      studentId: "s1",
      firstName: "Aina",
      lastName: "Roca",
      grades: { a: 8, b: 6.5 },
      final: { raw: 7.4, rounded: 7 },
    },
    {
      studentId: "s2",
      firstName: "Bru",
      lastName: "Sala",
      grades: { a: 7 }, // incomplete: no "b" grade
      final: null,
    },
  ],
  completeCount: 1,
  totalCount: 2,
};

describe("buildEvaluationWorkbookBuffer", () => {
  it("writes a header row with name+weight and one row per student", async () => {
    const buffer = await buildEvaluationWorkbookBuffer(matrix);
    const rows = await readSheet(buffer);

    // ExcelJS row.values is 1-indexed with a leading empty slot.
    expect(rows[0].slice(1)).toEqual(["Nom", "Comunicació (60%)", "Autonomia (40%)", "Nota"]);
    expect(rows[1].slice(1)).toEqual(["Aina Roca", 8, 6.5, 7]);
  });

  it("leaves ungraded cells and incomplete Nota blank, not 0 or a dash", async () => {
    const buffer = await buildEvaluationWorkbookBuffer(matrix);
    const rows = await readSheet(buffer);

    const s2 = rows[2].slice(1);
    expect(s2[0]).toBe("Bru Sala");
    expect(s2[1]).toBe(7); // graded
    expect(s2[2]).toBeUndefined(); // ungraded competency cell → blank
    expect(s2[3]).toBeUndefined(); // incomplete → blank Nota
  });

  it("produces a header-only sheet for a group with no students", async () => {
    const empty: EvaluationMatrix = { ...matrix, rows: [], completeCount: 0, totalCount: 0 };
    const buffer = await buildEvaluationWorkbookBuffer(empty);
    const rows = await readSheet(buffer);

    expect(rows).toHaveLength(1);
    expect(rows[0].slice(1)).toEqual(["Nom", "Comunicació (60%)", "Autonomia (40%)", "Nota"]);
  });

  it("produces a Nom/Nota-only sheet for a group with no competencies", async () => {
    const noCompetencies: EvaluationMatrix = {
      columns: [],
      rows: [{ studentId: "s1", firstName: "Aina", lastName: "Roca", grades: {}, final: null }],
      completeCount: 0,
      totalCount: 1,
    };
    const buffer = await buildEvaluationWorkbookBuffer(noCompetencies);
    const rows = await readSheet(buffer);

    expect(rows[0].slice(1)).toEqual(["Nom", "Nota"]);
    expect(rows[1].slice(1)[0]).toBe("Aina Roca");
    expect(rows[1].slice(1)[1]).toBeUndefined();
  });
});

describe("buildExportFilename", () => {
  const date = new Date(2026, 7, 9); // 2026-08-09 (month is 0-indexed)

  it("keeps an already filename-safe code as-is", () => {
    expect(buildExportFilename({ id: "group-id", code: "2A" }, date)).toBe(
      "avaluacio-2A-2026-08-09.xlsx",
    );
  });

  it("sanitizes an unsafe code", () => {
    expect(buildExportFilename({ id: "group-id", code: "2n / Ítaca" }, date)).toBe(
      "avaluacio-2n-taca-2026-08-09.xlsx",
    );
  });

  it("falls back to the group id when the sanitized code is empty", () => {
    expect(buildExportFilename({ id: "group-id", code: "···" }, date)).toBe(
      "avaluacio-group-id-2026-08-09.xlsx",
    );
  });
});
