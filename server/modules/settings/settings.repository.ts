import { pool } from "@/server/db/client";
import type { AppSettings, Logo } from "./settings.types";

interface Row {
  idle_timeout_minutes: number;
}

function toDomain(row: Row): AppSettings {
  return { idleTimeoutMinutes: row.idle_timeout_minutes };
}

/** `app_settings` is a true singleton — always exactly one row, seeded by its migration. */
export async function getSettings(): Promise<AppSettings> {
  const result = await pool.query<Row>("SELECT idle_timeout_minutes FROM app_settings LIMIT 1");
  return toDomain(result.rows[0]);
}

export async function updateSettings(idleTimeoutMinutes: number): Promise<AppSettings> {
  const result = await pool.query<Row>(
    "UPDATE app_settings SET idle_timeout_minutes = $1 RETURNING idle_timeout_minutes",
    [idleTimeoutMinutes],
  );
  return toDomain(result.rows[0]);
}

/** The singleton's logo, or null when none is configured. Never selects other columns. */
export async function getLogo(): Promise<Logo | null> {
  const result = await pool.query<{ logo: Buffer | null; logo_mime_type: string | null }>(
    "SELECT logo, logo_mime_type FROM app_settings LIMIT 1",
  );

  const row = result.rows[0];
  if (!row || !row.logo || !row.logo_mime_type) return null;

  return { bytes: row.logo, mime: row.logo_mime_type };
}

export async function setLogo(logo: Logo): Promise<void> {
  await pool.query("UPDATE app_settings SET logo = $1, logo_mime_type = $2", [
    logo.bytes,
    logo.mime,
  ]);
}

export async function clearLogo(): Promise<void> {
  await pool.query("UPDATE app_settings SET logo = NULL, logo_mime_type = NULL");
}
