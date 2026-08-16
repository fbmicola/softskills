import { pool } from "@/server/db/client";
import type { Density, UserPreferences } from "./user-preferences.types";
import type { UserPreferencesUpdateInput } from "./user-preferences.schema";

interface Row {
  user_id: string;
  accent_color: string;
  density: Density;
  sidebar_collapsed: boolean;
}

function toDomain(row: Row): UserPreferences {
  return {
    userId: row.user_id,
    accentColor: row.accent_color,
    density: row.density,
    sidebarCollapsed: row.sidebar_collapsed,
  };
}

export async function findPreferencesByUserId(userId: string): Promise<UserPreferences | null> {
  const result = await pool.query<Row>(
    "SELECT user_id, accent_color, density, sidebar_collapsed FROM user_preferences WHERE user_id = $1",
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
     RETURNING user_id, accent_color, density, sidebar_collapsed`,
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
     RETURNING user_id, accent_color, density, sidebar_collapsed`,
    [userId, updates.accentColor ?? null, updates.density ?? null, updates.sidebarCollapsed ?? null],
  );

  return toDomain(result.rows[0]);
}
