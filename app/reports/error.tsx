"use client";
import { ReportErrorMessage } from "@/components/reports/report-error";
export default function Error({ reset }: { reset: () => void }) {
  return <ReportErrorMessage code="serverError" reset={reset} />;
}
