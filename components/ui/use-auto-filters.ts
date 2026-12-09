"use client";
import { useEffect, useRef, useTransition, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { rememberDateRange } from "@/lib/date-range-memory";
import { dateRangeUrl } from "@/lib/date-range-navigation";

export function useAutoFilters(path: "/transactions" | "/dashboard" | "/reports", userId: string) {
  const formRef = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const apply = (overrides: Record<string, string> = {}, delay = 0) => {
    if (timer.current) clearTimeout(timer.current);
    if (!formRef.current) return;
    const form = new FormData(formRef.current);
    for (const [key, value] of Object.entries(overrides)) form.set(key, value);
    const url = dateRangeUrl(
      path,
      form,
      String(form.get("from") ?? ""),
      String(form.get("to") ?? ""),
    );
    const navigate = () => {
      if ("from" in overrides || "to" in overrides) {
        const params = new URL(url, window.location.origin).searchParams;
        rememberDateRange(
          userId,
          path,
          Object.fromEntries(
            ["from", "to", "preset"].flatMap((key) =>
              params.get(key) ? [[key, params.get(key)!]] : [],
            ),
          ),
        );
      }
      startTransition(() => router.push(url, { scroll: false }));
    };
    if (delay) timer.current = setTimeout(navigate, delay);
    else navigate();
  };
  const onChange = (event: ChangeEvent<HTMLFormElement>) => {
    const control = event.target;
    if (
      !(control instanceof HTMLInputElement || control instanceof HTMLSelectElement) ||
      !control.name
    )
      return;
    apply({}, control instanceof HTMLInputElement ? 500 : 0);
  };
  return { formRef, pending, apply, onChange };
}
