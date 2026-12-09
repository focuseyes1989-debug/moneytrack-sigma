"use client";
import { useSyncExternalStore, useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  LogOut,
  Moon,
  Sun,
  Wallet,
  Settings,
  HandCoins,
  Menu,
  X,
} from "lucide-react";
import { signOut } from "next-auth/react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LanguageProvider, LanguageToggle } from "@/components/auth/language";
import type { Language } from "@/lib/dashboard/types";
import { useDashboardLanguage } from "./messages";
import { useTransactionLanguage } from "@/components/transactions/messages";
import { useCategoryLanguage } from "@/components/categories/messages";
import { useBudgetLanguage } from "@/components/budgets/messages";
import { useReportLanguage } from "@/components/reports/language";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { NotificationBell } from "@/components/notifications/bell";
import { useLanguage } from "@/components/auth/language";
import { DisplayPreferencesProvider } from "@/components/settings/display-preferences";

const subscribeToHydration = () => () => {};

function Shell({ children }: { children: React.ReactNode }) {
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
  const { d } = useDashboardLanguage();
  const { t } = useTransactionLanguage();
  const { t: categoryText } = useCategoryLanguage();
  const { t: budgetText } = useBudgetLanguage();
  const { t: reportText } = useReportLanguage();
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const { language } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = navRef.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !active) return;
    const reveal = () => {
      if (window.innerWidth < 1280)
        nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(nav);
    observer.observe(active);
    return () => observer.disconnect();
  }, [pathname]);

  const preferences = (
    <>
      <div className="flex items-center justify-between gap-3 xl:contents [&_button]:min-h-11 [&_button]:min-w-11">
        <span className="text-sm font-medium xl:hidden">
          {language === "my" ? "ဘာသာစကား" : "Language"}
        </span>
        <LanguageToggle persist compact onSelect={() => setMenuOpen(false)} />
      </div>
      <Link
        href="/settings"
        onClick={() => setMenuOpen(false)}
        aria-label={language === "my" ? "ဆက်တင်များ" : "Settings"}
        title={language === "my" ? "ဆက်တင်များ" : "Settings"}
        className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 xl:p-2.5"
      >
        <Settings size={19} aria-hidden="true" />
        <span className="xl:hidden">{language === "my" ? "ဆက်တင်များ" : "Settings"}</span>
      </Link>
      <Link
        href="/debts"
        onClick={() => setMenuOpen(false)}
        className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-accent xl:hidden"
      >
        <HandCoins size={19} aria-hidden="true" />
        {language === "my" ? "အကြွေးစာရင်း" : "Debts"}
      </Link>
      <button
        type="button"
        aria-label={d("theme")}
        onClick={() => {
          const theme = resolvedTheme === "dark" ? "light" : "dark";
          setTheme(theme);
          setMenuOpen(false);
          void fetch("/api/settings/preferences/display", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ theme: theme.toUpperCase() }),
          }).catch(() => {});
        }}
        className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800 xl:border xl:border-slate-200 xl:p-2.5 xl:dark:border-slate-700"
      >
        <Sun size={17} className="hidden dark:block" aria-hidden="true" />
        <Moon size={17} className="dark:hidden" aria-hidden="true" />
        <span className="xl:hidden">
          {language === "my" ? "အလင်း / အမှောင်" : "Light / Dark theme"}
        </span>
      </button>
      <button
        type="button"
        aria-label={d("signOut")}
        disabled={!hydrated}
        onClick={() => signOut({ redirectTo: "/login" })}
        className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 xl:p-2.5"
      >
        <LogOut size={18} aria-hidden="true" />
        <span className="xl:hidden">{d("signOut")}</span>
      </button>
    </>
  );

  return (
    <div className="min-h-screen bg-[#f5f7f8] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="app-topbar sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-1.5 px-4 py-2 sm:gap-2 sm:px-6 sm:py-3 lg:px-10">
          <a href="/dashboard" className="flex items-center gap-2.5 font-bold tracking-tight">
            <span className="rounded-xl bg-emerald-800 p-2 text-white">
              <Wallet size={21} aria-hidden="true" />
            </span>
            <span className="text-lg">MoneyTrack</span>
          </a>
          <nav
            ref={navRef}
            aria-label="MoneyTrack"
            className="mobile-scrollbar relative order-last hidden w-full min-w-0 gap-1 overflow-x-auto whitespace-nowrap py-0 sm:flex sm:gap-5 xl:py-2 text-sm font-medium [&>a]:inline-flex [&>a]:min-h-11 [&>a]:shrink-0 [&>a]:items-center [&>a]:rounded-lg [&>a]:px-3 [&>a]:py-2 xl:[&>a]:min-h-0 xl:[&>a]:px-0 xl:[&>a]:py-1 xl:order-none xl:w-auto"
          >
            <Link
              href="/dashboard"
              aria-current={pathname === "/dashboard" ? "page" : undefined}
              className={
                pathname === "/dashboard"
                  ? "text-emerald-800 dark:text-emerald-400"
                  : "text-slate-500 dark:text-slate-400"
              }
            >
              <LayoutDashboard size={15} className="mr-1 inline" aria-hidden="true" />
              {d("overview")}
            </Link>
            <Link
              href="/transactions"
              aria-current={pathname.startsWith("/transactions") ? "page" : undefined}
              className={
                pathname.startsWith("/transactions")
                  ? "text-emerald-800 dark:text-emerald-400"
                  : "text-slate-500 dark:text-slate-400"
              }
            >
              {t("transactions")}
            </Link>
            <Link
              href="/categories"
              aria-current={pathname.startsWith("/categories") ? "page" : undefined}
              className={
                pathname.startsWith("/categories")
                  ? "text-emerald-800 dark:text-emerald-400"
                  : "text-slate-500 dark:text-slate-400"
              }
            >
              {categoryText("title")}
            </Link>
            <Link
              href="/budgets"
              aria-current={pathname.startsWith("/budgets") ? "page" : undefined}
              className={
                pathname.startsWith("/budgets")
                  ? "text-emerald-800 dark:text-emerald-400"
                  : "text-slate-500 dark:text-slate-400"
              }
            >
              {budgetText("title")}
            </Link>
            <Link
              href="/debts"
              aria-current={pathname.startsWith("/debts") ? "page" : undefined}
              className={
                pathname.startsWith("/debts")
                  ? "text-emerald-800 dark:text-emerald-400"
                  : "text-slate-500 dark:text-slate-400"
              }
            >
              {language === "my" ? "အကြွေးစာရင်း" : "Debts"}
            </Link>
            <Link
              href="/reports"
              aria-current={pathname.startsWith("/reports") ? "page" : undefined}
              className={
                pathname.startsWith("/reports")
                  ? "text-emerald-800 dark:text-emerald-400"
                  : "text-slate-500 dark:text-slate-400"
              }
            >
              {reportText.title}
            </Link>
          </nav>
          <div
            aria-label={language === "my" ? "အမြန်ဆက်တင်များ" : "Quick settings"}
            className="ml-auto flex shrink-0 items-center gap-2 [&>div>button]:min-h-11 [&>div>button]:min-w-11"
          >
            <NotificationBell />
            <div className="hidden items-center gap-2 xl:flex">{preferences}</div>
            <Popover open={menuOpen} onOpenChange={setMenuOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  disabled={!hydrated}
                  aria-label={language === "my" ? "မီနူး" : "Menu"}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800 xl:hidden"
                >
                  {menuOpen ? (
                    <X size={21} aria-hidden="true" />
                  ) : (
                    <Menu size={21} aria-hidden="true" />
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                sideOffset={8}
                aria-label={language === "my" ? "အမြန်ဆက်တင်များ" : "Quick settings"}
                className="w-64 max-w-[calc(100vw-2rem)] space-y-2 rounded-2xl p-3 xl:hidden [&>button]:w-full [&>a]:w-full"
              >
                {preferences}
              </PopoverContent>
            </Popover>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1440px] px-4 pb-28 pt-4 sm:px-6 sm:pb-8 sm:pt-6 xl:px-10 xl:pt-9">
        {children}
      </main>
    </div>
  );
}
export function DashboardShell({
  children,
  language,
}: {
  children: React.ReactNode;
  language: Language;
}) {
  return (
    <LanguageProvider initialLanguage={language}>
      <DisplayPreferencesProvider>
        <Shell>{children}</Shell>
      </DisplayPreferencesProvider>
    </LanguageProvider>
  );
}
