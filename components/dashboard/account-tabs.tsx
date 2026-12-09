"use client";

import Link from "next/link";
import { AccountTypeIcon, type AccountType } from "@/components/accounts/account-type-icon";
import { LayoutGrid } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useLanguage } from "@/components/auth/language";
import { currencyOptionLabel } from "@/lib/currency-display";

export function AccountTabs({
  accounts,
  selected,
  path = "/dashboard",
}: {
  accounts: { id: string; name: string; type: AccountType; currency: "MMK" | "THB" | "USD" }[];
  selected?: string;
  path?: "/dashboard" | "/transactions";
}) {
  const params = useSearchParams();
  const { language } = useLanguage();
  const items = [
    {
      id: "",
      name: language === "my" ? "အကောင့်အားလုံး" : "All accounts",
      currency: null,
      type: null,
    },
    ...accounts,
  ];
  return (
    <nav
      aria-label={path === "/dashboard" ? "Overview accounts" : "Transaction accounts"}
      className="mobile-scrollbar mb-4 w-fit max-w-full overflow-x-auto rounded-2xl bg-zinc-200/70 p-1 dark:bg-zinc-800"
    >
      <div className="flex w-max items-center gap-1">
        {items.map((account) => {
          const query = new URLSearchParams(params.toString());
          query.delete("page");
          if (account.id) {
            query.set("account", account.id);
            if (path === "/dashboard") query.set("currency", account.currency!);
          } else {
            query.delete("account");
            if (path === "/dashboard") query.set("currency", "all");
          }
          const active = account.id === (selected ?? "");
          return (
            <Link
              key={account.id}
              href={`${path}?${query}`}
              scroll={false}
              prefetch={false}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${active ? "bg-white text-emerald-700 shadow-sm dark:bg-zinc-700 dark:text-emerald-300" : "text-zinc-500 hover:bg-white/50 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700/50 dark:hover:text-zinc-100"}`}
            >
              {account.type ? (
                <AccountTypeIcon type={account.type} className="size-4" />
              ) : (
                <LayoutGrid aria-hidden="true" className="size-4 shrink-0" />
              )}
              {account.name}
              {account.currency && (
                <span
                  className={`text-xs ${active ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}`}
                >
                  {currencyOptionLabel(account.currency)}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
