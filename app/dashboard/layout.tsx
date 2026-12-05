import { QuickEntrySection } from "@/components/dashboard/quick-entry-section";
import { getDashboardContext } from "@/lib/queries/dashboard";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
export const dynamic = "force-dynamic";
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getDashboardContext();
  return (
    <DashboardShell language={ctx.language}>
      <QuickEntrySection>{children}</QuickEntrySection>
    </DashboardShell>
  );
}
