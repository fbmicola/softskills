import { UnauthorizedError } from "@/server/shared/errors";
import type { SessionUser } from "@/server/modules/auth/auth.types";

/**
 * Preferences are per-user, not per-role — any authenticated user (admin or
 * not) may read/update their own row. Unrelated to auth's group guards.
 */
export function requireSelf(session: SessionUser | null | undefined): string {
  if (!session) throw new UnauthorizedError();
  return session.userId;
}
