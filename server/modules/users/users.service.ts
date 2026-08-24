import argon2 from "argon2";
import { findTutorIds, isTutorOfAnyGroup } from "@/server/modules/groups/groups.repository";
import { ConflictError } from "@/server/shared/errors";
import {
  bulkDelete as bulkDeleteRows,
  clearPasswordHash,
  createUser as createUserRow,
  deleteUser as deleteUserRow,
  findUserByCodiDocent,
  findUserByEmail,
  findUserById,
  listUsers as listUsersRows,
  setPasswordHash,
  updateUser as updateUserRow,
  upsertBootstrapAdmin,
  type UpdateUserRow,
} from "./users.repository";
import {
  bootstrapAdminSchema,
  bulkDeleteUsersSchema,
  createUserSchema,
  setPasswordSchema,
  updateUserSchema,
  type BootstrapAdminInput,
  type BulkDeleteUsersInput,
  type CreateUserInput,
  type SetPasswordInput,
  type UpdateUserInput,
} from "./users.schema";
import type { User } from "./users.types";

export async function ensureBootstrapAdmin(input: BootstrapAdminInput): Promise<void> {
  const parsed = bootstrapAdminSchema.parse(input);
  await upsertBootstrapAdmin(parsed);
}

export async function getUserByEmail(email: string): Promise<User | null> {
  return findUserByEmail(email);
}

export async function getUserById(id: string): Promise<User | null> {
  return findUserById(id);
}

export async function listUsers(): Promise<User[]> {
  return listUsersRows();
}

async function assertCodiDocentAvailable(codiDocent: string, excludeUserId?: string): Promise<void> {
  const owner = await findUserByCodiDocent(codiDocent);
  if (owner && owner.id !== excludeUserId) {
    throw new ConflictError("Ja existeix un usuari amb aquest codi docent.");
  }
}

export async function createUser(input: CreateUserInput): Promise<User> {
  const parsed = createUserSchema.parse(input);

  const existing = await findUserByEmail(parsed.email);
  if (existing) throw new ConflictError("Ja existeix un usuari amb aquest email.");

  const codiDocent = parsed.codiDocent ?? null;
  if (codiDocent) await assertCodiDocentAvailable(codiDocent);

  const passwordHash = parsed.password ? await argon2.hash(parsed.password) : null;

  return createUserRow({
    email: parsed.email,
    firstName: parsed.firstName,
    lastName: parsed.lastName,
    loginMethod: parsed.loginMethod,
    isAdmin: parsed.isAdmin,
    passwordHash,
    codiDocent,
  });
}

export async function updateUser(id: string, input: UpdateUserInput): Promise<User> {
  const parsed = updateUserSchema.parse(input);

  const current = await findUserById(id);
  if (!current) throw new ConflictError("No s'ha trobat l'usuari.");

  if (parsed.email && parsed.email !== current.email) {
    const existing = await findUserByEmail(parsed.email);
    if (existing) throw new ConflictError("Ja existeix un usuari amb aquest email.");
  }

  const switchingToLocal = parsed.loginMethod === "local" && current.loginMethod !== "local";
  if (switchingToLocal && !parsed.password) {
    throw new ConflictError("Cal indicar una contrasenya per canviar l'accés d'aquest usuari a local.");
  }

  const codiDocentProvided = "codiDocent" in parsed;
  const codiDocent = parsed.codiDocent ?? null;
  if (codiDocentProvided && codiDocent) {
    await assertCodiDocentAvailable(codiDocent, id);
  }

  const patch: UpdateUserRow = {
    email: parsed.email,
    firstName: parsed.firstName,
    lastName: parsed.lastName,
    loginMethod: parsed.loginMethod,
    isAdmin: parsed.isAdmin,
    codiDocentProvided,
    codiDocent,
  };
  const updated = await updateUserRow(id, patch);

  if (parsed.loginMethod === "google" && current.loginMethod !== "google") {
    await clearPasswordHash(id);
    updated.passwordHash = null;
  } else if (switchingToLocal && parsed.password) {
    const passwordHash = await argon2.hash(parsed.password);
    await setPasswordHash(id, passwordHash);
    updated.passwordHash = passwordHash;
  }

  return updated;
}

export async function setUserPassword(id: string, input: SetPasswordInput): Promise<void> {
  const parsed = setPasswordSchema.parse(input);

  const user = await findUserById(id);
  if (!user) throw new ConflictError("User not found");
  if (user.loginMethod !== "local") {
    throw new ConflictError("No es pot establir contrasenya per a un usuari de Google.");
  }

  const passwordHash = await argon2.hash(parsed.password);
  await setPasswordHash(id, passwordHash);
}

export async function deleteUser(id: string): Promise<void> {
  const isTutor = await isTutorOfAnyGroup(id);
  if (isTutor) {
    throw new ConflictError(
      "Aquest usuari és tutor d'un grup. Cal reassignar el tutor del grup abans d'esborrar-lo.",
    );
  }

  await deleteUserRow(id);
}

export type BulkDeleteSkipReason = "self" | "tutor";

export interface BulkDeleteUsersResult {
  deleted: number;
  skipped: { userId: string; reason: BulkDeleteSkipReason }[];
}

/**
 * Best-effort bulk delete: unlike a single delete (which rejects outright),
 * a bulk request skips and reports the excluded users instead of aborting
 * the whole batch. Checked in order per candidate: self-exclusion first (the
 * acting admin can't delete their own account), then the same tutor check
 * `deleteUser` uses — so an admin who is both included and a tutor is
 * reported only once, under "self".
 */
export async function bulkDeleteUsers(
  input: BulkDeleteUsersInput,
  actingAdminId: string,
): Promise<BulkDeleteUsersResult> {
  const parsed = bulkDeleteUsersSchema.parse(input);

  const skipped: { userId: string; reason: BulkDeleteSkipReason }[] = [];
  const afterSelfCheck = parsed.userIds.filter((id) => {
    if (id === actingAdminId) {
      skipped.push({ userId: id, reason: "self" });
      return false;
    }
    return true;
  });

  const tutorIds = await findTutorIds(afterSelfCheck);
  const survivors = afterSelfCheck.filter((id) => {
    if (tutorIds.has(id)) {
      skipped.push({ userId: id, reason: "tutor" });
      return false;
    }
    return true;
  });

  const deleted = await bulkDeleteRows(survivors);

  return { deleted, skipped };
}
