import { settingsRoute, readJson } from "@/lib/settings/http";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { TransactionError } from "@/lib/transactions/errors";
import { ownerLock } from "@/lib/settings/security";
export async function GET(request: Request) {
  return settingsRoute(request, async (user, deviceId) => {
    const [devices, security] = await Promise.all([
      prisma.authDevice.findMany({
        where: {
          userId: user.id,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        select: {
          id: true,
          label: true,
          createdAt: true,
          lastSeenAt: true,
          expiresAt: true,
        },
        orderBy: { lastSeenAt: "desc" },
        take: 50,
      }),
      prisma.user.findUniqueOrThrow({
        where: { id: user.id },
        select: {
          totpSecret: true,
          passwordHash: true,
          recoveryCodeHashes: true,
        },
      }),
    ]);
    return Response.json({
      devices,
      currentDeviceId: deviceId,
      twoFactorEnabled: !!security.totpSecret,
      hasPassword: !!security.passwordHash,
      recoveryCodesRemaining: security.recoveryCodeHashes.length,
    });
  });
}
export async function DELETE(request: Request) {
  return settingsRoute(request, async (user, deviceId) => {
    const v = z
      .object({
        id: z.string().uuid().optional(),
        others: z.boolean().optional(),
      })
      .refine((v) => v.id || v.others)
      .safeParse(await readJson(request));
    if (!v.success) throw new TransactionError("invalidInput");
    await prisma.$transaction(async (tx) => {
      await ownerLock(tx, user.id);
      await tx.authDevice.updateMany({
        where: {
          userId: user.id,
          revokedAt: null,
          ...(v.data.others ? { id: { not: deviceId } } : { id: v.data.id }),
        },
        data: { revokedAt: new Date() },
      });
    });
    return Response.json({ ok: true });
  });
}
