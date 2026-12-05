import type { Currency } from "@/lib/dashboard/types";
export type CategoryRecord = {
  parentId?: string | null;
  parentName?: string;
  parentNameMy?: string;
  childCount?: number;
  id: string;
  name: string;
  nameMy: string;
  type: "INCOME" | "EXPENSE";
  icon: string | null;
  color: string | null;
  position: number;
  version: number;
  isDefault: boolean;
  isArchived: boolean;
  transactionCount: number;
  referenceCount: number;
  monthlyTotal: string;
  monthlyTotals?: { currency: Currency; amount: string }[];
};
export type CategorySuggestion = {
  name: string;
  nameMy: string;
  type: "INCOME" | "EXPENSE";
  icon: string;
  color: string;
  matches: number;
};
export type CategoryData = {
  categories: CategoryRecord[];
  suggestions: CategorySuggestion[];
  currency: Currency;
  orderVersion: number;
};
