import { restoreDateRange } from "@/lib/restore-date-range";
import { transactionUser } from "@/lib/transactions/access";
import { listTransactions, transactionOptions } from "@/lib/queries/transactions";
import { TransactionError } from "@/lib/transactions/errors";
import { TransactionList } from "@/components/transactions/transaction-list";
import { QueryError } from "@/components/transactions/query-error";
export default async function TransactionsPage({
  searchParams: pendingSearchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const searchParams = await pendingSearchParams;
  const user = await transactionUser();
  await restoreDateRange(user.id, "/transactions", searchParams);
  let result;
  try {
    result = await Promise.all([
      listTransactions(user, searchParams),
      transactionOptions(user, true),
    ]);
  } catch (error) {
    if (error instanceof TransactionError && error.code === "invalidFilters")
      return <QueryError code={error.code} />;
    throw error;
  }
  const [data, options] = result;
  return (
    <TransactionList
      userId={user.id}
      key={JSON.stringify(data.filters)}
      data={data}
      options={options}
      timeZone={user.timeZone}
    />
  );
}
