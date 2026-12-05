import { QuickEntrySection } from "@/components/dashboard/quick-entry-section";
import { redirect } from "next/navigation";
import { transactionUser } from "@/lib/transactions/access";
import { TransactionError } from "@/lib/transactions/errors";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { SettingsNavigation } from "@/components/settings/navigation";
export const dynamic = "force-dynamic";
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const user = await transactionUser().catch((error: unknown) => {
    if (error instanceof TransactionError && error.status === 401) redirect("/login");
    throw error;
  });
  return (
    <DashboardShell language={user.language}>
      <QuickEntrySection>
        <SettingsNavigation>{children}</SettingsNavigation>
      </QuickEntrySection>
    </DashboardShell>
  );
}
