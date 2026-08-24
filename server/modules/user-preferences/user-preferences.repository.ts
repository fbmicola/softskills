import { pool } from "@/server/db/client";
import type { Density, FeedbackTemplatePatch, UserPreferences } from "./user-preferences.types";
import type { UserPreferencesUpdateInput } from "./user-preferences.schema";

const COLUMNS = `
  user_id,
  accent_color,
  density,
  sidebar_collapsed,
  feedback_salutation,
  feedback_intro,
  feedback_closing
`;

interface Row {
  user_id: string;
  accent_color: string;
  density: Density;
  sidebar_collapsed: boolean;
  feedback_salutation: string | null;
  feedback_intro: string | null;
  feedback_closing: string | null;
}

function toDomain(row: Row): UserPreferences {
  return {
    userId: row.user_id,
    accentColor: row.accent_color,
    density: row.density,
    sidebarCollapsed: row.sidebar_collapsed,
    feedbackSalutation: row.feedback_salutation,
    feedbackIntro: row.feedback_intro,
    feedbackClosing: row.feedback_closing,
  };
}

export async function findPreferencesByUserId(userId: string): Promise<UserPreferences | null> {
  const result = await pool.query<Row>(
    `SELECT ${COLUMNS} FROM user_preferences WHERE user_id = $1`,
    [userId],
  );

  const row = result.rows[0];
  return row ? toDomain(row) : null;
}

export async function createDefaultPreferences(userId: string): Promise<UserPreferences> {
  const result = await pool.query<Row>(
    `INSERT INTO user_preferences (user_id)
     VALUES ($1)
     ON CONFLICT (user_id) DO UPDATE SET user_id = EXCLUDED.user_id
     RETURNING ${COLUMNS}`,
    [userId],
  );

  return toDomain(result.rows[0]);
}

export async function updatePreferences(
  userId: string,
  updates: UserPreferencesUpdateInput,
): Promise<UserPreferences> {
  const result = await pool.query<Row>(
    `UPDATE user_preferences
     SET
       accent_color = COALESCE($2, accent_color),
       density = COALESCE($3, density),
       sidebar_collapsed = COALESCE($4, sidebar_collapsed),
       updated_at = now()
     WHERE user_id = $1
     RETURNING ${COLUMNS}`,
    [userId, updates.accentColor ?? null, updates.density ?? null, updates.sidebarCollapsed ?? null],
  );

  return toDomain(result.rows[0]);
}

// Maps each patch key to its column, so only keys actually present in the
// patch are ever included in the SET clause below — always from this fixed,
// known list, never a client-supplied identifier.
const FEEDBACK_TEMPLATE_COLUMNS: Record<keyof FeedbackTemplatePatch, string> = {
  feedbackSalutation: "feedback_salutation",
  feedbackIntro: "feedback_intro",
  feedbackClosing: "feedback_closing",
};

/**
 * Updates only the feedback-template columns present in `patch`, each
 * three-state: an absent key leaves that column untouched; `null` resets it
 * to NULL (the system default); a string sets that value. A separate
 * function from `updatePreferences` because that one's fixed COALESCE
 * pattern can't distinguish "not supplied" from "explicitly cleared" — both
 * collapse to the same bound parameter.
 */
export async function updateFeedbackTemplate(
  userId: string,
  patch: FeedbackTemplatePatch,
): Promise<UserPreferences> {
  const keys = Object.keys(patch) as (keyof FeedbackTemplatePatch)[];

  if (keys.length === 0) {
    const result = await pool.query<Row>(
      `SELECT ${COLUMNS} FROM user_preferences WHERE user_id = $1`,
      [userId],
    );
    return toDomain(result.rows[0]);
  }

  const setClauses = keys.map((key, i) => `${FEEDBACK_TEMPLATE_COLUMNS[key]} = $${i + 2}`);
  const values = keys.map((key) => patch[key] ?? null);

  const result = await pool.query<Row>(
    `UPDATE user_preferences
     SET ${setClauses.join(", ")}, updated_at = now()
     WHERE user_id = $1
     RETURNING ${COLUMNS}`,
    [userId, ...values],
  );

  return toDomain(result.rows[0]);
}
