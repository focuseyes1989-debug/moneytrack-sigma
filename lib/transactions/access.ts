import "server-only";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { dashboardPeriod } from "@/lib/dashboard/math";
import { TransactionError } from "./errors";
export async function transactionUser() {
  const session = await auth();
  if (!session?.user) throw new TransactionError("unauthorized", 401);
  if (!session.user.mfaVerified) throw new TransactionError("twoFactorRequired", 403);
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, currency: true, language: true, timeZone: true },
  });
  if (!user) throw new TransactionError("unauthorized", 401);
  return { ...user, ...dashboardPeriod(new Date(), user.timeZone) };
}
export type TransactionUser = Awaited<ReturnType<typeof transactionUser>>;
