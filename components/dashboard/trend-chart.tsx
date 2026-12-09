"use client";
import { useTooltipTrigger } from "@/components/charts/use-tooltip-trigger";
import { ChartInteraction, ChartTooltip as Tooltip } from "@/components/charts/chart-interaction";
import { formatCurrencyMoney as formatMoney } from "@/lib/currency-display";
import { useOverviewCurrency } from "./use-overview-currency";
import { ChartCurrencySelect } from "./chart-currency-select";
import { Line, LineChart, ResponsiveContainer, CartesianGrid, XAxis, YAxis } from "recharts";
import { Money, localeFor } from "@/lib/dashboard/math";
import type { Currency, TrendPoint } from "@/lib/dashboard/types";
import { useDashboardLanguage } from "./messages";
import { EmptyState, SectionHeading, panelClass } from "./ui";

export function TrendChart({
  datasets,
  preferredCurrency,
  userId,
}: {
  datasets: { currency: Currency; data: TrendPoint[] }[];
  preferredCurrency: Currency;
  userId: string;
}) {
  const trigger = useTooltipTrigger();
  const available = datasets.filter(({ data }) =>
    data.some((row) => new Money(row.income).gt(0) || new Money(row.expense).gt(0)),
  );
  const [selected, setSelected] = useOverviewCurrency(userId, "trend", preferredCurrency);
  const current = available.find((item) => item.currency === selected) ?? available[0];
  const data = current?.data ?? [];
  const currency = current?.currency ?? preferredCurrency;
  const { d, language } = useDashboardLanguage();
  const label = (month: string) =>
    new Intl.DateTimeFormat(localeFor(language), { month: "short", timeZone: "UTC" }).format(
      new Date(`${month}-01T00:00:00Z`),
    );
  const chart = data.map((row) => ({
    month: row.month,
    income: Number(row.income),
    expense: Number(row.expense),
  }));
  const hasData = data.some((row) => new Money(row.income).gt(0) || new Money(row.expense).gt(0));
  return (
    <section aria-label={d("trend")} className={`${panelClass} min-w-0 p-5 sm:p-6`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionHeading title={d("trend")} hint={d("sixMonths")} />
        <ChartCurrencySelect
          title={d("trend")}
          currencies={available.map((item) => item.currency)}
          value={currency}
          onChange={setSelected}
        />
        <div className="flex gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <i className="h-2 w-2 rounded-full bg-emerald-600" />
            {d("income")}
          </span>
          <span className="flex items-center gap-1.5">
            <i className="h-2 w-2 rounded-full bg-orange-500" />
            {d("expense")}
          </span>
        </div>
      </div>
      {!hasData ? (
        <EmptyState title={d("noTrend")} hint={d("noTrendHint")} />
      ) : (
        <ChartInteraction
          className="h-64 min-w-0 sm:h-72"
          role="img"
          aria-label={`${d("trend")} · ${currency}`}
        >
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <LineChart
              data={chart}
              margin={{ top: 15, right: 8, left: 0, bottom: 0 }}
              accessibilityLayer
            >
              <CartesianGrid
                strokeDasharray="4 5"
                vertical={false}
                stroke="var(--dashboard-grid)"
              />
              <XAxis
                dataKey="month"
                tickFormatter={label}
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
                dy={8}
              />
              <YAxis
                width={60}
                tickFormatter={(value: number) =>
                  new Intl.NumberFormat(localeFor(language), {
                    notation: "compact",
                    maximumFractionDigits: 1,
                  }).format(value)
                }
                tick={{ fontSize: 10, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                trigger={trigger}
                isAnimationActive={false}
                wrapperStyle={{ zIndex: 50 }}
                content={({ active, payload }) => {
                  const month = payload?.[0]?.payload?.month as string | undefined;
                  const exact = data.find((row) => row.month === month);
                  return active && exact ? (
                    <div className="w-max max-w-[min(20rem,80vw)] rounded-xl border border-slate-200 bg-white p-3 text-sm leading-relaxed text-slate-900 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
                      <p className="mb-2 break-words font-semibold">{label(exact.month)}</p>
                      <dl className="space-y-2">
                        {[
                          { name: d("income"), amount: exact.income },
                          { name: d("expense"), amount: exact.expense },
                        ].map((row) => (
                          <div
                            key={row.name}
                            className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"
                          >
                            <dt className="min-w-0 break-words text-slate-600 dark:text-slate-300">
                              {row.name}
                            </dt>
                            <dd className="min-w-0 break-words font-semibold tabular-nums">
                              {formatMoney(row.amount, currency, language)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  ) : null;
                }}
              />
              <Line
                type="monotone"
                dataKey="income"
                name={d("income")}
                stroke="#059669"
                strokeWidth={2.5}
                dot={{ r: 3, strokeWidth: 2 }}
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="expense"
                name={d("expense")}
                stroke="#f97316"
                strokeWidth={2.5}
                strokeDasharray="5 3"
                dot={{ r: 3, strokeWidth: 2 }}
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartInteraction>
      )}
      {hasData && (
        <details className="mt-4 text-xs text-slate-500 dark:text-slate-400">
          <summary className="cursor-pointer">{d("chartTable")}</summary>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left">
              <caption className="sr-only">{d("trend")}</caption>
              <thead>
                <tr>
                  <th className="p-2">{d("month")}</th>
                  <th className="p-2">{d("income")}</th>
                  <th className="p-2">{d("expense")}</th>
                </tr>
              </thead>
              <tbody>
                {data.map((row) => (
                  <tr key={row.month}>
                    <th className="p-2 font-normal">
                      {label(row.month)} {row.month.slice(0, 4)}
                    </th>
                    <td className="p-2">{formatMoney(row.income, currency, language)}</td>
                    <td className="p-2">{formatMoney(row.expense, currency, language)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  );
}
