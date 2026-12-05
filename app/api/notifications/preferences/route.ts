import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { transactionRoute, readJson } from "@/lib/transactions/http";
import { TransactionError } from "@/lib/transactions/errors";
import { preferencesSchema } from "@/lib/recurring/validation";
import { preferencesSelect } from "@/lib/notifications/service";
import { revalidatePath } from "next/cache";
export async function GET(request: Request) {
  return transactionRoute(request, async (user) =>
    NextResponse.json(
      await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: preferencesSelect }),
    ),
  );
}
export async function PATCH(request: Request) {
  return transactionRoute(request, async (user) => {
    const parsed = preferencesSchema.safeParse(await readJson(request));
    if (!parsed.success) throw new TransactionError("invalidInput");
    const v = parsed.data;
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
      await tx.user.update({ where: { id: user.id }, data: v });
      for (const [kind, enabled] of [
        ["BUDGET_WARNING", v.budgetInApp],
        ["RECURRING_CREATED", v.recurringInApp],
        ["WEEKLY_SUMMARY", v.summaryInApp],
        ["MONTHLY_SUMMARY", v.summaryInApp],
      ] as const)
        await tx.notification.updateMany({
          where: { userId: user.id, kind },
          data: { inApp: enabled },
        });
      await tx.notification.updateMany({
        where: {
          userId: user.id,
          emailSentAt: null,
          emailCancelledAt: null,
          ...(!v.emailNotifications
            ? {}
            : {
                kind: {
                  in: [
                    ...(!v.recurringEmails ? ["RECURRING_CREATED" as const] : []),
                    ...(!v.summaryEmails
                      ? ["WEEKLY_SUMMARY" as const, "MONTHLY_SUMMARY" as const]
                      : []),
                  ],
                },
              }),
        },
        data: { emailCancelledAt: new Date() },
      });
      if (!v.emailNotifications || !v.budgetEmails)
        await tx.budgetNotification.updateMany({
          where: { userId: user.id, sentAt: null, cancelledAt: null },
          data: { cancelledAt: new Date() },
        });
    });
    revalidatePath("/dashboard");
    return NextResponse.json({ ok: true });
  });
}
