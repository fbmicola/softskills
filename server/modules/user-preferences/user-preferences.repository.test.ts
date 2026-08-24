import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "@/server/db/client";
import {
  createDefaultPreferences,
  findPreferencesByUserId,
  updateFeedbackTemplate,
  updatePreferences,
} from "./user-preferences.repository";

const USER_EMAIL = "prefs-repo-test-user@insbaixcamp.cat";
let userId: string;

beforeAll(async () => {
  const result = await pool.query<{ id: string }>(
    `INSERT INTO users (email, first_name, last_name, login_method, is_admin)
     VALUES ($1, 'Test', 'User', 'google', false)
     ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
     RETURNING id`,
    [USER_EMAIL],
  );
  userId = result.rows[0].id;
});

afterAll(async () => {
  await pool.query("DELETE FROM user_preferences WHERE user_id = $1", [userId]);
  await pool.query("DELETE FROM users WHERE id = $1", [userId]);
  await pool.end();
});

describe("user-preferences.repository", () => {
  it("returns null when no preferences row exists", async () => {
    const preferences = await findPreferencesByUserId(userId);
    expect(preferences).toBeNull();
  });

  it("creates default preferences for a user", async () => {
    const preferences = await createDefaultPreferences(userId);

    expect(preferences).toEqual({
      userId,
      accentColor: "#1D9E75",
      density: "comfortable",
      sidebarCollapsed: false,
      feedbackSalutation: null,
      feedbackIntro: null,
      feedbackClosing: null,
    });
  });

  it("finds preferences once created", async () => {
    const preferences = await findPreferencesByUserId(userId);
    expect(preferences?.userId).toBe(userId);
  });

  it("updates only the provided fields", async () => {
    const updated = await updatePreferences(userId, { density: "compact" });

    expect(updated.density).toBe("compact");
    expect(updated.accentColor).toBe("#1D9E75");
  });
});

describe("updateFeedbackTemplate", () => {
  it("sets a field to a string value", async () => {
    const updated = await updateFeedbackTemplate(userId, { feedbackSalutation: "Hola {nom}!" });
    expect(updated.feedbackSalutation).toBe("Hola {nom}!");
  });

  it("leaves an omitted field untouched", async () => {
    // feedbackSalutation was set above; only touch feedbackIntro here.
    const updated = await updateFeedbackTemplate(userId, { feedbackIntro: "Intro personalitzada." });
    expect(updated.feedbackIntro).toBe("Intro personalitzada.");
    expect(updated.feedbackSalutation).toBe("Hola {nom}!");
  });

  it("clears a field to NULL when explicitly set to null", async () => {
    const updated = await updateFeedbackTemplate(userId, { feedbackSalutation: null });
    expect(updated.feedbackSalutation).toBeNull();
    // Untouched field from the previous test still stands.
    expect(updated.feedbackIntro).toBe("Intro personalitzada.");
  });
});
