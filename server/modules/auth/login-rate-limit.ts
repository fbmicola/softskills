// In-memory brute-force protection for the Credentials (local) sign-in path.
// Deliberately not backed by Redis or a DB table (see design.md): a single
// process, single-instance deployment doesn't need shared state, and losing
// lockout state on a restart is an acceptable trade-off here. Google
// sign-in is exempt — Google already throttles its own login.

const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes

interface AttemptState {
  failures: number;
  lockedUntil: number | null;
  timer: ReturnType<typeof setTimeout>;
}

const attempts = new Map<string, AttemptState>();

function scheduleExpiry(ip: string): ReturnType<typeof setTimeout> {
  const timer = setTimeout(() => attempts.delete(ip), WINDOW_MS);
  // Never keep the Node process alive just for a pending lockout expiry.
  timer.unref?.();
  return timer;
}

/** Whether `ip` is currently locked out of the Credentials sign-in path. */
export function isLockedOut(ip: string): boolean {
  const state = attempts.get(ip);
  if (!state?.lockedUntil) return false;
  return Date.now() < state.lockedUntil;
}

/**
 * Records a failed Credentials sign-in attempt from `ip`, locking it out for
 * `WINDOW_MS` once it reaches `MAX_FAILURES` within the tracking window. The
 * whole entry (failures + lockout) expires and is forgotten after
 * `WINDOW_MS` of the last failure.
 */
export function recordFailure(ip: string): void {
  const existing = attempts.get(ip);
  const failures = (existing?.failures ?? 0) + 1;
  if (existing) clearTimeout(existing.timer);

  attempts.set(ip, {
    failures,
    lockedUntil: failures >= MAX_FAILURES ? Date.now() + WINDOW_MS : null,
    timer: scheduleExpiry(ip),
  });
}

/** Resets `ip`'s failure counter and any lockout after a successful sign-in. */
export function recordSuccess(ip: string): void {
  const existing = attempts.get(ip);
  if (existing) clearTimeout(existing.timer);
  attempts.delete(ip);
}
