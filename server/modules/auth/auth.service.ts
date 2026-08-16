import argon2 from "argon2";
import { getUserByEmail } from "@/server/modules/users/users.service";
import type { User } from "@/server/modules/users/users.types";

export async function verifyLocalCredentials(email: string, password: string): Promise<User | null> {
  const user = await getUserByEmail(email);
  if (!user || user.loginMethod !== "local" || !user.passwordHash) return null;

  const isValid = await argon2.verify(user.passwordHash, password);
  return isValid ? user : null;
}

export async function authorizeGoogleSignIn(email: string): Promise<User | null> {
  const user = await getUserByEmail(email);
  if (!user || user.loginMethod !== "google") return null;

  return user;
}
