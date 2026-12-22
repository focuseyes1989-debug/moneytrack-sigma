import { transactionRoute } from "@/lib/transactions/http";
import { reportUser, getReportData } from "@/lib/queries/reports";
import { reportFilterSchema } from "@/lib/reports/range";
import { TransactionError } from "@/lib/transactions/errors";
import { allowAttempt } from "@/lib/auth/rate-limit";
import { getAccountLoanTotals } from "@/lib/queries/account-loan-totals";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET(request: Request) {
  return transactionRoute(request, async () => {
    const user = await reportUser();
    const parsed = reportFilterSchema.safeParse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    if (!parsed.success) throw new TransactionError("invalidRange");
    const filter = parsed.data;
    if (filter.format !== "json" && !(await allowAttempt("report-export", user.id, 20)))
      throw new TransactionError("tooManyRequests", 429);
    const base = await getReportData(user, filter);
    const report = {
      ...base,
      accountLoans: await getAccountLoanTotals(user.id, base.range.from, base.range.to, [
        base.range.currency,
      ]),
    };
    const language = filter.language ?? user.language;
    if (filter.format === "json") return Response.json(report);
    const filename = `moneytrack-${report.range.from}-${report.range.to}-${report.range.currency}.${filter.format}`;
    const headers = {
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    };
    if (filter.format === "csv") {
      const { exportReportCsv } = await import("@/lib/reports/export-tables");
      return new Response(exportReportCsv(report, language), {
        headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" },
      });
    }
    if (filter.format === "xlsx") {
      const { exportReportXlsx } = await import("@/lib/reports/export-xlsx");
      return new Response(new Uint8Array(exportReportXlsx(report, language)), {
        headers: {
          ...headers,
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        },
      });
    }
    const { exportReportPdf } = await import("@/lib/reports/export-pdf");
    return new Response(new Uint8Array(await exportReportPdf(report, language)), {
      headers: { ...headers, "Content-Type": "application/pdf" },
    });
  });
}
