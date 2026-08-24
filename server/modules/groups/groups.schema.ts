import { z } from "zod";

// Validation messages below are user-facing (surfaced directly in the admin
// forms), hence written in Catalan rather than English.

// Optional classroom (aula): empty/whitespace normalizes to null.
const classroomField = z
  .preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().min(1).nullable(),
  )
  .optional()
  .transform((value) => value ?? null);

const groupFields = {
  name: z.string().trim().min(1, "El nom del grup és obligatori."),
  code: z.string().trim().min(1, "El codi del grup és obligatori."),
  classroom: classroomField,
  tutorId: z.string().uuid("Cal seleccionar un tutor."),
  studyId: z.string().uuid("Cal seleccionar un estudi."),
  level: z
    .number({ invalid_type_error: "El nivell ha de ser un nombre." })
    .int("El nivell ha de ser un nombre enter.")
    .min(1, "El nivell ha de ser com a mínim 1."),
};

export const createGroupSchema = z.object(groupFields);

export type CreateGroupInput = z.infer<typeof createGroupSchema>;

export const updateGroupSchema = z.object(groupFields);

export type UpdateGroupInput = z.infer<typeof updateGroupSchema>;

export const addObserverSchema = z.object({
  userId: z.string().uuid("Cal seleccionar un usuari."),
});

export type AddObserverInput = z.infer<typeof addObserverSchema>;
