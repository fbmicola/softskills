import {
  createDefaultPreferences,
  findPreferencesByUserId,
  updatePreferences,
} from "./user-preferences.repository";
import type { UserPreferences } from "./user-preferences.types";
import type { UserPreferencesUpdateInput } from "./user-preferences.schema";

export async function getOrCreatePreferences(userId: string): Promise<UserPreferences> {
  const existing = await findPreferencesByUserId(userId);
  if (existing) return existing;

  return createDefaultPreferences(userId);
}

export async function updateOwnPreferences(
  userId: string,
  updates: UserPreferencesUpdateInput,
): Promise<UserPreferences> {
  await getOrCreatePreferences(userId);
  return updatePreferences(userId, updates);
}
