import { listAccountLoans } from "@/lib/account-loans/service";
import { AccountLoansManager } from "@/components/account-loans/manager";
import { DebtWorkspaceTabs } from "@/components/debts/workspace";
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
  const viewAccounts = params.view === "accounts";
  const [debts, accounts, loans] = await Promise.all([
    viewAccounts ? Promise.resolve([]) : listDebts(user.id),
    listAccounts(user.id),
    viewAccounts ? listAccountLoans(user.id) : Promise.resolve([]),
  ]);
  return (
    <>
      <DebtWorkspaceTabs accounts={viewAccounts} />
      {viewAccounts ? (
        <AccountLoansManager
          key={JSON.stringify([loans, status])}
          loans={loans}
          accounts={accounts}
          today={user.today}
          initialStatus={status}
          initialNew={params.new === "1"}
        />
      ) : (
        <DebtManager
          key={JSON.stringify([type, status, debts])}
          initialType={type}
          initialStatus={status}
          debts={debts}
          accounts={accounts.map((a) => ({ id: a.id, name: a.name, currency: a.currency }))}
          today={user.today}
        />
      )}
    </>
  );
}
