import type { NextAuthOptions, Session } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { getIdleTimeoutMinutes } from "@/server/modules/settings/settings.service";
import { isSessionIdle } from "./auth.idle";
import { localCredentialsSchema } from "./auth.schema";
import { authorizeGoogleSignIn, verifyLocalCredentials } from "./auth.service";
import { getClientIp } from "./client-ip";
import { isLockedOut, recordFailure, recordSuccess } from "./login-rate-limit";

const LOCKOUT_MESSAGE = "Has superat el nombre màxim d'intents. Torna-ho a provar d'aquí 15 minuts.";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        const ip = getClientIp(req.headers);
        if (isLockedOut(ip)) throw new Error(LOCKOUT_MESSAGE);

        const parsed = localCredentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await verifyLocalCredentials(parsed.data.email, parsed.data.password);
        if (!user) {
          recordFailure(ip);
          return null;
        }

        recordSuccess(ip);
        return { id: user.id, email: user.email, isAdmin: user.isAdmin };
      },
    }),
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    }),
  ],
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 8, // 8 hours
  },
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async signIn({ account, profile, user }) {
      if (account?.provider === "credentials") return true;

      if (account?.provider === "google") {
        const email = profile?.email ?? user.email;
        if (!email) return false;

        const matchedUser = await authorizeGoogleSignIn(email);
        if (!matchedUser) return false;

        (user as { id?: string; isAdmin?: boolean }).id = matchedUser.id;
        (user as { id?: string; isAdmin?: boolean }).isAdmin = matchedUser.isAdmin;
        return true;
      }

      return false;
    },
    async jwt({ token, user, trigger }) {
      if (user) {
        // Fresh sign-in: rebuild the token from scratch, implicitly
        // clearing any stale lastActivityAt/invalid marker.
        token.userId = user.id;
        token.isAdmin = (user as { isAdmin?: boolean }).isAdmin ?? false;
        token.lastActivityAt = Date.now();
        token.invalid = false;
        return token;
      }

      // A client-triggered session update (see the idle-logout watcher's
      // throttled useSession().update() calls) is the only thing that
      // counts as genuine user activity — a passive read (e.g. a server
      // component calling getServerSession) never bumps the clock.
      if (trigger === "update") {
        token.lastActivityAt = Date.now();
        token.invalid = false;
        return token;
      }

      const timeoutMinutes = await getIdleTimeoutMinutes();
      if (isSessionIdle(token.lastActivityAt, (token.iat as number) ?? 0, timeoutMinutes, Date.now())) {
        token.invalid = true;
      }

      return token;
    },
    async session({ session, token }) {
      if (token.invalid) {
        // Omit `user` entirely so session?.user is falsy — the exact same
        // shape every existing guard and the authenticated layout already
        // treat as "no session", failing closed without any guard change.
        return { ...session, user: undefined } as unknown as Session;
      }

      session.user.userId = token.userId as string;
      session.user.isAdmin = token.isAdmin as boolean;
      return session;
    },
  },
};
