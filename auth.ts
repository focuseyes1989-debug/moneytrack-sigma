import "server-only";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { compare, hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import config from "@/auth.config";
import { loginSchema } from "@/lib/auth/validation";
import { allowAttempt } from "@/lib/auth/rate-limit";
import { onboardUser } from "@/lib/auth/onboard";
import { isAllowedEmail, isAllowedGoogle, isAllowedSession } from "@/lib/auth/personal-access";
import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { consumeSecondFactor, ownerLock } from "@/lib/settings/security";

// Perform one bcrypt comparison even for unknown email addresses.
let dummyHash: Promise<string> | undefined;
const adapter = PrismaAdapter(prisma);

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...config,
  adapter: {
    ...adapter,
    async createUser(data) {
      // Only Google uses adapter.createUser. signIn above the adapter lifecycle
      // requires email_verified=true; Auth.js then clears profile.emailVerified.
      if (!isAllowedGoogle(data.email, true)) throw new Error("Access denied");
      return prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            name: data.name,
            email: data.email.trim().toLowerCase(),
            image: data.image,
            emailVerified: new Date(),
          },
        });
        await onboardUser(tx, user.id);
        return { ...user, email: user.email! };
      });
    },
  },
  providers: [
    Credentials({
      credentials: { email: {}, password: {}, code: {} },
      async authorize(input) {
        const parsed = loginSchema.safeParse(input);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;
        if (
          !(await allowAttempt("login-global", "all", 300)) ||
          !(await allowAttempt("login", email, 10))
        )
          return null;
        const user = await prisma.user.findUnique({ where: { email } });
        dummyHash ??= hash("MoneyTrack dummy comparison only; not a login password", 12);
        const valid = await compare(password, user?.passwordHash ?? (await dummyHash));
        if (!valid || !user?.passwordHash || !user.emailVerified || !isAllowedEmail(email))
          return null;
        if (user.totpSecret) {
          try {
            await prisma.$transaction(async (tx) => {
              await ownerLock(tx, user.id);
              const current = await tx.user.findUniqueOrThrow({
                where: { id: user.id },
              });
              if (
                current.passwordHash !== user.passwordHash ||
                current.sessionVersion !== user.sessionVersion
              )
                throw new Error("Changed credentials");
              await consumeSecondFactor(tx, current, parsed.data.code ?? "");
            });
          } catch {
            return null;
          }
        }
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          sessionVersion: user.sessionVersion,
          mfaVerified: true,
        };
      },
    }),
    ...(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
      ? [
          Google({
            clientId: process.env.AUTH_GOOGLE_ID,
            clientSecret: process.env.AUTH_GOOGLE_SECRET,
            // Do not enable allowDangerousEmailAccountLinking.
            profile(profile) {
              return {
                id: profile.sub,
                name: profile.name,
                email: profile.email?.trim().toLowerCase(),
                image: profile.picture,
                emailVerified: profile.email_verified === true ? new Date() : null,
              };
            },
          }),
        ]
      : []),
  ],
  callbacks: {
    ...config.callbacks,
    signIn({ account, profile, user }) {
      return account?.provider === "google"
        ? isAllowedGoogle(user.email, profile?.email_verified === true)
        : isAllowedEmail(user.email);
    },
    async jwt({ token, user, account }) {
      const id = user?.id ?? token.sub;
      if (!id) return null;
      const current = await prisma.user.findUnique({
        where: { id },
        select: {
          sessionVersion: true,
          emailVerified: true,
          totpSecret: true,
          name: true,
          image: true,
          email: true,
          accounts: { where: { provider: "google" }, select: { id: true }, take: 1 },
        },
      });
      if (!current?.emailVerified || !isAllowedSession(current.email, current.accounts.length > 0))
        return null;
      if (user?.sessionVersion !== undefined && user.sessionVersion !== current.sessionVersion)
        return null;
      if (!user && token.sessionVersion !== current.sessionVersion) return null;
      token.sub = id;
      token.sessionVersion = current.sessionVersion;
      if (user) {
        const device = await prisma.$transaction(async (tx) => {
          await ownerLock(tx, id);
          const latest = await tx.user.findUniqueOrThrow({ where: { id } });
          if (latest.sessionVersion !== current.sessionVersion || !latest.emailVerified)
            return null;
          const label = ((await headers()).get("user-agent") ?? "Browser").slice(0, 200);
          return tx.authDevice.create({
            data: {
              id: randomUUID(),
              userId: id,
              label,
              mfaVerified:
                !latest.totpSecret ||
                (account?.provider === "credentials" && user.mfaVerified === true),
              expiresAt: new Date(Date.now() + 86400000),
            },
          });
        });
        if (!device) return null;
        token.deviceId = device.id;
      }
      if (!token.deviceId) return null;
      const device = await prisma.authDevice.findFirst({
        where: {
          id: token.deviceId,
          userId: id,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
      });
      if (!device) return null;
      token.mfaVerified = !current.totpSecret || device.mfaVerified;
      if (device.lastSeenAt.getTime() < Date.now() - 60000)
        await prisma.authDevice.updateMany({
          where: { id: device.id, revokedAt: null },
          data: { lastSeenAt: new Date() },
        });
      token.name = current.name;
      token.email = current.email;
      token.picture = current.image;
      return token;
    },
  },
  events: {
    async signOut(message) {
      if ("token" in message && message.token?.deviceId)
        await prisma.authDevice.updateMany({
          where: { id: message.token.deviceId },
          data: { revokedAt: new Date() },
        });
    },
  },
});
