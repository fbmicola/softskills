// Pure, framework-free placeholder substitution shared between the server
// (feedback composition) and the client (settings preview) — no Node-only
// or React dependencies, same pattern as lib/color.ts.

export const ALLOWED_PLACEHOLDERS = ["nom", "grup"] as const;
export type PlaceholderName = (typeof ALLOWED_PLACEHOLDERS)[number];

/** Every `{...}`-bracketed token found in `text`, without the braces. */
export function findPlaceholders(text: string): string[] {
  const matches = text.match(/\{[^{}]*\}/g) ?? [];
  return matches.map((m) => m.slice(1, -1));
}

/** Whether every `{...}` token in `text` is one of the allowed placeholders. */
export function hasOnlyAllowedPlaceholders(text: string): boolean {
  return findPlaceholders(text).every((name) =>
    ALLOWED_PLACEHOLDERS.includes(name as PlaceholderName),
  );
}

/** Replaces `{nom}`/`{grup}` in `text` with the given values. */
export function applyPlaceholders(text: string, values: { nom: string; grup: string }): string {
  return text.replace(/\{nom\}/g, values.nom).replace(/\{grup\}/g, values.grup);
}
