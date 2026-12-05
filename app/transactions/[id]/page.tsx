import { notFound } from "next/navigation";
import { transactionUser } from "@/lib/transactions/access";
import { getTransaction, transactionOptions } from "@/lib/queries/transactions";
import { TransactionError } from "@/lib/transactions/errors";
import { TransactionForm } from "@/components/transactions/transaction-form";
export default async function TransactionPage({
  params: pendingParams,
  searchParams: pendingSearchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const params = await pendingParams;
  const searchParams = await pendingSearchParams;
  const user = await transactionUser();
  let result;
  try {
    result = await Promise.all([getTransaction(user, params.id), transactionOptions(user)]);
  } catch (error) {
    if (error instanceof TransactionError && error.status === 404) notFound();
    throw error;
  }
  const [detail, options] = result;
  return (
    <TransactionForm
      key={`${detail.id}-${detail.version}`}
      options={options}
      detail={detail}
      userId={user.id}
      today={user.today}
      currency={user.currency}
      saved={searchParams.saved === "1"}
    />
  );
}
