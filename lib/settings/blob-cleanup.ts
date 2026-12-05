import "server-only";
import { del } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
export async function cleanupDeletedBlobs(deadline: number) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return { deleted: 0 };
  const pending = await prisma.blobDeletion.findMany({
    where: { completedAt: null },
    orderBy: [{ attempts: "asc" }, { createdAt: "asc" }],
    take: 20,
  });
  let deleted = 0;
  for (const row of pending) {
    if (Date.now() >= deadline) break;
    try {
      await del(row.pathname);
      await prisma.blobDeletion.update({
        where: { pathname: row.pathname },
        data: { completedAt: new Date(), attempts: { increment: 1 } },
      });
      deleted++;
    } catch {
      await prisma.blobDeletion.update({
        where: { pathname: row.pathname },
        data: { attempts: { increment: 1 } },
      });
    }
  }
  await prisma.blobDeletion.deleteMany({
    where: { completedAt: { lt: new Date(Date.now() - 7 * 86400000) } },
  });
  return { deleted };
}
