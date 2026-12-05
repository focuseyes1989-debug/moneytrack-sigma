import "server-only";
import { categoryPath, categoryParentSelect } from "@/lib/categories/hierarchy";
import { addDays } from "date-fns";
import { UTCDate } from "@date-fns/utc";
import { prisma } from "@/lib/prisma";
import { anchorOf, futureOccurrence, occurrenceAt } from "@/lib/recurring/schedule";
import { formatInTimeZone } from "date-fns-tz";
export async function listRules(userId: string) {
  const rows = await prisma.recurringRule.findMany({
    where: { userId, deletedAt: null },
    include: {
      account: { select: { name: true } },
      category: { select: { name: true, nameMy: true, parent: { select: categoryParentSelect } } },
    },
    orderBy: { nextRunAt: "asc" },
    take: 100,
  });
  return rows.map((r) => ({
    id: r.id,
    version: r.version,
    name: r.name,
    type: r.type,
    amount: r.amount.toFixed(2),
    currency: r.currency,
    accountId: r.accountId,
    categoryId: r.categoryId,
    accountName: r.account.name,
    categoryName: categoryPath(r.category).name,
    categoryNameMy: categoryPath(r.category).nameMy,
    note: r.note ?? "",
    frequency: r.frequency,
    interval: r.interval,
    timeZone: r.timeZone,
    scheduleTime: r.scheduleTime,
    startDate: anchorOf(r),
    endDate: r.endsAt ? formatInTimeZone(r.endsAt, r.timeZone, "yyyy-MM-dd") : "",
    nextRunAt: r.nextRunAt.toISOString(),
    isActive: r.isActive,
    failureCode: r.failureCode,
    isTransfer: (r.transactionTemplate as { kind?: string } | null)?.kind === "TRANSFER",
  }));
}
export type RuleRow = Awaited<ReturnType<typeof listRules>>[number];
export async function upcomingOccurrences(userId: string, now = new Date()) {
  const until = addDays(new UTCDate(now), 30);
  const rules = await prisma.recurringRule.findMany({
    where: { userId, deletedAt: null, isActive: true },
    orderBy: { nextRunAt: "asc" },
    take: 100,
  });
  const items: {
    id: string;
    name: string;
    amount: string;
    currency: "MMK" | "USD" | "THB";
    type: string;
    date: string;
    timeZone: string;
  }[] = [];
  for (const rule of rules) {
    let index = futureOccurrence(rule, now, rule.occurrenceIndex).index;
    for (let n = 0; n < 31; n++, index++) {
      const at = occurrenceAt(rule, index);
      if (at > until || (rule.endsAt && at > rule.endsAt)) break;
      items.push({
        id: `${rule.id}/${index}`,
        name: rule.name,
        amount: rule.amount.toFixed(2),
        currency: rule.currency,
        type: rule.type,
        date: at.toISOString(),
        timeZone: rule.timeZone,
      });
    }
  }
  return items.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 50);
}
