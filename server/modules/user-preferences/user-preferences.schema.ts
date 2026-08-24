import { z } from "zod";
import { hasOnlyAllowedPlaceholders } from "@/lib/feedback-template";

const FEEDBACK_TEMPLATE_MAX_LENGTH = 500;

// Three-state per field: absent (undefined) = leave unchanged, `null` =
// reset to the system default, a string = set that value. Only {nom}/{grup}
// are allowed placeholders; anything else is rejected at save time so a
// live email can never contain an unsubstituted token.
const feedbackTemplateField = z
  .string()
  .max(FEEDBACK_TEMPLATE_MAX_LENGTH, "El text és massa llarg (màxim 500 caràcters).")
  .refine(hasOnlyAllowedPlaceholders, {
    message: "Només es permeten els marcadors {nom} i {grup}.",
  })
  .nullable()
  .optional();

export const userPreferencesUpdateSchema = z
  .object({
    accentColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, "accentColor must be a 6-digit hex colour")
      .optional(),
    density: z.enum(["comfortable", "compact"]).optional(),
    sidebarCollapsed: z.boolean().optional(),
    feedbackSalutation: feedbackTemplateField,
    feedbackIntro: feedbackTemplateField,
    feedbackClosing: feedbackTemplateField,
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one preference field must be provided",
  });

export type UserPreferencesUpdateInput = z.infer<typeof userPreferencesUpdateSchema>;
