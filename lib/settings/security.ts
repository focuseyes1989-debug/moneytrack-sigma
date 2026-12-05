import "server-only";
import { compare } from "bcryptjs";
import type { Prisma, User } from "@prisma/client";
import { TransactionError } from "@/lib/transactions/errors";
import { tokenStep, recoveryHash } from "./totp";
export async function ownerLock(tx: Prisma.TransactionClient, userId: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
}
export async function consumeSecondFactor(tx: Prisma.TransactionClient, user: User, code: string) {
  if (!user.totpSecret) return;
  const step = tokenStep(user.totpSecret, code, user.totpLastStep);
  if (step !== null) {
    await tx.user.update({
      where: { id: user.id },
      data: { totpLastStep: step },
    });
    return;
  }
  const digest = recoveryHash(code);
  if (user.recoveryCodeHashes.includes(digest)) {
    await tx.user.update({
      where: { id: user.id },
      data: {
        recoveryCodeHashes: user.recoveryCodeHashes.filter((h) => h !== digest),
      },
    });
    return;
  }
  throw new TransactionError("invalidProof", 403);
}
export async function requireProof(
  tx: Prisma.TransactionClient,
  userId: string,
  deviceId: string,
  input: { currentPassword: string; code: string },
) {
  const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
  const device = await tx.authDevice.findFirst({
    where: {
      id: deviceId,
      userId,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
  });
  if (!device || (user.totpSecret && !device.mfaVerified))
    throw new TransactionError("unauthorized", 401);
  if (user.passwordHash) {
    if (!(await compare(input.currentPassword, user.passwordHash)))
      throw new TransactionError("invalidProof", 403);
  } else if (device.createdAt.getTime() < Date.now() - 10 * 60000)
    throw new TransactionError("recentLoginRequired", 403);
  await consumeSecondFactor(tx, user, input.code);
  return user;
}
