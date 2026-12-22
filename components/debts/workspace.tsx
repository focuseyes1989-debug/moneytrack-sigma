"use client";
import Link from "next/link";
import { useLanguage } from "@/components/auth/language";
export function DebtWorkspaceTabs({ accounts }: { accounts: boolean }) {
  const { language } = useLanguage();
  return (
    <nav
      aria-label="Debt sections"
      className="mobile-scrollbar mb-5 flex w-fit max-w-full gap-1 overflow-x-auto rounded-2xl bg-muted p-1"
    >
      {[
        [false, "/debts", language === "my" ? "လူ / လုပ်ငန်းအကြွေး" : "People / business"],
        [true, "/debts?view=accounts", language === "my" ? "Account ချေးငွေ" : "Between accounts"],
      ].map(([selected, href, label]) => (
        <Link
          key={String(href)}
          href={String(href)}
          scroll={false}
          aria-current={accounts === selected ? "page" : undefined}
          className={`flex min-h-11 shrink-0 items-center rounded-xl px-4 text-sm ${accounts === selected ? "bg-card text-emerald-700 shadow-sm dark:text-emerald-300" : "text-muted-foreground"}`}
        >
          {String(label)}
        </Link>
      ))}
    </nav>
  );
}
