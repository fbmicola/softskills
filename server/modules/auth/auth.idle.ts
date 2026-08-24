// Pure, DB-free idle-session check, kept separate from the next-auth
// callbacks so it's directly unit-testable without mocking NextAuth.

/**
 * Whether a session should be treated as idle-expired. Falls back to
 * `issuedAtSeconds` (the JWT's `iat`, in seconds) when `lastActivityAt` is
 * unset — a token issued before this feature shipped, or a fresh token
 * that hasn't had an activity update tick yet.
 */
export function isSessionIdle(
  lastActivityAt: number | undefined,
  issuedAtSeconds: number,
  timeoutMinutes: number,
  now: number,
): boolean {
  const lastActivity = lastActivityAt ?? issuedAtSeconds * 1000;
  const timeoutMs = timeoutMinutes * 60 * 1000;
  return now - lastActivity > timeoutMs;
}
