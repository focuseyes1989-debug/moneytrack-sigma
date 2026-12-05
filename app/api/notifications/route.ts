import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { transactionRoute, readJson } from "@/lib/transactions/http";
import { TransactionError } from "@/lib/transactions/errors";
import { notificationSelect } from "@/lib/notifications/service";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  return transactionRoute(request, async (user) => {
    const [items, unread] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: user.id, inApp: true },
        select: notificationSelect,
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.notification.count({ where: { userId: user.id, readAt: null, inApp: true } }),
    ]);
    return NextResponse.json({ items, unread });
  });
}
export async function PATCH(request: Request) {
  return transactionRoute(request, async (user) => {
    const v = z
      .object({ id: z.string().min(1).max(100).optional(), all: z.boolean().optional() })
      .refine((v) => v.id || v.all)
      .safeParse(await readJson(request));
    if (!v.success) throw new TransactionError("invalidInput");
    await prisma.notification.updateMany({
      where: { userId: user.id, readAt: null, ...(v.data.all ? {} : { id: v.data.id }) },
      data: { readAt: new Date() },
    });
    return NextResponse.json({ ok: true });
  });
}
