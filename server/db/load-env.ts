import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Minimal .env loader for standalone scripts (migrate, seed) and tests.
 *
 * Next.js loads `.env` automatically, so in the web app this is effectively a
 * no-op (existing process.env values are never overwritten). It exists so that
 * `tsx server/db/*.ts` and Vitest — which do NOT auto-load `.env` — still get
 * DATABASE_URL and friends.
 */
try {
  const envPath = path.resolve(process.cwd(), ".env");
  const content = readFileSync(envPath, "utf-8");

  for (const rawLine of content.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const eq = line.indexOf("=");
    if (eq === -1) continue;

    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    // Real environment variables always take precedence.
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
} catch {
  // No .env file — rely on the real environment (e.g. production).
}
