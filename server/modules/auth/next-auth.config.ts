import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { localCredentialsSchema } from "./auth.schema";
import { authorizeGoogleSignIn, verifyLocalCredentials } from "./auth.service";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = localCredentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await verifyLocalCredentials(parsed.data.email, parsed.data.password);
        if (!user) return null;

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
    async jwt({ token, user }) {
      if (user) {
        token.userId = user.id;
        token.isAdmin = (user as { isAdmin?: boolean }).isAdmin ?? false;
      }

      return token;
    },
    async session({ session, token }) {
      session.user.userId = token.userId as string;
      session.user.isAdmin = token.isAdmin as boolean;
      return session;
    },
  },
};
