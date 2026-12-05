import { budgetCronAuthorized } from "@/lib/budgets/cron-auth";
import { captureException } from "@sentry/nextjs";
import { runBudgetCron } from "@/lib/budgets/notifications";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32)
    return Response.json({ code: "cronNotConfigured" }, { status: 503 });
  if (!budgetCronAuthorized(request.headers.get("authorization"), secret))
    return Response.json({ code: "unauthorized" }, { status: 401 });
  try {
    return Response.json(await runBudgetCron(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    captureException(error);
    return Response.json({ code: "budgetCronFailed" }, { status: 503 });
  }
}
