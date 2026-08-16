// Pure, DB-free xlsx formatting logic (mirrors how grades.calc.ts is kept
// DB-free and thoroughly unit tested). Takes already-computed matrix/group
// data and produces the workbook buffer and filename — no fetching here.

import ExcelJS from "exceljs";
import type { EvaluationMatrix } from "@/server/modules/grades/grades.types";

const GRADE_NUMBER_FORMAT = "0.0";

/**
 * Builds the "Avaluació" worksheet as an xlsx buffer: one row per student
 * with columns Nom, one per assigned competency (header `"<name> (<weight>%)"`),
 * and Nota. Missing grades and incomplete finals render as blank cells, never
 * `0` or a dash.
 */
export async function buildEvaluationWorkbookBuffer(matrix: EvaluationMatrix): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Avaluació");

  const header = ["Nom", ...matrix.columns.map((c) => `${c.name} (${c.weight}%)`), "Nota"];
  sheet.addRow(header);

  for (const row of matrix.rows) {
    const cells: Array<string | number | null> = [`${row.firstName} ${row.lastName}`];
    for (const column of matrix.columns) {
      const grade = row.grades[column.groupCompetencyId];
      cells.push(grade ?? null);
    }
    cells.push(row.final ? row.final.rounded : null);

    const sheetRow = sheet.addRow(cells);
    for (let i = 0; i < matrix.columns.length; i++) {
      sheetRow.getCell(2 + i).numFmt = GRADE_NUMBER_FORMAT;
    }
  }

  sheet.getColumn(1).width = 28;
  for (let i = 0; i < matrix.columns.length; i++) {
    sheet.getColumn(2 + i).width = 18;
  }
  sheet.getColumn(matrix.columns.length + 2).width = 10;

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

/** Strips any character outside `[A-Za-z0-9-]` (runs collapse to one `-`), trims edges. */
function sanitizeForFilename(value: string): string {
  return value.replace(/[^A-Za-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
}

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * `avaluacio-[codi-grup]-[data].xlsx`. The group code is sanitized to
 * filename-safe characters; if that leaves it empty, falls back to the
 * group's id so the filename is never malformed.
 */
export function buildExportFilename(group: { id: string; code: string }, date = new Date()): string {
  const slug = sanitizeForFilename(group.code) || group.id;
  return `avaluacio-${slug}-${formatDate(date)}.xlsx`;
}
