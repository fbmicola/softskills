import { z } from "zod";

// Validation messages below are user-facing (surfaced directly in the admin
// forms), hence written in Catalan rather than English.

// Optional description: empty/whitespace normalizes to null.
const descriptionField = z
  .preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().min(1).nullable(),
  )
  .optional()
  .transform((value) => value ?? null);

const competencyFields = {
  name: z.string().trim().min(1, "El nom de la capacitat és obligatori."),
  description: descriptionField,
};

export const createCompetencySchema = z.object(competencyFields);

export type CreateCompetencyInput = z.infer<typeof createCompetencySchema>;

export const updateCompetencySchema = z.object(competencyFields);

export type UpdateCompetencyInput = z.infer<typeof updateCompetencySchema>;

// The per-group set: the whole desired assignment, saved atomically. The
// sum-to-100 invariant is checked in the service (a cross-row rule).
export const groupCompetencySetSchema = z.object({
  items: z
    .array(
      z.object({
        competencyId: z.string().uuid("Cal seleccionar una capacitat vàlida."),
        weight: z
          .number({ invalid_type_error: "El pes ha de ser un nombre." })
          .int("El pes ha de ser un nombre enter.")
          .min(1, "El pes ha de ser com a mínim 1.")
          .max(100, "El pes no pot superar 100."),
      }),
    )
    .max(100),
});

export type GroupCompetencySetInput = z.infer<typeof groupCompetencySetSchema>;
