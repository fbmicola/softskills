import {
  createDefaultPreferences,
  findPreferencesByUserId,
  updateFeedbackTemplate,
  updatePreferences,
} from "./user-preferences.repository";
import type { FeedbackTemplatePatch, UserPreferences } from "./user-preferences.types";
import type { UserPreferencesUpdateInput } from "./user-preferences.schema";

const FEEDBACK_TEMPLATE_KEYS = ["feedbackSalutation", "feedbackIntro", "feedbackClosing"] as const;

export async function getOrCreatePreferences(userId: string): Promise<UserPreferences> {
  const existing = await findPreferencesByUserId(userId);
  if (existing) return existing;

  return createDefaultPreferences(userId);
}

/**
 * Splits `updates` between the two repository update paths (feedback
 * template fields go through `updateFeedbackTemplate`'s three-state patch;
 * everything else through `updatePreferences`'s COALESCE update), running
 * only whichever path the request actually touches, since each is its own
 * `UPDATE` statement.
 */
export async function updateOwnPreferences(
  userId: string,
  updates: UserPreferencesUpdateInput,
): Promise<UserPreferences> {
  await getOrCreatePreferences(userId);

  const templatePatch: FeedbackTemplatePatch = {};
  const rest: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(updates)) {
    if ((FEEDBACK_TEMPLATE_KEYS as readonly string[]).includes(key)) {
      templatePatch[key as keyof FeedbackTemplatePatch] = value as string | null;
    } else {
      rest[key] = value;
    }
  }

  if (Object.keys(rest).length > 0) {
    await updatePreferences(userId, rest);
  }
  if (Object.keys(templatePatch).length > 0) {
    await updateFeedbackTemplate(userId, templatePatch);
  }

  return (await findPreferencesByUserId(userId))!;
}
