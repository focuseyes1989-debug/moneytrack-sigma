"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ArrowLeftRight,
  ChartNoAxesColumn,
  ChartPie,
  LayoutDashboard,
  Plus,
  HandCoins,
  Tags,
} from "lucide-react";
import { useDashboardLanguage } from "./messages";
import { useTransactionLanguage } from "@/components/transactions/messages";
import { useCategoryLanguage } from "@/components/categories/messages";
import { useBudgetLanguage } from "@/components/budgets/messages";
import { useReportLanguage } from "@/components/reports/language";
import { useLanguage } from "@/components/auth/language";
import { useMobileKeyboard } from "./use-mobile-keyboard";

import { transactionsNavigationHref } from "@/lib/account-navigation";

export function MobileNavigation({
  onAdd,
  ready,
  addLabel,
}: {
  onAdd: () => void;
  ready: boolean;
  addLabel?: string;
}) {
  useMobileKeyboard();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { d } = useDashboardLanguage();
  const { t } = useTransactionLanguage();
  const { t: categories } = useCategoryLanguage();
  const { t: budgets } = useBudgetLanguage();
  const { t: reports } = useReportLanguage();
  const { language } = useLanguage();
  const items = [
    { href: "/dashboard", label: d("overview"), icon: LayoutDashboard },
    { href: "/transactions", label: t("transactions"), icon: ArrowLeftRight },
    { href: "/categories", label: categories("title"), icon: Tags },
    { href: "/budgets", label: budgets("title"), icon: ChartPie },
    { href: "/reports", label: reports.title, icon: ChartNoAxesColumn },
    { href: "/debts", label: language === "my" ? "အကြွေးစာရင်း" : "Debts", icon: HandCoins },
  ];
  return (
    <nav
      aria-label="MoneyTrack"
      className="mobile-bottom-nav no-print fixed inset-x-0 bottom-0 z-30 grid h-[calc(4.5rem+env(safe-area-inset-bottom))] grid-cols-[repeat(3,minmax(0,1fr))_3.5rem_repeat(3,minmax(0,1fr))] items-center border-t border-border bg-card pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-2 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] sm:hidden"
    >
      {items.map(({ href, label, icon: Icon }, index) => (
        <div key={href} className="contents">
          {index === 3 && (
            <button
              type="button"
              disabled={!ready}
              onClick={onAdd}
              aria-label={addLabel ?? d("quickAdd")}
              className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-emerald-800 text-white shadow-md hover:bg-emerald-900 disabled:opacity-50"
            >
              <Plus size={26} aria-hidden="true" />
            </button>
          )}
          <Link
            href={
              href === "/transactions" ? transactionsNavigationHref(pathname, searchParams) : href
            }
            aria-label={label}
            title={label}
            aria-current={pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined}
            className="mx-auto flex min-h-11 w-full max-w-12 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-accent aria-[current=page]:bg-emerald-50 aria-[current=page]:text-emerald-800 dark:aria-[current=page]:bg-emerald-950 dark:aria-[current=page]:text-emerald-300"
          >
            <Icon size={21} aria-hidden="true" />
            <span className="sr-only">{label}</span>
          </Link>
        </div>
      ))}
    </nav>
  );
}
