import { reportCurrencies } from "@/lib/currency-selection";
import { reportUser, getReportData } from "@/lib/queries/reports";
import { TransactionError } from "@/lib/transactions/errors";
import { ReportsView } from "@/components/reports/reports-view";
import { ReportErrorMessage } from "@/components/reports/report-error";
export default async function ReportsPage({
  searchParams: pendingSearchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const searchParams = await pendingSearchParams;
  const user = await reportUser();
  const currencies = reportCurrencies(searchParams.currency, user.currency);
  let reports;
  try {
    reports = await Promise.all(
      currencies.map((currency) => getReportData(user, { ...searchParams, currency })),
    );
  } catch (error) {
    if (error instanceof TransactionError && error.code === "invalidRange")
      return <ReportErrorMessage code="invalidRange" />;
    throw error;
  }
  return (
    <ReportsView
      key={JSON.stringify(reports.map((report) => report.range))}
      reports={reports}
      today={user.today}
      filterCurrency={typeof searchParams.currency === "string" ? searchParams.currency : "all"}
    />
  );
}
