import { z } from "zod";

export const userPreferencesUpdateSchema = z
  .object({
    accentColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, "accentColor must be a 6-digit hex colour")
      .optional(),
    density: z.enum(["comfortable", "compact"]).optional(),
    sidebarCollapsed: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one preference field must be provided",
  });

export type UserPreferencesUpdateInput = z.infer<typeof userPreferencesUpdateSchema>;
