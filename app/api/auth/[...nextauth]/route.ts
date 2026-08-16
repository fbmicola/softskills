import NextAuth from "next-auth";
import { authOptions } from "@/server/modules/auth/next-auth.config";

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };
