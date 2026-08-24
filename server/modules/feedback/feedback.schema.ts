import { z } from "zod";

// Eligibility (who receives an email) is always recomputed server-side from
// current DB state (see design.md) — the client never supplies the student
// list. `overrides` only lets a group-writer replace an *eligible* student's
// body text with their own edit; an override for a student who isn't (or is
// no longer) eligible is silently ignored by the service, never an error.
// 10,000 characters is a generous ceiling on payload size, not a realistic
// editing constraint (the template body itself is a few hundred characters).
export const sendFeedbackSchema = z.object({
  overrides: z
    .array(
      z.object({
        studentId: z.string().uuid("L'identificador de l'alumne no és vàlid."),
        body: z
          .string()
          .min(1, "El text del correu no pot estar buit.")
          .max(10000, "El text del correu és massa llarg."),
      }),
    )
    .optional(),
});

export type SendFeedbackInput = z.input<typeof sendFeedbackSchema>;
