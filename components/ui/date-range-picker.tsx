"use client";
import { useId, useState, useRef, useSyncExternalStore } from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import { formatInTimeZone } from "date-fns-tz";
import type { DateRange } from "react-day-picker";
import { useLanguage } from "@/components/auth/language";
import { useDisplayPreferences } from "@/components/settings/display-preferences";
import { Calendar } from "./calendar";
import { ComboBox } from "./combo-box";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import {
  calendarDay,
  calendarDayValue,
  presetDateRange,
  type RangePreset,
} from "@/lib/transactions/date-range";

const subscribeToHydration = () => () => {};

const presets: [RangePreset, string, string][] = [
  ["today", "Today", "ယနေ့"],
  ["yesterday", "Yesterday", "မနေ့က"],
  ["last-7-days", "Last 7 days", "နောက်ဆုံး ၇ ရက်"],
  ["last-week", "Last week", "ပြီးခဲ့သည့်အပတ်"],
  ["this-month", "This month", "ယခုလ"],
  ["last-month", "Last month", "ပြီးခဲ့သည့်လ"],
  ["last-3-months", "Last 3 months", "နောက်ဆုံး ၃ လ"],
  ["last-quarter", "Last quarter", "ပြီးခဲ့သည့်သုံးလပတ်"],
  ["this-year", "This year", "ယခုနှစ်"],
];
export function DateRangePicker({
  from,
  to,
  onChange,
  timeZone,
  max,
  allowAllTime = false,
  busy = false,
}: {
  from?: string;
  to?: string;
  onChange: (from: string, to: string) => void;
  timeZone: string;
  max?: string;
  allowAllTime?: boolean;
  busy?: boolean;
}) {
  const { language } = useLanguage();
  const display = useDisplayPreferences();
  const my = language === "my";
  const id = useId();
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | undefined>();
  const [month, setMonth] = useState<Date | undefined>();
  const [preset, setPreset] = useState<RangePreset | "custom" | "all-time">("custom");
  const today = formatInTimeZone(new Date(), timeZone, "yyyy-MM-dd");
  const title = my ? "ရက်အပိုင်းအခြား" : "Date range";
  const format = (value: string) =>
    new Intl.DateTimeFormat(my ? "my-MM" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "2-digit",
      timeZone: "UTC",
    }).format(calendarDay(value));
  const text =
    from && to
      ? `${format(from)} – ${format(to)}`
      : from
        ? `${my ? "မှ" : "From"} ${format(from)}`
        : to
          ? `${my ? "အထိ" : "Until"} ${format(to)}`
          : my
            ? allowAllTime
              ? "အစမှ ယနေ့အထိ"
              : "ရက်အပိုင်းအခြား ရွေးပါ"
            : allowAllTime
              ? "All time"
              : "Choose date range";
  return (
    <div className="min-w-0 sm:col-span-2">
      <input type="hidden" hidden name="from" value={from ?? ""} />
      <input type="hidden" hidden name="to" value={to ?? ""} />
      <label
        id={`${id}-label`}
        className="block text-xs font-medium text-slate-600 dark:text-slate-400"
      >
        {title}
      </label>
      <Popover
        open={open}
        onOpenChange={(value) => {
          if (value) {
            setDraft(from || to ? { from: calendarDay(from), to: calendarDay(to) } : undefined);
            setMonth(calendarDay(from || to || today));
            setPreset(
              !from && !to && allowAllTime
                ? "all-time"
                : (presets.find(([key]) => {
                    const range = presetDateRange(key, today, display.firstDayOfWeek);
                    return range.from === from && range.to === to;
                  })?.[0] ?? "custom"),
            );
          }
          setOpen(value);
        }}
      >
        <PopoverTrigger asChild>
          <button
            ref={triggerRef}
            disabled={!hydrated || busy}
            aria-busy={busy}
            type="button"
            aria-labelledby={`${id}-label ${id}-value`}
            className="mt-1.5 flex h-11 w-full min-w-0 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <CalendarDays
              size={18}
              className="shrink-0 text-emerald-700 dark:text-emerald-400"
              aria-hidden="true"
            />
            <span id={`${id}-value`} className="min-w-0 flex-1 break-words">
              {busy ? (my ? "ပြောင်းလဲနေသည်…" : "Updating…") : text}
            </span>
            <ChevronDown size={16} className="shrink-0 text-slate-500" aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            triggerRef.current?.focus({ preventScroll: true });
          }}
          aria-label={title}
          className="w-auto max-w-[calc(100vw-1rem)] overflow-y-auto rounded-2xl p-0"
          style={{ maxHeight: "min(38rem,var(--radix-popover-content-available-height))" }}
          onInteractOutside={(event) => {
            if (event.target instanceof Element && event.target.closest("[data-combo-box-picker]"))
              event.preventDefault();
          }}
          onEscapeKeyDown={(event) => {
            const picker = document.querySelector<HTMLDialogElement>(
              "[data-combo-box-picker][open]",
            );
            if (picker) {
              event.preventDefault();
              picker.close();
            }
          }}
        >
          <div className="flex flex-col sm:flex-row">
            <div className="border-b border-slate-200 p-3 dark:border-slate-800 sm:hidden">
              <ComboBox
                aria-label={my ? "အမြန်ရွေးချယ်ရန်" : "Quick date ranges"}
                value={preset}
                onChange={(event) => {
                  event.stopPropagation();
                  const key = event.target.value as typeof preset;
                  setPreset(key);
                  if (key === "all-time") {
                    onChange("", "");
                    setDraft(undefined);
                    setOpen(false);
                  } else if (key !== "custom") {
                    const range = presetDateRange(key, today, display.firstDayOfWeek);
                    onChange(range.from, range.to);
                    setOpen(false);
                  }
                }}
                className="h-11 w-full rounded-lg border border-input bg-card px-3 text-sm text-card-foreground"
              >
                {presets.map(([key, en, mm]) => (
                  <option key={key} value={key}>
                    {my ? mm : en}
                  </option>
                ))}
                {allowAllTime && (
                  <option value="all-time">{my ? "အစမှ ယနေ့အထိ" : "All time"}</option>
                )}
                <option value="custom">{my ? "စိတ်ကြိုက် ရက်အပိုင်းအခြား" : "Custom range"}</option>
              </ComboBox>
            </div>
            <div
              role="group"
              aria-label={my ? "အမြန်ရွေးချယ်ရန်" : "Quick date ranges"}
              className="hidden gap-1 border-slate-200 p-2 dark:border-slate-800 sm:flex sm:w-36 sm:flex-col sm:border-r"
            >
              {presets.map(([key, en, mm]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    const range = presetDateRange(key, today, display.firstDayOfWeek);
                    onChange(range.from, range.to);
                    setOpen(false);
                  }}
                  className="min-h-11 rounded-lg px-2 py-2 text-left text-xs text-slate-700 hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 dark:text-slate-200 dark:hover:bg-emerald-950 dark:hover:text-emerald-200"
                >
                  {my ? mm : en}
                </button>
              ))}
              {allowAllTime && (
                <button
                  type="button"
                  onClick={() => {
                    onChange("", "");
                    setDraft(undefined);
                    setOpen(false);
                  }}
                  className="min-h-11 rounded-lg px-2 py-2 text-left text-xs text-emerald-800 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950"
                >
                  {my ? "အစမှ ယနေ့အထိ" : "All time"}
                </button>
              )}
            </div>
            <Calendar
              mode="range"
              resetOnSelect
              required
              timeZone="UTC"
              language={language}
              weekStartsOn={display.firstDayOfWeek}
              selected={draft}
              onSelect={(range) => {
                setDraft(range);
                setPreset("custom");
                if (range?.from && range.to) {
                  onChange(calendarDayValue(range.from), calendarDayValue(range.to));
                  setOpen(false);
                }
              }}
              month={month}
              onMonthChange={setMonth}
              startMonth={calendarDay("1900-01-01")}
              disabled={[
                { before: calendarDay("1900-01-01")! },
                ...(max ? [{ after: calendarDay(max)! }] : []),
              ]}
              classNames={{
                selected: "",
                range_start:
                  "rounded-l-lg bg-emerald-50 dark:bg-emerald-950 [&>button]:rounded-full [&>button]:bg-emerald-700 [&>button]:font-semibold [&>button]:text-white [&>button:hover]:bg-emerald-800",
                range_end:
                  "rounded-r-lg bg-emerald-50 dark:bg-emerald-950 [&>button]:rounded-full [&>button]:bg-emerald-700 [&>button]:font-semibold [&>button]:text-white [&>button:hover]:bg-emerald-800",
                range_middle:
                  "bg-emerald-50 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100 [&>button]:rounded-none",
              }}
            />
          </div>
          <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-2 border-t bg-popover border-slate-200 p-3 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                onChange("", "");
                setDraft(undefined);
                setOpen(false);
              }}
              className="min-h-11 rounded-lg px-3 text-sm font-medium text-emerald-800 dark:text-emerald-300"
            >
              {my ? "ရှင်းရန်" : "Reset"}
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700"
              >
                {my ? "မလုပ်တော့ပါ" : "Cancel"}
              </button>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
