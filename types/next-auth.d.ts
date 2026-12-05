import type { DefaultSession } from "next-auth";
declare module "next-auth" {
  interface User {
    sessionVersion?: number;
    mfaVerified?: boolean;
  }
  interface Session {
    user: {
      id: string;
      sessionVersion: number;
      deviceId: string;
      mfaVerified: boolean;
    } & DefaultSession["user"];
  }
}
declare module "next-auth/jwt" {
  interface JWT {
    sessionVersion?: number;
    deviceId?: string;
    mfaVerified?: boolean;
  }
}
