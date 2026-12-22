import type { Currency } from "@/lib/dashboard/types";
export type ReportCategory = {
  id: string;
  name: string;
  nameMy: string;
  icon: string | null;
  color: string | null;
  amount: string;
  percent: string;
  count: number;
  average: string;
  previousAmount: string;
};
export type ReportAccount = {
  id: string;
  name: string;
  income: string;
  expense: string;
  net: string;
  count: number;
};
export type ReportTransaction = {
  id: string;
  type: "INCOME" | "EXPENSE";
  amount: string;
  date: string;
  category: string;
  categoryMy: string;
  account: string;
  note: string;
};
export type Comparison = { previous: string; change: string | null };
export type ReportData = {
  accountLoans?: {
    type: "LOAN" | "REPAYMENT";
    currency: Currency;
    amount: string;
    count: number;
  }[];
  range: {
    from: string;
    to: string;
    previousFrom: string;
    previousTo: string;
    days: number;
    preset: string;
    timeZone: string;
    currency: Currency;
  };
  generatedAt: string;
  summary: {
    income: string;
    expense: string;
    net: string;
    averageDaily: string;
    count: number;
    topCategory: ReportCategory | null;
    biggestExpense: ReportTransaction | null;
  };
  comparison: {
    income: Comparison;
    expense: Comparison;
    net: Comparison;
    averageDaily: Comparison;
    topCategory: Comparison;
    biggestExpense: Comparison;
  };
  categories: ReportCategory[];
  categoryGroups?: ReportCategory[];
  accounts: ReportAccount[];
  transactions: ReportTransaction[];
  monthly: { month: string; income: string; expense: string }[];
  daily: { date: string; expense: string }[];
  categoryTrends: { month: string; values: Record<string, string> }[];
};
