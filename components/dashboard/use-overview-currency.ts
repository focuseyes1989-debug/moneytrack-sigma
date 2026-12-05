"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { Currency } from "@/lib/dashboard/types";

type Card = "balance" | "trend" | "expense" | "recent" | "budgets";
const changed = "moneytrack:overview-currency-change";
const memory = new Map<string, Currency>();
const serverSnapshot = () => null;

/** Browser-local, user-scoped preferences; unavailable currencies remain remembered. */
export function useOverviewCurrency(userId: string, card: Card, fallback: Currency) {
  const key = `moneytrack:overview-currency:${userId}:${card}`;
  const getSnapshot = useCallback(() => {
    if (memory.has(key)) return memory.get(key)!;
    try {
      const value = localStorage.getItem(key);
      return value === "MMK" || value === "THB" || value === "USD" ? value : null;
    } catch {
      return null;
    }
  }, [key]);
  const subscribe = useCallback(
    (notify: () => void) => {
      const onStorage = (event: StorageEvent) => {
        if (event.key === key || event.key === null) {
          memory.delete(key);
          notify();
        }
      };
      const onChange = (event: Event) => {
        if ((event as CustomEvent<string>).detail === key) notify();
      };
      window.addEventListener("storage", onStorage);
      window.addEventListener(changed, onChange);
      return () => {
        window.removeEventListener("storage", onStorage);
        window.removeEventListener(changed, onChange);
      };
    },
    [key],
  );
  const selected = useSyncExternalStore(subscribe, getSnapshot, serverSnapshot);
  const setSelected = useCallback(
    (currency: Currency) => {
      memory.set(key, currency);
      try {
        localStorage.setItem(key, currency);
      } catch {
        // Keep the control usable when browser storage is unavailable.
      }
      window.dispatchEvent(new CustomEvent(changed, { detail: key }));
    },
    [key],
  );
  return [selected ?? fallback, setSelected] as const;
}
