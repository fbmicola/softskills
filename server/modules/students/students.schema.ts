import { z } from "zod";

// Validation messages below are user-facing (surfaced directly in the admin
// forms), hence written in Catalan rather than English.

// Optional free-text field: empty/whitespace normalizes to null.
const optionalText = z
  .preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().min(1).nullable(),
  )
  .optional()
  .transform((value) => value ?? null);

// Optional email: empty normalizes to null; when present it must be an email.
// Not unique across students (minors may share or lack an address).
const optionalEmail = z
  .preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().email("L'adreça electrònica no és vàlida.").nullable(),
  )
  .optional()
  .transform((value) => value ?? null);

// Optional birth date: empty normalizes to null; when present must be YYYY-MM-DD.
const optionalBirthDate = z
  .preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "La data de naixement no és vàlida.")
      .nullable(),
  )
  .optional()
  .transform((value) => value ?? null);

const studentFields = {
  firstName: z.string().trim().min(1, "El nom de l'alumne és obligatori."),
  lastName: z.string().trim().min(1, "Els cognoms de l'alumne són obligatoris."),
  email: optionalEmail,
  birthDate: optionalBirthDate,
  locality: optionalText,
  postalAddress: optionalText,
  promotes: z.boolean().optional().default(false),
};

export const createStudentSchema = z.object(studentFields);

// Input types (pre-parse): fields with defaults/transforms are optional to
// callers; the schema fills them in on parse.
export type CreateStudentInput = z.input<typeof createStudentSchema>;

export const updateStudentSchema = z.object(studentFields);

export type UpdateStudentInput = z.input<typeof updateStudentSchema>;

export const moveStudentsSchema = z.object({
  studentIds: z
    .array(z.string().uuid())
    .min(1, "Cal seleccionar almenys un alumne per moure."),
  destinationGroupId: z.string().uuid("El grup de destinació no és vàlid."),
});

export type MoveStudentsInput = z.input<typeof moveStudentsSchema>;

export const bulkDeleteStudentsSchema = z.object({
  studentIds: z
    .array(z.string().uuid())
    .min(1, "Cal seleccionar almenys un alumne per esborrar."),
});

export type BulkDeleteStudentsInput = z.input<typeof bulkDeleteStudentsSchema>;
