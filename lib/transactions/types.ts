import type { Currency, CategoryLabel } from "@/lib/dashboard/types";
export type TransactionRow = {
  id: string;
  version: number;
  kind: "INCOME" | "EXPENSE" | "TRANSFER";
  type: "INCOME" | "EXPENSE";
  amount: string;
  currency: Currency;
  date: string;
  localDate: string;
  note: string;
  accountId: string;
  accountName: string;
  categoryId: string;
  category: CategoryLabel;
  tags: string[];
  attachmentId: string | null;
  transferGroupId: string | null;
};
export type TransactionDetail = TransactionRow & {
  exchangeRate?: string;
  exchangeRateInverse?: boolean;
  toAccountId: string;
  requestKey: string;
  recurring: boolean;
  frequency: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
};
export type TransactionListRow = Omit<TransactionRow, "kind"> & {
  kind:
    | TransactionRow["kind"]
    | "DEBT_PAYMENT"
    | "DEBT_COLLECTION"
    | "ACCOUNT_LOAN"
    | "ACCOUNT_REPAYMENT";
  debtId?: string;
  loanId?: string;
};
