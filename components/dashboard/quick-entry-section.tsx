import { getDashboardActionOptions, getDashboardContext } from "@/lib/queries/dashboard";
import { QuickEntryProvider } from "./quick-entry";

/** Shared authenticated quick entry, using current accounts and categories. */
export async function QuickEntrySection({ children }: { children: React.ReactNode }) {
  const ctx = await getDashboardContext();
  const options = await getDashboardActionOptions(ctx);
  return (
    <QuickEntryProvider options={options} currency={ctx.currency} today={ctx.today}>
      {children}
    </QuickEntryProvider>
  );
}
