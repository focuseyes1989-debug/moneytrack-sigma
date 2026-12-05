import { transactionUser } from "@/lib/transactions/access";
import { transactionOptions } from "@/lib/queries/transactions";
import { TransactionForm } from "@/components/transactions/transaction-form";
export default async function NewTransactionPage({
  searchParams: pendingSearchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const searchParams = await pendingSearchParams;
  const user = await transactionUser(),
    options = await transactionOptions(user);
  const kind =
    searchParams.type === "INCOME" || searchParams.type === "TRANSFER"
      ? searchParams.type
      : "EXPENSE";
  return (
    <TransactionForm
      key={`new-${kind}`}
      options={options}
      userId={user.id}
      today={user.today}
      currency={user.currency}
      initialKind={kind}
    />
  );
}
