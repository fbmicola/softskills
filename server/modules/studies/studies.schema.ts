import { z } from "zod";

// Validation messages below are user-facing (surfaced directly in the admin
// forms), hence written in Catalan rather than English.

const studyFields = {
  name: z.string().trim().min(1, "El nom de l'estudi és obligatori."),
  numCourses: z
    .number({ invalid_type_error: "El nombre de cursos ha de ser un nombre." })
    .int("El nombre de cursos ha de ser un nombre enter.")
    .min(1, "El nombre de cursos ha de ser com a mínim 1."),
};

export const createStudySchema = z.object(studyFields);

export type CreateStudyInput = z.infer<typeof createStudySchema>;

export const updateStudySchema = z.object(studyFields);

export type UpdateStudyInput = z.infer<typeof updateStudySchema>;
