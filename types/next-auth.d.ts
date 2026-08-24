import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      userId: string;
      isAdmin: boolean;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    userId?: string;
    isAdmin?: boolean;
    /** Timestamp (ms) of the last genuine user-interaction update tick. */
    lastActivityAt?: number;
    /** Set when the idle timeout has been exceeded; the session callback reads this to invalidate. */
    invalid?: boolean;
  }
}
