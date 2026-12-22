import { restoreDateRange } from "@/lib/restore-date-range";
import { reportCurrencies } from "@/lib/currency-selection";
import { reportUser, getReportData } from "@/lib/queries/reports";
import { TransactionError } from "@/lib/transactions/errors";
import { ReportsView } from "@/components/reports/reports-view";
import { ReportErrorMessage } from "@/components/reports/report-error";
import { getDebtPaymentTotals } from "@/lib/queries/debt-payment-totals";
import { getAccountLoanTotals } from "@/lib/queries/account-loan-totals";
export default async function ReportsPage({
  searchParams: pendingSearchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const searchParams = await pendingSearchParams;
  const user = await reportUser();
  await restoreDateRange(user.id, "/reports", searchParams);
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
  const [debtPayments, accountLoans] = await Promise.all([
    getDebtPaymentTotals(user.id, reports[0].range.from, reports[0].range.to, currencies),
    getAccountLoanTotals(user.id, reports[0].range.from, reports[0].range.to, currencies),
  ]);
  return (
    <ReportsView
      userId={user.id}
      key={JSON.stringify(reports.map((report) => report.range))}
      reports={reports}
      debtPayments={debtPayments}
      accountLoans={accountLoans}
      today={user.today}
      filterCurrency={typeof searchParams.currency === "string" ? searchParams.currency : "all"}
    />
  );
}
