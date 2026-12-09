"use client";
import { useTooltipTrigger } from "@/components/charts/use-tooltip-trigger";
import { ChartInteraction, ChartTooltip as Tooltip } from "@/components/charts/chart-interaction";
import { formatCurrencyMoney as formatMoney } from "@/lib/currency-display";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import type { ReportData } from "@/lib/reports/types";
import { reportPlotSeries } from "@/lib/reports/math";
import { localeFor } from "@/lib/dashboard/math";
import { EmptyState, panelClass } from "@/components/dashboard/ui";
import { useReportLanguage } from "./language";

function ChartFrame({
  title,
  hint,
  empty,
  children,
}: {
  title: string;
  hint?: string;
  empty: boolean;
  children: React.ReactNode;
}) {
  const { t } = useReportLanguage();
  return (
    <section className={`${panelClass} report-panel p-5 sm:p-6`}>
      <h2 className="text-base font-semibold leading-loose">{title}</h2>
      {hint && (
        <p className="mt-1 text-xs leading-loose text-slate-500 dark:text-slate-400">{hint}</p>
      )}
      {empty ? (
        <EmptyState title={t.noActivity} hint={t.emptyHint} />
      ) : (
        <ChartInteraction className="mt-5 h-72 min-w-0" role="group" aria-label={title}>
          {children}
        </ChartInteraction>
      )}
    </section>
  );
}
function Tip({
  title,
  rows,
  currency,
}: {
  title: string;
  rows: { label: string; amount: string }[];
  currency: ReportData["range"]["currency"];
}) {
  const { language } = useReportLanguage();
  return (
    <div className="w-max max-w-[min(20rem,80vw)] rounded-xl border border-slate-200 bg-white p-3 text-sm leading-relaxed text-slate-900 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
      <p className="mb-2 break-words font-semibold">{title}</p>
      <dl className="space-y-2">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"
          >
            <dt className="min-w-0 break-words text-slate-600 dark:text-slate-300">{row.label}</dt>
            <dd className="min-w-0 break-words font-semibold tabular-nums">
              {formatMoney(row.amount, currency, language)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
export function MonthlyReportChart({ report }: { report: ReportData }) {
  const trigger = useTooltipTrigger();
  const { t, language } = useReportLanguage();
  const data = report.monthly.map((row) => ({
    ...row,
    income: Number(row.income),
    expense: Number(row.expense),
  }));
  const compact = (value: number) =>
    new Intl.NumberFormat(localeFor(language), {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value);
  return (
    <ChartFrame title={t.monthly} empty={report.summary.count === 0}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={data} accessibilityLayer margin={{ left: 0, right: 10, bottom: 10 }}>
          <CartesianGrid vertical={false} stroke="var(--dashboard-grid)" strokeDasharray="4 4" />
          <XAxis
            dataKey="month"
            tick={{ fontSize: 10, fill: "#64748b" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tickFormatter={compact}
            tick={{ fontSize: 10, fill: "#64748b" }}
            width={55}
            axisLine={false}
            tickLine={false}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Tooltip
            trigger={trigger}
            wrapperStyle={{ zIndex: 50 }}
            content={({ active, payload }) => {
              const key = payload?.[0]?.payload?.month as string | undefined;
              const row = report.monthly.find((item) => item.month === key);
              return active && row ? (
                <Tip
                  title={row.month}
                  rows={[
                    { label: t.in, amount: row.income },
                    { label: t.out, amount: row.expense },
                  ]}
                  currency={report.range.currency}
                />
              ) : null;
            }}
          />
          <Bar
            dataKey="income"
            name={t.in}
            fill="#059669"
            radius={[3, 3, 0, 0]}
            isAnimationActive={false}
          />
          <Bar
            dataKey="expense"
            name={t.out}
            fill="#f97316"
            radius={[3, 3, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
export function CategoryReportChart({ report }: { report: ReportData }) {
  const trigger = useTooltipTrigger();
  const { t, language } = useReportLanguage();
  const plots = reportPlotSeries(report, t.other);
  const data = plots.series.map((row) => ({
    ...row,
    value: Number(row.amount),
    label: language === "my" ? row.nameMy : row.name,
  }));
  return (
    <ChartFrame title={t.categories} hint={t.stackHint} empty={!report.categories.length}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <PieChart accessibilityLayer>
          <Pie
            data={data}
            dataKey="value"
            nameKey="label"
            innerRadius="50%"
            outerRadius="75%"
            paddingAngle={data.length > 1 ? 2 : 0}
            stroke="none"
            isAnimationActive={false}
          >
            {data.map((row) => (
              <Cell key={row.key} fill={row.color} />
            ))}
          </Pie>
          <Legend wrapperStyle={{ fontSize: 10 }} />
          <Tooltip
            trigger={trigger}
            wrapperStyle={{ zIndex: 50 }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as (typeof data)[number] | undefined;
              return active && row ? (
                <Tip
                  title={row.label}
                  rows={[{ label: t.amount, amount: row.amount }]}
                  currency={report.range.currency}
                />
              ) : null;
            }}
          />
        </PieChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
export function DailyReportChart({ report }: { report: ReportData }) {
  const trigger = useTooltipTrigger();
  const { t, language } = useReportLanguage();
  const data = report.daily.map((row) => ({
    date: row.date,
    value: Number(row.expense),
    exact: row.expense,
  }));
  return (
    <ChartFrame title={t.daily} empty={!report.categories.length}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <LineChart data={data} accessibilityLayer margin={{ left: 0, right: 12, bottom: 10 }}>
          <CartesianGrid vertical={false} stroke="var(--dashboard-grid)" strokeDasharray="4 4" />
          <XAxis
            dataKey="date"
            tickFormatter={(value: string) => value.slice(5)}
            minTickGap={40}
            tick={{ fontSize: 10, fill: "#64748b" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            width={55}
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
            wrapperStyle={{ zIndex: 50 }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as (typeof data)[number] | undefined;
              return active && row ? (
                <Tip
                  title={row.date}
                  rows={[{ label: t.out, amount: row.exact }]}
                  currency={report.range.currency}
                />
              ) : null;
            }}
          />
          <Line
            type="linear"
            dataKey="value"
            name={t.out}
            stroke="#059669"
            strokeWidth={2}
            dot={data.length === 1 ? { r: 4 } : false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
export function StackedCategoryChart({ report }: { report: ReportData }) {
  const trigger = useTooltipTrigger();
  const { t, language } = useReportLanguage();
  const plots = reportPlotSeries(report, t.other);
  const data = plots.trends.map((row) => ({
    month: row.month,
    ...Object.fromEntries(Object.entries(row.values).map(([key, value]) => [key, Number(value)])),
  }));
  return (
    <ChartFrame title={t.trends} hint={t.stackHint} empty={!report.categories.length}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={data} accessibilityLayer margin={{ left: 0, right: 10, bottom: 10 }}>
          <CartesianGrid vertical={false} stroke="var(--dashboard-grid)" strokeDasharray="4 4" />
          <XAxis
            dataKey="month"
            tick={{ fontSize: 10, fill: "#64748b" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            width={55}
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
          <Legend wrapperStyle={{ fontSize: 10 }} />
          <Tooltip
            trigger={trigger}
            wrapperStyle={{ zIndex: 50 }}
            content={({ active, payload }) => {
              const month = payload?.[0]?.payload?.month as string | undefined;
              const row = plots.trends.find((item) => item.month === month);
              return active && row ? (
                <Tip
                  title={row.month}
                  rows={plots.series.map((series) => ({
                    label: language === "my" ? series.nameMy : series.name,
                    amount: row.values[series.key],
                  }))}
                  currency={report.range.currency}
                />
              ) : null;
            }}
          />
          {plots.series.map((series) => (
            <Bar
              key={series.key}
              dataKey={series.key}
              name={language === "my" ? series.nameMy : series.name}
              stackId="categories"
              fill={series.color}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
