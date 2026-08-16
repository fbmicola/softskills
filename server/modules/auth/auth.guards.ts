import { isGroupObserver, isGroupTutor } from "@/server/modules/groups/groups.repository";
import { ForbiddenError, UnauthorizedError } from "@/server/shared/errors";
import type { SessionUser } from "./auth.types";

export function requireAdmin(session: SessionUser | null | undefined): SessionUser {
  if (!session) throw new UnauthorizedError();
  if (!session.isAdmin) throw new ForbiddenError();
  return session;
}

export async function requireGroupWrite(
  session: SessionUser | null | undefined,
  groupId: string,
): Promise<SessionUser> {
  if (!session) throw new UnauthorizedError();
  if (session.isAdmin) return session;

  const isTutor = await isGroupTutor(session.userId, groupId);
  if (!isTutor) throw new ForbiddenError();

  return session;
}

export async function requireGroupRead(
  session: SessionUser | null | undefined,
  groupId: string,
): Promise<SessionUser> {
  if (!session) throw new UnauthorizedError();
  if (session.isAdmin) return session;

  const isTutor = await isGroupTutor(session.userId, groupId);
  if (isTutor) return session;

  const isObserver = await isGroupObserver(session.userId, groupId);
  if (!isObserver) throw new ForbiddenError();

  return session;
}
