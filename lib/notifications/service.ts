import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma, type NotificationKind } from "@prisma/client";
import { Resend } from "resend";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { appOrigin } from "@/lib/auth/mail";
import { isAllowedEmail } from "@/lib/auth/personal-access";
import { notificationNeedsReview } from "@/lib/budget";

export const preferencesSelect = {
  emailNotifications: true,
  recurringEmails: true,
  summaryEmails: true,
  budgetEmails: true,
  budgetInApp: true,
  recurringInApp: true,
  summaryInApp: true,
} as const;
export const notificationSelect = {
  id: true,
  kind: true,
  title: true,
  titleMy: true,
  body: true,
  bodyMy: true,
  href: true,
  readAt: true,
  createdAt: true,
} as const;
export async function enqueueNotification(
  tx: Prisma.TransactionClient,
  userId: string,
  input: {
    kind: NotificationKind;
    dedupeKey: string;
    title: string;
    titleMy: string;
    body: string;
    bodyMy: string;
    href: string;
  },
) {
  const user = await tx.user.findUniqueOrThrow({
    where: { id: userId },
    select: { ...preferencesSelect, email: true, emailVerified: true, language: true },
  });
  const enabled =
    user.emailNotifications &&
    (input.kind === "RECURRING_CREATED"
      ? user.recurringEmails
      : input.kind === "BUDGET_WARNING"
        ? false
        : user.summaryEmails);
  let emailPayload: Prisma.InputJsonValue | undefined;
  if (
    enabled &&
    user.email &&
    isAllowedEmail(user.email) &&
    user.emailVerified &&
    process.env.RESEND_API_KEY &&
    process.env.EMAIL_FROM
  ) {
    emailPayload = {
      from: process.env.EMAIL_FROM,
      to: user.email,
      subject: user.language === "my" ? input.titleMy : input.title,
      text: `${user.language === "my" ? input.bodyMy : input.body}\n\n${new URL(input.href, appOrigin())}`,
    };
  }
  const inApp =
    input.kind === "BUDGET_WARNING"
      ? user.budgetInApp
      : input.kind === "RECURRING_CREATED"
        ? user.recurringInApp
        : user.summaryInApp;
  await tx.notification.upsert({
    where: { dedupeKey: input.dedupeKey },
    update: {},
    create: { ...input, userId, emailPayload, inApp },
  });
}
const payloadSchema = z.object({
  from: z.string(),
  to: z.string().email(),
  subject: z.string(),
  text: z.string(),
});
export async function drainNotificationEmails(deadline: number) {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return { sent: 0, failed: 0 };
  const pending = await prisma.notification.findMany({
    where: {
      emailPayload: { not: Prisma.DbNull },
      emailSentAt: null,
      emailCancelledAt: null,
      emailNeedsReview: false,
      emailNextAttemptAt: { lte: new Date() },
      OR: [{ emailLeaseUntil: null }, { emailLeaseUntil: { lte: new Date() } }],
    },
    select: { id: true, userId: true },
    orderBy: { createdAt: "asc" },
    take: 25,
  });
  let sent = 0,
    failed = 0;
  for (const candidate of pending) {
    if (Date.now() >= deadline) break;
    const row = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${candidate.userId} FOR UPDATE`;
      const current = await tx.notification.findUniqueOrThrow({ where: { id: candidate.id } });
      const user = await tx.user.findUniqueOrThrow({ where: { id: candidate.userId } });
      const now = new Date();
      if (
        current.emailSentAt ||
        current.emailCancelledAt ||
        current.emailNeedsReview ||
        current.emailNextAttemptAt > now ||
        (current.emailLeaseUntil && current.emailLeaseUntil > now)
      )
        return null;
      const enabled =
        isAllowedEmail(user.email) &&
        user.emailNotifications &&
        user.emailVerified &&
        (current.kind === "RECURRING_CREATED" ? user.recurringEmails : user.summaryEmails);
      if (!enabled) {
        await tx.notification.update({
          where: { id: current.id },
          data: { emailCancelledAt: now },
        });
        return null;
      }
      if (notificationNeedsReview(current.emailFirstAttemptAt, current.emailAttempts, now)) {
        await tx.notification.update({
          where: { id: current.id },
          data: { emailNeedsReview: true },
        });
        return null;
      }
      return tx.notification.update({
        where: { id: current.id },
        data: {
          emailAttempts: { increment: 1 },
          emailFirstAttemptAt: current.emailFirstAttemptAt ?? now,
          emailLeaseUntil: new Date(Date.now() + 300000),
          emailLeaseToken: randomUUID(),
        },
      });
    });
    if (!row) continue;
    try {
      const payload = payloadSchema.parse(row.emailPayload);
      const result = await new Resend(process.env.RESEND_API_KEY).emails.send(payload, {
        idempotencyKey: `notification/${row.id}`,
      });
      if (result.error) throw new Error("Delivery failed");
      await prisma.notification.updateMany({
        where: { id: row.id, emailLeaseToken: row.emailLeaseToken },
        data: { emailSentAt: new Date(), emailLeaseUntil: null, emailLeaseToken: null },
      });
      sent++;
    } catch {
      failed++;
      await prisma.notification.updateMany({
        where: { id: row.id, emailLeaseToken: row.emailLeaseToken },
        data: {
          emailLeaseUntil: null,
          emailLeaseToken: null,
          emailNextAttemptAt: new Date(
            Date.now() + Math.min(240, 5 * 2 ** (row.emailAttempts - 1)) * 60000,
          ),
          emailNeedsReview: notificationNeedsReview(
            row.emailFirstAttemptAt,
            row.emailAttempts,
            new Date(),
          ),
        },
      });
    }
  }
  return { sent, failed };
}
