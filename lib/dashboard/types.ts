export type Currency = "MMK" | "USD" | "THB";
export type Language = "my" | "en";
export type CategoryLabel = {
  name: string;
  nameMy: string;
  icon: string | null;
  color: string | null;
};
export type DashboardContext = {
  userId: string;
  accountId?: string;
  shop?: string;
  shopAccountIds?: string[];
  name: string;
  currency: Currency;
  language: Language;
  timeZone: string;
  now: Date;
  today: string;
  monthStart: Date;
  trendStart: Date;
  months: string[];
};
export type SummaryData = {
  income: string;
  expense: string;
  balance: string;
  currentBalance: string;
  savingsRate: string | null;
  count: number;
};
export type TrendPoint = { month: string; income: string; expense: string };
export type ExpenseSlice = CategoryLabel & { id: string; amount: string };
export type RecentTransaction = {
  id: string;
  amount: string;
  currency: Currency;
  type: "INCOME" | "EXPENSE";
  note: string | null;
  date: string;
  account: string;
  category: CategoryLabel;
  isTransfer: boolean;
  debtId?: string;
  debtKind?: "PAYABLE" | "RECEIVABLE";
  loanId?: string;
  loanKind?: "ACCOUNT_LOAN" | "ACCOUNT_REPAYMENT";
};
export type BudgetProgress = CategoryLabel & {
  id: string;
  amount: string;
  spent: string;
  percent: string;
  startDate: string;
  endDate: string;
};
export type ActionOptions = {
  accounts: { id: string; name: string; currency: Currency; shop?: string }[];
  categories: (CategoryLabel & {
    id: string;
    parentId?: string | null;
    shortName?: string;
    shortNameMy?: string;
    type: "INCOME" | "EXPENSE";
  })[];
};
