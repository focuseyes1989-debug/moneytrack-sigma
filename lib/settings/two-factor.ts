import "server-only";
import speakeasy from "speakeasy";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { proofSchema } from "./validation";
import { ownerLock, requireProof, consumeSecondFactor } from "./security";
import { encryptSecret, tokenStep, recoveryCodes } from "./totp";
import { TransactionError } from "@/lib/transactions/errors";
export async function setupTwoFactor(userId: string, deviceId: string, raw: unknown) {
  const v = proofSchema.safeParse(raw);
  if (!v.success) throw new TransactionError("invalidInput");
  const secret = speakeasy.generateSecret({
    length: 32,
    name: "MoneyTrack",
    issuer: "MoneyTrack",
  });
  const encrypted = encryptSecret(secret.base32);
  await prisma.$transaction(async (tx) => {
    await ownerLock(tx, userId);
    const user = await requireProof(tx, userId, deviceId, v.data);
    if (user.totpSecret) throw new TransactionError("alreadyEnabled", 409);
    await tx.user.update({
      where: { id: userId },
      data: {
        totpPendingSecret: encrypted,
        totpPendingExpiresAt: new Date(Date.now() + 600000),
      },
    });
  });
  return {
    secret: secret.base32,
    qr: await QRCode.toDataURL(secret.otpauth_url!),
    expiresIn: 600,
  };
}
export async function enableTwoFactor(userId: string, deviceId: string, code: string) {
  const recovery = recoveryCodes();
  await prisma.$transaction(async (tx) => {
    await ownerLock(tx, userId);
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
    const device = await tx.authDevice.findFirst({
      where: {
        id: deviceId,
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
    if (
      !device ||
      user.totpSecret ||
      !user.totpPendingSecret ||
      !user.totpPendingExpiresAt ||
      user.totpPendingExpiresAt <= new Date()
    )
      throw new TransactionError("setupExpired");
    const step = tokenStep(user.totpPendingSecret, code, -1);
    if (step === null) throw new TransactionError("invalidProof", 403);
    await tx.user.update({
      where: { id: userId },
      data: {
        totpSecret: user.totpPendingSecret,
        totpPendingSecret: null,
        totpPendingExpiresAt: null,
        totpLastStep: step,
        recoveryCodeHashes: recovery.hashes,
        sessionVersion: { increment: 1 },
      },
    });
    await tx.authDevice.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.emailChange.deleteMany({ where: { userId } });
  });
  return recovery.codes;
}
export async function disableTwoFactor(userId: string, deviceId: string, raw: unknown) {
  const v = proofSchema.safeParse(raw);
  if (!v.success) throw new TransactionError("invalidInput");
  await prisma.$transaction(async (tx) => {
    await ownerLock(tx, userId);
    const user = await requireProof(tx, userId, deviceId, v.data);
    if (!user.totpSecret) throw new TransactionError("notEnabled");
    await tx.user.update({
      where: { id: userId },
      data: {
        totpSecret: null,
        totpLastStep: -1,
        totpPendingSecret: null,
        totpPendingExpiresAt: null,
        recoveryCodeHashes: [],
        sessionVersion: { increment: 1 },
      },
    });
    await tx.authDevice.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.emailChange.deleteMany({ where: { userId } });
  });
}
export async function verifySessionFactor(
  userId: string,
  deviceId: string,
  version: number,
  code: string,
) {
  await prisma.$transaction(async (tx) => {
    await ownerLock(tx, userId);
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
    const device = await tx.authDevice.findFirst({
      where: {
        id: deviceId,
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
    if (!device || user.sessionVersion !== version) throw new TransactionError("unauthorized", 401);
    if (device.mfaVerified) return;
    await consumeSecondFactor(tx, user, code);
    await tx.authDevice.update({
      where: { id: deviceId },
      data: { mfaVerified: true },
    });
  });
}
export async function rotateRecoveryCodes(userId: string, deviceId: string, raw: unknown) {
  const v = proofSchema.safeParse(raw);
  if (!v.success) throw new TransactionError("invalidInput");
  const recovery = recoveryCodes();
  await prisma.$transaction(async (tx) => {
    await ownerLock(tx, userId);
    const user = await requireProof(tx, userId, deviceId, v.data);
    if (!user.totpSecret) throw new TransactionError("notEnabled");
    await tx.user.update({
      where: { id: userId },
      data: {
        recoveryCodeHashes: recovery.hashes,
        sessionVersion: { increment: 1 },
      },
    });
    await tx.authDevice.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.emailChange.deleteMany({ where: { userId } });
  });
  return recovery.codes;
}
