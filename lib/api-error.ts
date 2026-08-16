/**
 * Safely extracts a display-ready string from a JSON error response body.
 * Never returns an object — falls back to a generic message if the API
 * response isn't a plain string, so forms can never crash trying to render
 * a non-string value as text.
 */
export function extractApiErrorMessage(data: unknown, fallback: string): string {
  if (data && typeof data === "object" && "error" in data && typeof data.error === "string") {
    return data.error;
  }

  return fallback;
}
