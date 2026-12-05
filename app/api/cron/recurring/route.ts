import { NextResponse } from "next/server";
import { captureException } from "@sentry/nextjs";
import { prisma } from "@/lib/prisma";
import { budgetCronAuthorized } from "@/lib/budgets/cron-auth";
import { runRecurringTransactions } from "@/lib/recurring/service";
import { runNotificationJobs } from "@/lib/notifications/jobs";
import { drainNotificationEmails } from "@/lib/notifications/service";
import { cleanupDeletedBlobs } from "@/lib/settings/blob-cleanup";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (!process.env.CRON_SECRET || process.env.CRON_SECRET.length < 32)
    return NextResponse.json({ code: "notConfigured" }, { status: 503, headers });
  if (!budgetCronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET))
    return NextResponse.json({ code: "unauthorized" }, { status: 401, headers });
  try {
    const start = Date.now();
    const recurring = await runRecurringTransactions(start + 25000);
    const notifications = await runNotificationJobs(start + 40000);
    const email = await drainNotificationEmails(start + 45000);
    const storage = await cleanupDeletedBlobs(start + 50000);
    await prisma.authRateLimit.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    return NextResponse.json({ recurring, notifications, email, storage }, { headers });
  } catch (error) {
    captureException(error);
    return NextResponse.json({ code: "jobFailed" }, { status: 503, headers });
  }
}
