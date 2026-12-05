import "server-only";
import { randomBytes, createHash } from "node:crypto";
import { hash } from "bcryptjs";
import { Resend } from "resend";
import { prisma } from "@/lib/prisma";
import { appOrigin } from "@/lib/auth/mail";
import { isAllowedEmail } from "@/lib/auth/personal-access";
import { ownerLock, requireProof } from "./security";
import {
  profileSchema,
  emailChangeSchema,
  changePasswordSchema,
  preferencesSchema,
} from "./validation";
import { TransactionError } from "@/lib/transactions/errors";
export const profileSelect = {
  name: true,
  email: true,
  image: true,
  currency: true,
  language: true,
  theme: true,
  timeZone: true,
  dateFormat: true,
  firstDayOfWeek: true,
} as const;
function input<T>(parsed: { success: true; data: T } | { success: false }) {
  if (!parsed.success) throw new TransactionError("invalidInput");
  return parsed.data;
}
export async function saveProfile(userId: string, raw: unknown) {
  const v = input(profileSchema.safeParse(raw));
  return prisma.user.update({
    where: { id: userId },
    data: v,
    select: profileSelect,
  });
}
export async function savePreferences(userId: string, raw: unknown) {
  const v = input(preferencesSchema.safeParse(raw));
  return prisma.user.update({
    where: { id: userId },
    data: { ...v, reportVersion: { increment: 1 } },
    select: profileSelect,
  });
}
export async function changePassword(userId: string, deviceId: string, raw: unknown) {
  const v = input(changePasswordSchema.safeParse(raw)),
    passwordHash = await hash(v.newPassword, 12);
  await prisma.$transaction(async (tx) => {
    await ownerLock(tx, userId);
    await requireProof(tx, userId, deviceId, v);
    await tx.user.update({
      where: { id: userId },
      data: { passwordHash, sessionVersion: { increment: 1 } },
    });
    await tx.authDevice.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.authToken.deleteMany({
      where: { userId, purpose: "RESET_PASSWORD" },
    });
    await tx.emailChange.deleteMany({ where: { userId } });
    await tx.user.update({
      where: { id: userId },
      data: { totpPendingSecret: null, totpPendingExpiresAt: null },
    });
  });
}
export async function requestEmailChange(userId: string, deviceId: string, raw: unknown) {
  const v = input(emailChangeSchema.safeParse(raw));
  if (!isAllowedEmail(v.email)) throw new TransactionError("emailUnavailable", 409);
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM)
    throw new TransactionError("mailNotConfigured", 503);
  const token = randomBytes(32).toString("hex"),
    tokenHash = createHash("sha256").update(token).digest("hex");
  await prisma.$transaction(async (tx) => {
    await ownerLock(tx, userId);
    const user = await requireProof(tx, userId, deviceId, v);
    if (
      user.email === v.email ||
      (await tx.user.findUnique({
        where: { email: v.email },
        select: { id: true },
      }))
    )
      throw new TransactionError("emailUnavailable", 409);
    await tx.emailChange.upsert({
      where: { userId },
      create: {
        userId,
        email: v.email,
        tokenHash,
        expiresAt: new Date(Date.now() + 3600000),
      },
      update: {
        email: v.email,
        tokenHash,
        expiresAt: new Date(Date.now() + 3600000),
      },
    });
  });
  const url = new URL("/verify-email-change", appOrigin());
  url.hash = new URLSearchParams({ token }).toString();
  const result = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: process.env.EMAIL_FROM,
    to: v.email,
    subject: "MoneyTrack — Confirm your new email / အီးမေးလ်အသစ် အတည်ပြုပါ",
    text: `Confirm your new email within one hour. အီးမေးလ်အသစ်ကို တစ်နာရီအတွင်း အတည်ပြုပါ။\n${url}`,
  });
  if (result.error) throw new TransactionError("mailFailed", 503);
}
export async function confirmEmailChange(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) throw new TransactionError("invalidToken");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const pending = await prisma.emailChange.findUnique({ where: { tokenHash } });
  if (!pending) throw new TransactionError("invalidToken");
  if (!isAllowedEmail(pending.email)) throw new TransactionError("invalidToken");
  await prisma.$transaction(async (tx) => {
    await ownerLock(tx, pending.userId);
    const found = await tx.emailChange.findUnique({ where: { tokenHash } });
    if (!found || found.expiresAt <= new Date()) throw new TransactionError("invalidToken");
    if (
      await tx.user.findUnique({
        where: { email: found.email },
        select: { id: true },
      })
    )
      throw new TransactionError("emailUnavailable", 409);
    await tx.user.update({
      where: { id: found.userId },
      data: {
        email: found.email,
        emailVerified: new Date(),
        sessionVersion: { increment: 1 },
        totpPendingSecret: null,
        totpPendingExpiresAt: null,
      },
    });
    await tx.authDevice.updateMany({
      where: { userId: found.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.authToken.deleteMany({ where: { userId: found.userId } });
    await tx.emailChange.delete({ where: { id: found.id } });
  });
}
