"use client";

import Link from "next/link";
import { AccountTypeIcon, type AccountType } from "@/components/accounts/account-type-icon";
import { ChevronLeft, ChevronRight, LayoutGrid, Store } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLanguage } from "@/components/auth/language";
import { currencyFlag, currencyOptionLabel } from "@/lib/currency-display";

import { Fragment, useEffect, useRef } from "react";
import { ComboBox } from "@/components/ui/combo-box";

export function AccountTabs({
  accounts,
  selected,
  path = "/dashboard",
}: {
  accounts: {
    id: string;
    name: string;
    type: AccountType;
    currency: "MMK" | "THB" | "USD";
    shop?: string;
  }[];
  selected?: string;
  path?: "/dashboard" | "/transactions";
}) {
  const params = useSearchParams();
  const router = useRouter();
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = strip.current;
    const active = node?.querySelector<HTMLElement>('[aria-current="page"]');
    if (node && active)
      node.scrollTo({
        left: active.offsetLeft - (node.clientWidth - active.clientWidth) / 2,
      });
  }, [selected]);
  const { language } = useLanguage();
  const shop = params.get("shop") ?? "";
  const shops = [...new Set(accounts.map((a) => a.shop).filter((v): v is string => !!v))];
  const items = [
    {
      id: "",
      name: language === "my" ? "အကောင့်အားလုံး" : "All accounts",
      currency: null,
      type: null,
    },
    ...accounts.filter((a) => !shop || a.shop === shop),
  ];
  const hrefFor = (id: string) => {
    const account = items.find((item) => item.id === id)!;
    const query = new URLSearchParams(params.toString());
    query.delete("page");
    if (id) {
      query.set("account", id);
      if (path === "/dashboard") query.set("currency", account.currency!);
    } else {
      query.delete("account");
      if (path === "/dashboard") query.set("currency", "all");
    }
    return `${path}?${query}`;
  };
  return (
    <nav
      aria-label={path === "/dashboard" ? "Overview accounts" : "Transaction accounts"}
      className="mb-4 min-w-0 max-w-full space-y-2"
    >
      {shops.length > 0 && (
        <div
          aria-label="Shops"
          className="mobile-scrollbar flex max-w-full gap-1 overflow-x-auto border-b border-border"
        >
          {["", ...shops].map((value) => {
            const query = new URLSearchParams(params.toString());
            query.delete("account");
            query.delete("page");
            if (value) query.set("shop", value);
            else query.delete("shop");
            if (path === "/dashboard") query.set("currency", "all");
            return (
              <Link
                key={value}
                href={`${path}?${query}`}
                scroll={false}
                prefetch={false}
                aria-current={shop === value ? "page" : undefined}
                className={`flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500 ${shop === value ? "border-emerald-600 text-emerald-800 dark:border-emerald-400 dark:text-emerald-300" : "border-transparent text-muted-foreground hover:border-emerald-200 hover:text-foreground"}`}
              >
                <Store aria-hidden="true" className="size-4 shrink-0" />
                {value || (language === "my" ? "ဆိုင်အားလုံး" : "All shops")}
              </Link>
            );
          })}
        </div>
      )}
      <div className="flex min-w-0 flex-col gap-2 md:flex-row md:items-center">
        <div className="w-full shrink-0 md:w-64">
          <ComboBox
            aria-label={language === "my" ? "အကောင့် ရှာရွေးရန်" : "Choose account"}
            value={selected ?? ""}
            className="mt-control w-full"
            onChange={(event) => router.push(hrefFor(event.target.value), { scroll: false })}
          >
            {items.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
                {account.currency ? ` · ${currencyOptionLabel(account.currency)}` : ""}
              </option>
            ))}
          </ComboBox>
        </div>
        <div className="flex min-w-0 items-center gap-1 rounded-2xl bg-zinc-200/70 p-1 dark:bg-zinc-800">
          <button
            type="button"
            aria-label="Previous accounts"
            className="hidden size-10 shrink-0 items-center justify-center rounded-xl hover:bg-background focus-visible:ring-2 focus-visible:ring-emerald-500 md:flex"
            onClick={() => strip.current?.scrollBy({ left: -280, behavior: "smooth" })}
          >
            <ChevronLeft className="size-4" />
          </button>
          <div ref={strip} className="mobile-scrollbar relative min-w-0 overflow-x-auto">
            <div className="flex w-max items-center gap-1">
              {items.map((account, index) => {
                const active = account.id === (selected ?? "");
                return (
                  <Fragment key={account.id}>
                    {index > 0 && (
                      <span
                        aria-hidden="true"
                        className="shrink-0 select-none px-1 text-zinc-400 dark:text-zinc-500"
                      >
                        |
                      </span>
                    )}
                    <Link
                      href={hrefFor(account.id)}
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
                      <span className="max-w-32 truncate" title={account.name}>
                        {account.name}
                      </span>
                      {account.currency && (
                        <span
                          className={`text-xs ${active ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}`}
                        >
                          <span role="img" aria-label={account.currency} title={account.currency}>
                            {currencyFlag(account.currency)}
                          </span>
                        </span>
                      )}
                    </Link>
                  </Fragment>
                );
              })}
            </div>
          </div>
          <button
            type="button"
            aria-label="Next accounts"
            className="hidden size-10 shrink-0 items-center justify-center rounded-xl hover:bg-background focus-visible:ring-2 focus-visible:ring-emerald-500 md:flex"
            onClick={() => strip.current?.scrollBy({ left: 280, behavior: "smooth" })}
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
    </nav>
  );
}
