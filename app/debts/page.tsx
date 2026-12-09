import { transactionUser } from "@/lib/transactions/access";
import { listDebts } from "@/lib/debts/service";
import { listAccounts } from "@/lib/settings/accounts";
import { DebtManager } from "@/components/debts/manager";
export default async function DebtsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const type = params.type === "PAYABLE" || params.type === "RECEIVABLE" ? params.type : "ALL";
  const status = params.status === "ALL" || params.status === "SETTLED" ? params.status : "OPEN";
  const user = await transactionUser();
  const [debts, accounts] = await Promise.all([listDebts(user.id), listAccounts(user.id)]);
  return (
    <DebtManager
      key={JSON.stringify([type, status, debts])}
      initialType={type}
      initialStatus={status}
      debts={debts}
      accounts={accounts.map((a) => ({ id: a.id, name: a.name, currency: a.currency }))}
      today={user.today}
    />
  );
}
