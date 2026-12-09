"use client";
import Link from "next/link";
import { Wallet } from "lucide-react";
import type { Currency } from "@/lib/dashboard/types";
import { useDashboardLanguage } from "./messages";
import { MoneyText } from "./ui";
import { AccountTypeIcon, type AccountType } from "@/components/accounts/account-type-icon";

export function TopBar({
  name,
  accounts,
  selected = false,
}: {
  name: string;
  selected?: boolean;
  accounts: {
    id: string;
    name: string;
    type: AccountType;
    currency: Currency;
    balance: string;
    isArchived: boolean;
  }[];
}) {
  const { d, language } = useDashboardLanguage();
  const title = selected
    ? language === "my"
      ? "ရွေးထားသော Account"
      : "Selected account"
    : language === "my"
      ? "Account အားလုံး"
      : "All accounts";
  return (
    <section
      aria-label={title}
      className="relative mb-6 overflow-hidden rounded-3xl border border-emerald-800 bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-800 text-white shadow-sm"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full border-[32px] border-white/5"
      />
      <div className="relative min-w-0 space-y-5 p-5 xl:p-7">
        <div className="min-w-0">
          <div className="mb-3 hidden items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-emerald-50 xl:inline-flex">
            <Wallet size={15} aria-hidden="true" />
            {d("overview")}
          </div>
          <h1 className="break-words text-xl font-semibold leading-relaxed tracking-tight xl:text-2xl">
            {d("greeting")}
            {name ? `, ${name}` : ""}.
          </h1>
          <p className="mt-1.5 hidden text-sm leading-relaxed text-emerald-100 xl:block">
            {d("subtitle")}
          </p>
        </div>
        <div className="min-w-0 border-t border-white/20 pt-4">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-medium text-emerald-50">
            {title}
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs tabular-nums">
              {accounts.length}
            </span>
          </h2>
          {accounts.length ? (
            <ul className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">
              {accounts.map((account) => (
                <li key={account.id} aria-label={account.name} className="min-w-0">
                  <Link
                    href={`/transactions?account=${encodeURIComponent(account.id)}`}
                    prefetch={false}
                    aria-label={`${account.name} — ${language === "my" ? "စာရင်းများကြည့်ရန်" : "View transactions"}`}
                    className="block h-full min-w-0 rounded-xl border border-white/15 bg-white/10 p-3 transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:rounded-2xl sm:p-4"
                  >
                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-2">
                        <AccountTypeIcon
                          type={account.type}
                          className="mt-0.5 size-4 text-emerald-100"
                        />
                        <p className="min-w-0 break-words text-sm font-medium leading-relaxed text-emerald-50">
                          {account.name}
                        </p>
                      </div>
                      {account.isArchived && (
                        <span className="rounded-full border border-white/20 px-2 py-0.5 text-xs text-emerald-100">
                          {language === "my" ? "သိမ်းထားသည်" : "Archived"}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 break-words text-base font-semibold tabular-nums sm:text-xl">
                      <MoneyText value={account.balance} currency={account.currency} />
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-emerald-100">
              {language === "my"
                ? "သုညမဟုတ်သော လက်ကျန်ရှိတဲ့ Account မရှိသေးပါ။"
                : "No accounts with a non-zero balance."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
