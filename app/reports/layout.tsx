import { QuickEntrySection } from "@/components/dashboard/quick-entry-section";
import { redirect } from "next/navigation";
import { reportUser } from "@/lib/queries/reports";
import { TransactionError } from "@/lib/transactions/errors";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
export const dynamic = "force-dynamic";
export default async function ReportsLayout({ children }: { children: React.ReactNode }) {
  const user = await reportUser().catch((error: unknown) => {
    if (error instanceof TransactionError && error.status === 401) redirect("/login");
    throw error;
  });
  return (
    <DashboardShell language={user.language}>
      <QuickEntrySection>{children}</QuickEntrySection>
    </DashboardShell>
  );
}
