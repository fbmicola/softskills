import { z } from "zod";

// Validation messages below are user-facing (surfaced in the matrix), hence
// written in Catalan rather than English.

// A grade on the 0–10 scale with at most one decimal, or null to clear the cell.
const gradeField = z
  .number({ invalid_type_error: "La nota ha de ser un nombre." })
  .min(0, "La nota mínima és 0.")
  .max(10, "La nota màxima és 10.")
  .refine((n) => Math.abs(n * 10 - Math.round(n * 10)) < 1e-9, {
    message: "La nota admet només un decimal.",
  })
  .nullable();

export const gradeCellSchema = z.object({
  studentId: z.string().uuid("Cal indicar un alumne vàlid."),
  groupCompetencyId: z.string().uuid("Cal indicar una capacitat vàlida."),
  grade: gradeField,
});

export type GradeCellInput = z.infer<typeof gradeCellSchema>;
