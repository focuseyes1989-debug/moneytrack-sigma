"use client";
import { DayPicker } from "react-day-picker";
import { enUS } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
export type CalendarProps = React.ComponentProps<typeof DayPicker> & {
  language?: "en" | "my";
};
export function Calendar({
  className,
  classNames,
  language = "en",
  showOutsideDays = true,
  ...props
}: CalendarProps) {
  const locale = language === "my" ? "my-MM" : "en-US";
  const timeZone = props.timeZone;
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      locale={enUS}
      lang={language}
      className={cn(
        "w-fit p-3 [--cell-size:clamp(2.25rem,calc((100vw_-_3.5rem)/7),2.75rem)]",
        className,
      )}
      formatters={{
        formatCaption: (date) =>
          new Intl.DateTimeFormat(locale, {
            month: "long",
            year: "numeric",
            timeZone,
          }).format(date),
        formatWeekdayName: (date) =>
          new Intl.DateTimeFormat(locale, {
            weekday: "short",
            timeZone,
          }).format(date),
        formatDay: (date) =>
          new Intl.DateTimeFormat(locale, { day: "numeric", timeZone }).format(date),
      }}
      labels={{
        labelNav: () => (language === "my" ? "လရွေးချယ်ရန်" : "Calendar navigation"),
        labelGrid: (date) =>
          new Intl.DateTimeFormat(locale, {
            month: "long",
            year: "numeric",
            timeZone,
          }).format(date),
        labelPrevious: () => (language === "my" ? "ယခင်လ" : "Previous month"),
        labelNext: () => (language === "my" ? "နောက်လ" : "Next month"),
        labelDayButton: (date) =>
          new Intl.DateTimeFormat(locale, {
            dateStyle: "full",
            timeZone,
          }).format(date),
      }}
      classNames={{
        root: "relative",
        months: "relative flex flex-col gap-4 sm:flex-row",
        month: "space-y-3",
        month_caption: "flex h-11 items-center justify-center px-12",
        caption_label: "text-sm font-semibold",
        nav: "absolute inset-x-0 top-0 flex justify-between",
        button_previous:
          "inline-flex size-11 items-center justify-center rounded-full bg-transparent hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        button_next:
          "inline-flex size-11 items-center justify-center rounded-full bg-transparent hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        month_grid: "w-full border-collapse",
        weekdays: "flex",
        weekday: "w-[var(--cell-size)] text-center text-xs font-medium text-muted-foreground",
        week: "mt-1 flex w-full",
        day: "relative h-[var(--cell-size)] w-[var(--cell-size)] p-0 text-center",
        day_button:
          "inline-flex h-[var(--cell-size)] w-[var(--cell-size)] items-center justify-center rounded-full text-sm hover:bg-accent focus-visible:z-10",
        selected:
          "[&>button]:bg-primary [&>button]:font-semibold [&>button]:text-primary-foreground [&>button:hover]:bg-primary",
        today: "[&>button]:border [&>button]:border-ring",
        outside: "text-muted-foreground",
        disabled: "opacity-40",
        hidden: "invisible",
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) =>
          orientation === "left" ? (
            <ChevronLeft aria-hidden="true" className="size-4" />
          ) : (
            <ChevronRight aria-hidden="true" className="size-4" />
          ),
      }}
      {...props}
    />
  );
}
