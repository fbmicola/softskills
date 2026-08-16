export type LoginMethod = "local" | "google";

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  loginMethod: LoginMethod;
  passwordHash: string | null;
  isAdmin: boolean;
  codiDocent: string | null;
}
