import { upcomingOccurrences } from "@/lib/queries/recurring";
import type { DashboardContext } from "@/lib/dashboard/types";
import { UpcomingList } from "./upcoming-list";
export async function UpcomingSection({ ctx }: { ctx: DashboardContext }) {
  return <UpcomingList items={await upcomingOccurrences(ctx.userId, ctx.now)} />;
}
