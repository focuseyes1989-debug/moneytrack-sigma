"use client";
import { useTooltipTrigger } from "@/components/charts/use-tooltip-trigger";
import { ChartInteraction, ChartTooltip as Tooltip } from "@/components/charts/chart-interaction";
import { formatCurrencyMoney as formatMoney } from "@/lib/currency-display";
import { useOverviewCurrency } from "./use-overview-currency";
import { ChartCurrencySelect } from "./chart-currency-select";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { Money } from "@/lib/dashboard/math";
import type { Currency, ExpenseSlice } from "@/lib/dashboard/types";
import { useDashboardLanguage } from "./messages";
import { CategoryName, EmptyState, MoneyText, SectionHeading, panelClass } from "./ui";
const palette = ["#059669", "#38bdf8", "#f59e0b", "#8b5cf6", "#f97316", "#ec4899", "#64748b"];

export function ExpenseChart({
  datasets,
  preferredCurrency,
  userId,
}: {
  datasets: { currency: Currency; data: ExpenseSlice[] }[];
  preferredCurrency: Currency;
  userId: string;
}) {
  const trigger = useTooltipTrigger();
  const available = datasets.filter(({ data }) => data.some((row) => new Money(row.amount).gt(0)));
  const [selected, setSelected] = useOverviewCurrency(userId, "expense", preferredCurrency);
  const current = available.find((item) => item.currency === selected) ?? available[0];
  const data = current?.data ?? [];
  const currency = current?.currency ?? preferredCurrency;
  const { d, language } = useDashboardLanguage();
  const chart = data.map((row, index) => ({
    ...row,
    value: Number(row.amount),
    label: language === "my" ? row.nameMy || row.name : row.name,
    fill:
      row.color && /^#[0-9a-fA-F]{6}$/.test(row.color)
        ? row.color
        : palette[index % palette.length],
  }));
  const total = data.reduce((sum, row) => sum.plus(row.amount), new Money(0)).toFixed(2);
  return (
    <section aria-label={d("breakdown")} className={`${panelClass} min-w-0 p-5 sm:p-6`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionHeading title={d("breakdown")} hint={d("thisMonth")} />
        <ChartCurrencySelect
          title={d("breakdown")}
          currencies={available.map((item) => item.currency)}
          value={currency}
          onChange={setSelected}
        />
      </div>
      {data.length === 0 ? (
        <EmptyState title={d("noExpenses")} hint={d("noExpensesHint")} />
      ) : (
        <>
          <ChartInteraction
            className="relative mx-auto h-52 w-full min-w-0 max-w-xs"
            role="img"
            aria-label={`${d("breakdown")} · ${currency}`}
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart accessibilityLayer>
                <Pie
                  data={chart}
                  dataKey="value"
                  nameKey="label"
                  innerRadius="64%"
                  outerRadius="86%"
                  paddingAngle={chart.length > 1 ? 3 : 0}
                  stroke="none"
                  isAnimationActive={false}
                >
                  {chart.map((row) => (
                    <Cell key={row.id} fill={row.fill} />
                  ))}
                </Pie>
                <Tooltip
                  trigger={trigger}
                  isAnimationActive={false}
                  wrapperStyle={{ zIndex: 50 }}
                  content={({ active, payload }) => {
                    const exact = payload?.[0]?.payload as (typeof chart)[number] | undefined;
                    return active && exact ? (
                      <div className="max-w-[min(16rem,80vw)] rounded-xl border border-slate-200 bg-white p-3 text-sm leading-relaxed text-slate-900 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
                        <p className="mb-2 break-words font-medium">{exact.label}</p>
                        <p className="font-semibold tabular-nums">
                          {formatMoney(exact.amount, currency, language)}
                        </p>
                      </div>
                    ) : null;
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center">
              <span className="text-xs text-slate-500 dark:text-slate-400">{d("total")}</span>
              <span className="mt-1 max-w-[52%] break-words text-center text-sm font-semibold">
                <MoneyText value={total} currency={currency} />
              </span>
            </div>
          </ChartInteraction>
          <ul className="mt-4 max-h-48 space-y-3 overflow-y-auto pr-1">
            {chart.map((row) => (
              <li key={row.id} className="flex items-start justify-between gap-3 text-xs">
                <span className="flex min-w-0 items-start gap-2 leading-relaxed">
                  <i
                    className="mt-1 h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: row.fill }}
                  />
                  <CategoryName category={row} />
                </span>
                <span className="shrink-0 font-medium tabular-nums">
                  <MoneyText value={row.amount} currency={currency} />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
