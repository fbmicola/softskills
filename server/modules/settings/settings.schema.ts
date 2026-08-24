import { z } from "zod";

export const updateSettingsSchema = z.object({
  idleTimeoutMinutes: z
    .number()
    .int("Els minuts d'inactivitat han de ser un número enter.")
    .min(1, "Els minuts d'inactivitat han de ser com a mínim 1.")
    .max(120, "Els minuts d'inactivitat han de ser com a màxim 120."),
});

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
