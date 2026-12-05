import type { NextAuthConfig } from "next-auth";
import { canonicalRedirect } from "@/lib/auth/origin";

// Edge-safe: never import Prisma, bcrypt or Node crypto into this file.
export default {
  providers: [],
  pages: { signIn: "/login", error: "/login" },
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 },
  callbacks: {
    redirect({ url }) {
      return canonicalRedirect(url);
    },
    session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
        session.user.sessionVersion = Number(token.sessionVersion ?? 0);
        session.user.deviceId = typeof token.deviceId === "string" ? token.deviceId : "";
        session.user.mfaVerified = token.mfaVerified === true;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
