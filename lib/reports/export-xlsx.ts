import * as XLSX from "xlsx";
import type { Language } from "@/lib/dashboard/types";
import type { ReportData } from "./types";
import { reportTables } from "./export-tables";
export function exportReportXlsx(report: ReportData, language: Language): Buffer {
  const workbook = XLSX.utils.book_new();
  for (const table of reportTables(report, language)) {
    // Monetary strings stay strings, preserving values beyond Excel's 15 digits.
    // Formula-like text is a string cell (never a formula property).
    const sheet = XLSX.utils.aoa_to_sheet([...table.rows, ...(table.note ? [[table.note]] : [])]);
    if (table.note)
      sheet["!merges"] = [
        {
          s: { r: table.rows.length, c: 0 },
          e: { r: table.rows.length, c: Math.max(0, ...table.rows.map((row) => row.length - 1)) },
        },
      ];
    sheet["!cols"] = Array.from(
      { length: Math.max(1, ...table.rows.map((row) => row.length)) },
      (_, index) => ({ wch: index === 0 ? 30 : 22 }),
    );
    XLSX.utils.book_append_sheet(workbook, sheet, table.name);
  }
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx", compression: true }) as Buffer;
}
