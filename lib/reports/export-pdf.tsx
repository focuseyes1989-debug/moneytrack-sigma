import React from "react";
import path from "node:path";
import {
  Document,
  Page,
  Text,
  View,
  Svg,
  Rect,
  Path,
  Circle,
  Line,
  Font,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";
import type { Language } from "@/lib/dashboard/types";
import type { ReportData } from "./types";
import { reportTables } from "./export-tables";
import { reportLabels } from "./labels";
import { reportPlotSeries } from "./math";

let fontQueue: Promise<void> = Promise.resolve();
let documentNumber = 0;
async function registerDocumentFonts(family: string) {
  // Fontkit shaping data is mutable. Fresh sources prevent a prior document's
  // glyph positions from affecting a subsequent Burmese PDF in a warm process.
  Font.register({
    family,
    fonts: [
      {
        src: path.join(process.cwd(), "public/fonts/NotoSansMyanmar-Regular.ttf"),
        fontWeight: 400,
      },
      { src: path.join(process.cwd(), "public/fonts/NotoSansMyanmar-Bold.ttf"), fontWeight: 700 },
    ],
  });
  Font.registerHyphenationCallback((word) => [word]);
  await Promise.all([400, 700].map((fontWeight) => Font.load({ fontFamily: family, fontWeight })));
}
const styles = StyleSheet.create({
  page: {
    fontSize: 8,
    lineHeight: 1.7,
    paddingTop: 24,
    paddingBottom: 24,
    paddingHorizontal: 34,
    color: "#0f172a",
  },
  footer: { marginTop: 12, color: "#64748b" },
  title: { fontSize: 18, lineHeight: 1.9, fontWeight: 700, color: "#065f46", marginBottom: 14 },
  section: { fontSize: 11, fontWeight: 700, marginTop: 14, marginBottom: 7 },
  row: {
    flexDirection: "row",
    borderBottomWidth: 0.4,
    borderBottomColor: "#e2e8f0",
    paddingVertical: 4,
  },
  cell: { flexGrow: 1, flexBasis: 0, paddingHorizontal: 4, fontSize: 7 },
  chart: { width: "49%", borderWidth: 0.5, borderColor: "#e2e8f0", padding: 6, marginBottom: 6 },
});
function PdfChart({
  report,
  kind,
  language,
}: {
  report: ReportData;
  kind: "monthly" | "categories" | "daily" | "trends";
  language: Language;
}) {
  const t = reportLabels(language),
    plots = reportPlotSeries(report, t.other);
  const width = 220,
    height = 105,
    baseline = 100;
  const monthMax = Math.max(
    1,
    ...report.monthly.flatMap((row) => [Number(row.income), Number(row.expense)]),
  );
  const dailyMax = Math.max(1, ...report.daily.map((row) => Number(row.expense)));
  const stackMax = Math.max(
    1,
    ...plots.trends.map((row) =>
      Object.values(row.values).reduce((sum, value) => sum + Number(value), 0),
    ),
  );
  const total = plots.series.reduce((sum, row) => sum + Number(row.amount), 0);
  let angle = -Math.PI / 2;
  return (
    <View style={styles.chart} wrap={false}>
      <Text style={{ fontSize: 8, fontWeight: 700, marginBottom: 5 }}>{t[kind]}</Text>
      <Svg viewBox={`0 0 ${width} ${height}`} width="100%" height={80}>
        {kind !== "categories" && (
          <Line x1={0} x2={width} y1={baseline} y2={baseline} stroke="#cbd5e1" strokeWidth={0.6} />
        )}
        {kind === "monthly" &&
          report.monthly.map((row, i) => {
            const step = width / Math.max(1, report.monthly.length),
              bar = Math.max(1, step * 0.32);
            return (
              <React.Fragment key={row.month}>
                <Rect
                  x={i * step + step * 0.1}
                  y={baseline - (Number(row.income) / monthMax) * 90}
                  width={bar}
                  height={(Number(row.income) / monthMax) * 90}
                  fill="#059669"
                />
                <Rect
                  x={i * step + step * 0.5}
                  y={baseline - (Number(row.expense) / monthMax) * 90}
                  width={bar}
                  height={(Number(row.expense) / monthMax) * 90}
                  fill="#f97316"
                />
              </React.Fragment>
            );
          })}
        {kind === "daily" && (
          <Path
            d={report.daily
              .map(
                (row, i) =>
                  `${i === 0 ? "M" : "L"} ${report.daily.length === 1 ? width / 2 : (i / (report.daily.length - 1)) * width} ${baseline - (Number(row.expense) / dailyMax) * 90}`,
              )
              .join(" ")}
            stroke="#059669"
            strokeWidth={1.4}
            fill="none"
          />
        )}
        {kind === "daily" && report.daily.length === 1 && (
          <Circle
            cx={width / 2}
            cy={baseline - (Number(report.daily[0].expense) / dailyMax) * 90}
            r={3}
            fill="#059669"
          />
        )}
        {kind === "trends" &&
          plots.trends.map((row, i) => {
            const step = width / Math.max(1, plots.trends.length);
            let used = 0;
            return (
              <React.Fragment key={row.month}>
                {plots.series.map((series) => {
                  const barHeight = (Number(row.values[series.key]) / stackMax) * 90;
                  used += barHeight;
                  return (
                    <Rect
                      key={series.key}
                      x={i * step + 1}
                      y={baseline - used}
                      width={Math.max(1, step - 2)}
                      height={barHeight}
                      fill={series.color}
                    />
                  );
                })}
              </React.Fragment>
            );
          })}
        {kind === "categories" &&
          total > 0 &&
          plots.series.map((row) => {
            const span = (Number(row.amount) / total) * 2 * Math.PI,
              start = angle;
            angle += span;
            if (span >= Math.PI * 2 - 0.00001)
              return <Circle key={row.id} cx={110} cy={52} r={48} fill={row.color} />;
            return (
              <Path
                key={row.id}
                d={`M 110 52 L ${110 + Math.cos(start) * 48} ${52 + Math.sin(start) * 48} A 48 48 0 ${span > Math.PI ? 1 : 0} 1 ${110 + Math.cos(angle) * 48} ${52 + Math.sin(angle) * 48} Z`}
                fill={row.color}
              />
            );
          })}
        {kind === "categories" && <Circle cx={110} cy={52} r={30} fill="#ffffff" />}
      </Svg>
      <Text style={{ fontSize: 6, color: "#64748b", marginTop: 3 }}>
        {report.range.from} - {report.range.to} | {report.range.currency}
      </Text>
      {kind === "monthly" && (
        <View style={{ flexDirection: "row", gap: 8, marginTop: 3 }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View style={{ width: 5, height: 5, backgroundColor: "#059669", marginRight: 3 }} />
            <Text style={{ fontSize: 6 }}>{t.in}</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View style={{ width: 5, height: 5, backgroundColor: "#f97316", marginRight: 3 }} />
            <Text style={{ fontSize: 6 }}>{t.out}</Text>
          </View>
        </View>
      )}
      {(kind === "categories" || kind === "trends") && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 3 }}>
          {plots.series.map((row) => (
            <View
              key={row.key}
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginRight: 8,
                marginBottom: 2,
              }}
            >
              <View style={{ width: 5, height: 5, backgroundColor: row.color, marginRight: 3 }} />
              <Text style={{ fontSize: 6 }}>{language === "my" ? row.nameMy : row.name}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
function Table({ title, rows }: { title: string; rows: (string | number)[][] }) {
  const columns = Math.max(1, ...rows.map((row) => row.length));
  return (
    <View>
      <Text style={styles.section} minPresenceAhead={50}>
        {title}
      </Text>
      {rows.map((row, index) => (
        <View
          key={index}
          style={[styles.row, index === 0 ? { backgroundColor: "#f1f5f9" } : {}]}
          wrap={false}
        >
          {Array.from({ length: columns }, (_, column) => (
            <Text key={column} style={[styles.cell, index === 0 ? { fontWeight: 700 } : {}]}>
              {String(row[column] ?? "")}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}
async function renderDocument(
  report: ReportData,
  language: Language,
  family: string,
): Promise<Buffer> {
  const t = reportLabels(language),
    tables = reportTables(report, language);
  const Footer = () => (
    <View style={styles.footer}>
      <Text style={{ fontSize: 7 }}>
        {report.range.from} - {report.range.to} | {report.range.currency}
      </Text>
    </View>
  );
  return renderToBuffer(
    <Document title={`MoneyTrack ${t.title}`} author="MoneyTrack" language={language}>
      <Page size="A4" style={[styles.page, { fontFamily: family }]}>
        <View>
          <Text style={styles.title}>{t.title}</Text>
          <Text>
            {report.range.from} - {report.range.to} | {report.range.currency} |{" "}
            {report.range.timeZone}
          </Text>
          <Table title={t.summary} rows={tables[0].rows} />
          <Text style={{ fontSize: 6, marginTop: 7, color: "#64748b" }}>{t.comparisonHint}</Text>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              flexWrap: "wrap",
              marginTop: 12,
            }}
          >
            {(["monthly", "categories", "daily", "trends"] as const).map((kind) => (
              <PdfChart key={kind} kind={kind} report={report} language={language} />
            ))}
          </View>
          <Text style={{ fontSize: 6, color: "#64748b" }}>{t.pdfPrecision}</Text>
        </View>
        <Footer />
      </Page>
      <Page size="A4" style={[styles.page, { fontFamily: family }]}>
        <View>
          {tables
            .filter((table) => table.name === "Account loans")
            .map((table) => (
              <View key={table.name}>
                <Table title={table.title} rows={table.rows} />
                {table.note && (
                  <Text style={{ fontSize: 6, marginTop: 6, color: "#64748b" }}>{table.note}</Text>
                )}
              </View>
            ))}
          {tables
            .filter((table) => ["Categories", "Accounts", "Top 10"].includes(table.name))
            .map((table) => (
              <Table key={table.name} title={table.title} rows={table.rows} />
            ))}
        </View>
        <Footer />
      </Page>
    </Document>,
  );
}
export async function exportReportPdf(report: ReportData, language: Language): Promise<Buffer> {
  const previous = fontQueue;
  let release!: () => void;
  fontQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  const family = `MoneyTrackMyanmar-${++documentNumber}`;
  try {
    await registerDocumentFonts(family);
    return await renderDocument(report, language, family);
  } finally {
    delete Font.getRegisteredFonts()[family];
    release();
  }
}
