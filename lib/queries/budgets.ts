import "server-only";
import { cache } from "react";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { calculateBudgetChain } from "@/lib/budget";
import { dashboardPeriod } from "@/lib/dashboard/math";
import { ensureBudgetPeriods } from "@/lib/budgets/service";
import type { BudgetSnapshot, BudgetStatus } from "@/lib/budgets/types";
export const getBudgetSnapshot = cache(
  async (userId: string, requestedZone: string, nowISO: string): Promise<BudgetSnapshot> => {
    const now = new Date(nowISO),
      { today, timeZone } = dashboardPeriod(now, requestedZone);
    const pendingRenewals = await ensureBudgetPeriods(userId, today);
    type Row = Omit<
      BudgetStatus,
      | "amount"
      | "spent"
      | "startDate"
      | "endDate"
      | "carryIn"
      | "limit"
      | "remaining"
      | "percent"
      | "state"
    > & {
      amount: Prisma.Decimal;
      spent: Prisma.Decimal;
      startDate: Date;
      endDate: Date;
    };
    const rows = await prisma.$queryRaw<Row[]>`
    SELECT b.id, b."categoryId", b.amount, b.currency, b.period, b."startDate", b."endDate",
      b.rollover, b.repeat, b."emailAlerts", b."isArchived", b.version, b."previousBudgetId",
      COALESCE(CASE WHEN p.id IS NOT NULL THEN p.name || ' → ' || c.name ELSE c.name END, 'Overall monthly budget') AS name,
      COALESCE(CASE WHEN p.id IS NOT NULL THEN p."nameMy" || ' → ' || c."nameMy" ELSE c."nameMy" END, 'တစ်လတာစုစုပေါင်းဘတ်ဂျက်') AS "nameMy", c.icon,
      COALESCE(s.spent, 0) AS spent
    FROM "Budget" b LEFT JOIN "Category" c ON c.id = b."categoryId" AND c."userId" = b."userId"
    LEFT JOIN "Category" p ON p.id = c."parentId" AND p."userId" = b."userId"
    LEFT JOIN LATERAL (
      SELECT SUM(t.amount) AS spent FROM "Transaction" t
      WHERE t."userId" = b."userId" AND t.currency = b.currency AND t.type = 'EXPENSE'
        AND (b."categoryId" IS NULL OR t."categoryId" = b."categoryId" OR EXISTS (
          SELECT 1 FROM "Category" child WHERE child.id = t."categoryId" AND child."userId" = b."userId" AND child."parentId" = b."categoryId"
        ))
        AND t."deletedAt" IS NULL AND t."transferGroupId" IS NULL
        AND t.date >= (b."startDate"::timestamp AT TIME ZONE ${timeZone})
        AND t.date < (b."endDate"::timestamp AT TIME ZONE ${timeZone}) AND t.date <= ${now}
    ) s ON TRUE WHERE b."userId" = ${userId} ORDER BY b."startDate", b.id`;
    return {
      pendingRenewals,
      rows: calculateBudgetChain(
        rows.map((row) => ({
          ...row,
          amount: row.amount.toFixed(2),
          spent: row.spent.toFixed(2),
          startDate: row.startDate.toISOString().slice(0, 10),
          endDate: row.endDate.toISOString().slice(0, 10),
        })),
      ),
    };
  },
);
