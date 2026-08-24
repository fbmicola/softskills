import { z } from "zod";

export const bootstrapAdminSchema = z.object({
  email: z.string().email(),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  passwordHash: z.string().min(1),
});

export type BootstrapAdminInput = z.infer<typeof bootstrapAdminSchema>;

// Validation messages below are user-facing (surfaced directly in the admin
// forms), hence written in Catalan rather than English.

// Optional teacher code. An empty/whitespace value is normalized to null (no
// code); a non-empty value is trimmed. `.optional()` lets the update path tell
// "not provided" (undefined) apart from "cleared" (null).
const codiDocentField = z
  .preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().min(1, "El codi docent no pot estar buit.").nullable(),
  )
  .optional();

export const createUserSchema = z
  .object({
    email: z.string().email("L'email no és vàlid."),
    firstName: z.string().min(1, "El nom és obligatori."),
    lastName: z.string().min(1, "Els cognoms són obligatoris."),
    loginMethod: z.enum(["local", "google"]),
    isAdmin: z.boolean().default(false),
    password: z.string().min(8, "La contrasenya ha de tenir com a mínim 8 caràcters.").optional(),
    codiDocent: codiDocentField,
  })
  .refine((value) => value.loginMethod !== "local" || value.password !== undefined, {
    message: "Cal establir una contrasenya inicial per als usuaris locals.",
    path: ["password"],
  })
  .refine((value) => value.loginMethod !== "google" || value.password === undefined, {
    message: "Els usuaris de Google no poden tenir contrasenya.",
    path: ["password"],
  });

export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = z
  .object({
    email: z.string().email("L'email no és vàlid.").optional(),
    firstName: z.string().min(1, "El nom és obligatori.").optional(),
    lastName: z.string().min(1, "Els cognoms són obligatoris.").optional(),
    loginMethod: z.enum(["local", "google"]).optional(),
    isAdmin: z.boolean().optional(),
    // Only meaningful (and only accepted) when switching loginMethod to
    // 'local' from 'google' in the same call — a plain password reset for
    // an already-local user goes through setUserPassword instead.
    password: z.string().min(8, "La contrasenya ha de tenir com a mínim 8 caràcters.").optional(),
    codiDocent: codiDocentField,
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Cal indicar almenys un camp per actualitzar.",
  })
  .refine((value) => value.password === undefined || value.loginMethod === "local", {
    message: "Només es pot indicar contrasenya en canviar l'accés a local.",
    path: ["password"],
  });

export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const setPasswordSchema = z.object({
  password: z.string().min(8, "La contrasenya ha de tenir com a mínim 8 caràcters."),
});

export type SetPasswordInput = z.infer<typeof setPasswordSchema>;

export const bulkDeleteUsersSchema = z.object({
  userIds: z
    .array(z.string().uuid())
    .min(1, "Cal seleccionar almenys un usuari per esborrar."),
});

export type BulkDeleteUsersInput = z.infer<typeof bulkDeleteUsersSchema>;
