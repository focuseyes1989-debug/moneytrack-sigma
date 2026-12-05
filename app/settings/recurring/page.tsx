import { transactionUser } from "@/lib/transactions/access";
import { transactionOptions } from "@/lib/queries/transactions";
import { listRules } from "@/lib/queries/recurring";
import { RecurringManager } from "@/components/recurring/manager";
export default async function RecurringPage() {
  const user = await transactionUser();
  const [rules, options] = await Promise.all([listRules(user.id), transactionOptions(user)]);
  return (
    <RecurringManager
      rules={rules}
      options={options}
      today={user.today}
      timeZone={user.timeZone}
      currency={user.currency}
    />
  );
}
