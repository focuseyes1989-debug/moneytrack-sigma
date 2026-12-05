import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Resend } from "resend";
import { prisma } from "@/lib/prisma";
import { appOrigin } from "@/lib/auth/mail";
import { isAllowedEmail } from "@/lib/auth/personal-access";
import { budgetAtThreshold, notificationNeedsReview } from "@/lib/budget";
import { dashboardPeriod, formatMoney } from "@/lib/dashboard/math";
import { getBudgetSnapshot } from "@/lib/queries/budgets";
import type { BudgetStatus } from "./types";

const mailSchema = z.object({
  from: z.string(),
  to: z.string().email(),
  subject: z.string(),
  text: z.string(),
});
async function queueNotification(
  user: { id: string; email: string; language: "my" | "en" },
  budget: BudgetStatus,
  now: Date,
) {
  if (!isAllowedEmail(user.email)) return;
  const english = `Your ${budget.name} budget for ${budget.startDate} to ${budget.endDate} (end exclusive) has used ${budget.percent}%. Spent: ${formatMoney(budget.spent, budget.currency, "en")}. Available budget including rollover: ${formatMoney(budget.limit, budget.currency, "en")}.`;
  const burmese = `${budget.nameMy} ဘတ်ဂျက် (${budget.startDate} မှ ${budget.endDate} မတိုင်မီ) ကို ${budget.percent}% သုံးပြီးပါပြီ။ သုံးပြီးငွေ: ${formatMoney(budget.spent, budget.currency, "my")}။ Rollover ပါဝင်သော ဘတ်ဂျက်: ${formatMoney(budget.limit, budget.currency, "my")}။`;
  const text = `${user.language === "my" ? `${burmese}\n\n${english}` : `${english}\n\n${burmese}`}\n\nAs of ${now.toISOString()}\n${new URL("/budgets", appOrigin())}`;
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
    const preferences = await tx.user.findUnique({
      where: { id: user.id },
      select: { emailNotifications: true, budgetEmails: true },
    });
    if (!preferences?.emailNotifications || !preferences.budgetEmails) return;
    const current = await tx.budget.findFirst({
      where: {
        id: budget.id,
        userId: user.id,
        isArchived: false,
        emailAlerts: true,
        version: budget.version,
      },
    });
    if (!current) return;
    await tx.budgetNotification.upsert({
      where: { budgetId: budget.id },
      update: {},
      create: {
        userId: user.id,
        budgetId: budget.id,
        payload: {
          from: process.env.EMAIL_FROM!,
          to: user.email,
          subject: "MoneyTrack — Budget over 90% / ဘတ်ဂျက် ၉၀% ကျော်နေပါပြီ",
          text,
        },
      },
    });
  });
}
async function claimNotification(id: string, now: Date) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "BudgetNotification" WHERE id = ${id} FOR UPDATE`;
    const row = await tx.budgetNotification.findUnique({ where: { id } });
    if (
      !row ||
      row.sentAt ||
      row.cancelledAt ||
      row.needsReview ||
      row.nextAttemptAt > now ||
      (row.leaseUntil && row.leaseUntil > now)
    )
      return null;
    const preferences = await tx.user.findUnique({
      where: { id: row.userId },
      select: { emailNotifications: true, budgetEmails: true, emailVerified: true, email: true },
    });
    if (
      !preferences?.emailNotifications ||
      !isAllowedEmail(preferences.email) ||
      !preferences.budgetEmails ||
      !preferences.emailVerified
    ) {
      await tx.budgetNotification.update({ where: { id }, data: { cancelledAt: now } });
      return null;
    }
    if (notificationNeedsReview(row.firstAttemptAt, row.attempts, now)) {
      await tx.budgetNotification.update({
        where: { id },
        data: { needsReview: true, leaseUntil: null, leaseToken: null },
      });
      return null;
    }
    return tx.budgetNotification.update({
      where: { id },
      data: {
        firstAttemptAt: row.firstAttemptAt ?? now,
        attempts: { increment: 1 },
        leaseUntil: new Date(now.getTime() + 5 * 60000),
        leaseToken: randomUUID(),
      },
    });
  });
}
export async function runBudgetCron(now = new Date()) {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM)
    throw new Error("Budget email is not configured");
  appOrigin();
  const deadline = Date.now() + 45000;
  const checkpoint = await prisma.budgetCronState.upsert({
    where: { id: "budget-alerts" },
    create: { id: "budget-alerts" },
    update: {},
  });
  const fetchUsers = (cursor: string | null) =>
    prisma.user.findMany({
      where: {
        ...(cursor ? { id: { gt: cursor } } : {}),
        emailNotifications: true,
        budgetEmails: true,
        email: { not: null },
        emailVerified: { not: null },
        budgets: { some: { isArchived: false } },
      },
      select: { id: true, email: true, language: true, timeZone: true },
      orderBy: { id: "asc" },
      take: 20,
    });
  let users = await fetchUsers(checkpoint.cursor);
  if (!users.length && checkpoint.cursor) users = await fetchUsers(null);
  let scanned = 0;
  for (const user of users) {
    if (Date.now() >= deadline) break;
    const { today, timeZone } = dashboardPeriod(now, user.timeZone);
    const snapshot = await getBudgetSnapshot(user.id, timeZone, now.toISOString());
    const recent = new Date(`${today}T12:00:00Z`);
    recent.setUTCDate(recent.getUTCDate() - 2);
    const recentDate = recent.toISOString().slice(0, 10);
    for (const budget of snapshot.rows)
      if (
        !budget.isArchived &&
        budget.emailAlerts &&
        budget.startDate <= today &&
        budget.endDate >= recentDate &&
        budgetAtThreshold(budget.spent, budget.limit, 90, true)
      ) {
        await queueNotification({ ...user, email: user.email! }, budget, now);
      }
    scanned++;
    await prisma.budgetCronState.update({
      where: { id: "budget-alerts" },
      data: { cursor: user.id },
    });
  }
  if (scanned === users.length) {
    const last = users.at(-1)?.id;
    const more = last
      ? await prisma.user.findFirst({
          where: {
            id: { gt: last },
            email: { not: null },
            emailVerified: { not: null },
            budgets: { some: { isArchived: false } },
          },
          select: { id: true },
        })
      : null;
    if (!more)
      await prisma.budgetCronState.update({
        where: { id: "budget-alerts" },
        data: { cursor: null },
      });
  }
  const pending = await prisma.budgetNotification.findMany({
    where: {
      sentAt: null,
      cancelledAt: null,
      needsReview: false,
      nextAttemptAt: { lte: now },
      OR: [{ leaseUntil: null }, { leaseUntil: { lte: now } }],
    },
    select: { id: true },
    orderBy: { createdAt: "asc" },
    take: 25,
  });
  let sent = 0,
    failed = 0;
  for (const candidate of pending) {
    if (Date.now() >= deadline) break;
    const row = await claimNotification(candidate.id, new Date());
    if (!row) continue;
    try {
      const payload = mailSchema.parse(row.payload);
      const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send(payload, {
        idempotencyKey: `budget-90/${row.budgetId}`,
      });
      if (error) throw new Error("Email failed");
      await prisma.budgetNotification.updateMany({
        where: { id: row.id, leaseToken: row.leaseToken },
        data: { sentAt: new Date(), leaseUntil: null, leaseToken: null },
      });
      sent++;
    } catch {
      failed++;
      await prisma.budgetNotification.updateMany({
        where: { id: row.id, leaseToken: row.leaseToken },
        data: {
          leaseUntil: null,
          leaseToken: null,
          nextAttemptAt: new Date(Date.now() + Math.min(240, 5 * 2 ** (row.attempts - 1)) * 60000),
          needsReview: notificationNeedsReview(row.firstAttemptAt, row.attempts, new Date()),
        },
      });
    }
  }
  return {
    scanned,
    sent,
    failed,
    needsReview: await prisma.budgetNotification.count({
      where: { needsReview: true, sentAt: null },
    }),
  };
}
