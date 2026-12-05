import "server-only";
import { AuthTokenPurpose, Prisma } from "@prisma/client";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { hashToken, newToken } from "./crypto";
import { sendAuthMail } from "./mail";
import { onboardUser } from "./onboard";
import { isAllowedEmail } from "./personal-access";
import type { z } from "zod";
import type { registerSchema } from "./validation";

export class InvalidTokenError extends Error {}

async function emailToken(
  user: { id: string; email: string | null; language: "my" | "en" },
  purpose: AuthTokenPurpose,
) {
  if (!user.email) return;
  const { token, tokenHash, expiresAt } = newToken(purpose === "VERIFY_EMAIL" ? 1440 : 60);
  await prisma.authToken.upsert({
    where: { userId_purpose: { userId: user.id, purpose } },
    create: { userId: user.id, purpose, tokenHash, expiresAt },
    update: { tokenHash, expiresAt },
  });
  try {
    await sendAuthMail(user.email, token, purpose, user.language);
  } catch {
    // Never log bearer tokens, email addresses or provider errors containing PII.
    // Return the same public response for existing and unknown users.
    console.error("MoneyTrack auth email delivery failed; check mail service configuration.");
  }
}

export async function registerUser(input: z.infer<typeof registerSchema>) {
  // Equal-cost hash for new and existing users; never overwrite existing credentials.
  const passwordHash = await hash(input.password, 12);
  // Preserve the same public response without creating or emailing other accounts.
  if (!isAllowedEmail(input.email)) return;
  let user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) {
    try {
      user = await prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            email: input.email,
            name: input.name,
            passwordHash,
            language: input.language,
          },
        });
        await onboardUser(tx, created.id);
        return created;
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002")
        throw error;
      user = await prisma.user.findUnique({ where: { email: input.email } });
    }
  }
  if (user && !user.emailVerified) await emailToken(user, "VERIFY_EMAIL");
}

export async function requestEmail(email: string, purpose: AuthTokenPurpose) {
  if (!isAllowedEmail(email)) return;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return;
  if (purpose === "VERIFY_EMAIL" && user.emailVerified) return;
  if (purpose === "RESET_PASSWORD" && (!user.passwordHash || !user.emailVerified)) return;
  await emailToken(user, purpose);
}

async function consumeToken(
  tx: Prisma.TransactionClient,
  token: string,
  purpose: AuthTokenPurpose,
) {
  const tokenHash = hashToken(token);
  const found = await tx.authToken.findUnique({ where: { tokenHash } });
  if (!found || found.purpose !== purpose || found.expiresAt <= new Date())
    throw new InvalidTokenError();
  const removed = await tx.authToken.deleteMany({
    where: {
      id: found.id,
      tokenHash,
      purpose,
      expiresAt: { gt: new Date() },
    },
  });
  if (removed.count !== 1) throw new InvalidTokenError();
  return found.userId;
}

export async function verifyEmail(token: string) {
  await prisma.$transaction(async (tx) => {
    const id = await consumeToken(tx, token, "VERIFY_EMAIL");
    await tx.user.update({ where: { id }, data: { emailVerified: new Date() } });
  });
}

export async function resetPassword(token: string, password: string) {
  const passwordHash = await hash(password, 12);
  await prisma.$transaction(async (tx) => {
    const id = await consumeToken(tx, token, "RESET_PASSWORD");
    await tx.user.update({
      where: { id },
      data: {
        passwordHash,
        sessionVersion: { increment: 1 },
        totpPendingSecret: null,
        totpPendingExpiresAt: null,
      },
    });
    await tx.authToken.deleteMany({ where: { userId: id, purpose: "RESET_PASSWORD" } });
    await tx.emailChange.deleteMany({ where: { userId: id } });
    await tx.authDevice.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  });
}
