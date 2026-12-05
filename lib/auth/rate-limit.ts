import "server-only";
import { prisma } from "@/lib/prisma";
import { hashToken } from "./crypto";

export async function allowAttempt(scope: string, identifier: string, limit = 5): Promise<boolean> {
  const windowMs = 15 * 60_000;
  const bucket = Math.floor(Date.now() / windowMs);
  const key = hashToken(`${scope}:${identifier}:${bucket}`);
  const result = await prisma.authRateLimit.upsert({
    where: { key },
    create: { key, count: 1, expiresAt: new Date((bucket + 1) * windowMs) },
    update: { count: { increment: 1 } },
    select: { count: true },
  });
  return result.count <= limit;
}
