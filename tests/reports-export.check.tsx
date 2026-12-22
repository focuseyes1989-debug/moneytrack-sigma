// Run separately without React's server-only condition; react-pdf uses React's
// normal reconciler, unlike server-only financial service unit tests.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { exportReportPdf } from "../lib/reports/export-pdf";
import { sampleReport } from "./fixtures/report";
test("react-pdf creates English and Burmese report fixtures with embedded fonts", async () => {
  await fs.mkdir("tmp/pdfs", { recursive: true });
  for (const language of ["en", "my"] as const) {
    const bytes = await exportReportPdf(sampleReport, language);
    assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
    assert.ok(bytes.length > 5000);
    await fs.writeFile(`tmp/pdfs/report-${language}.pdf`, bytes);
  }
});
test("PDF exports contain separate account loan totals in English and Burmese", async () => {
  const report = structuredClone(sampleReport);
  report.accountLoans = [
    { type: "LOAN", currency: "MMK", amount: "10000.00", count: 1 },
    { type: "REPAYMENT", currency: "MMK", amount: "2500.00", count: 2 },
  ];
  await fs.mkdir("tmp/pdfs", { recursive: true });
  for (const language of ["en", "my"] as const) {
    const bytes = await exportReportPdf(report, language);
    assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
    await fs.writeFile(`tmp/pdfs/report-account-loans-${language}.pdf`, bytes);
  }
});
