// Resolves the client IP for the login rate limiter (see login-rate-limit.ts).
// Kept as a tiny standalone helper so both the limiter check and any future
// caller resolve IP the same way.

type HeaderLike = { get(name: string): string | null | undefined } | Record<string, unknown>;

function readHeader(headers: HeaderLike, name: string): string | null {
  if (typeof (headers as { get?: unknown }).get === "function") {
    return (headers as { get(name: string): string | null | undefined }).get(name) ?? null;
  }

  const value = (headers as Record<string, unknown>)[name];
  if (Array.isArray(value)) return value[0] ?? null;
  return typeof value === "string" ? value : null;
}

/**
 * Client IP from `x-forwarded-for` (first entry) or, if absent, `x-real-ip`;
 * falls back to the literal `"unknown"` when neither header is present.
 * Accepts both the Fetch `Headers` object and next-auth's plain header
 * record so it works from `authorize(credentials, req)`.
 */
export function getClientIp(headers: HeaderLike | null | undefined): string {
  if (!headers) return "unknown";

  const forwardedFor = readHeader(headers, "x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = readHeader(headers, "x-real-ip");
  if (realIp?.trim()) return realIp.trim();

  return "unknown";
}
