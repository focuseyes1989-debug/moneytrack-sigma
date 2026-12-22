import "server-only";
import { createHash } from "node:crypto";
import { parse } from "csv-parse/sync";
import { formatInTimeZone } from "date-fns-tz";
import { prisma } from "@/lib/prisma";
import { TransactionError } from "@/lib/transactions/errors";
import type { TransactionUser } from "@/lib/transactions/access";
import { transactionSchema } from "@/lib/transactions/validation";
import { writeTransaction } from "@/lib/transactions/service";
import { buildCsv } from "@/lib/transactions/pure";
import { notificationSelect } from "@/lib/notifications/service";
import { deleteUserSchema, importSchema } from "./validation";
import { ownerLock, requireProof } from "./security";
import { categoryPath, categoryParentSelect } from "@/lib/categories/hierarchy";

export async function exportData(user: TransactionUser, format: "json" | "csv") {
  return prisma.$transaction(
    async (tx) => {
      const where = { userId: user.id };
      const counts = await Promise.all([
        tx.transaction.count({ where }),
        tx.notification.count({ where }),
        tx.category.count({ where }),
        tx.budget.count({ where }),
        tx.recurringRule.count({ where }),
        tx.attachment.count({ where }),
        tx.tag.count({ where }),
        tx.debt.count({ where }),
        tx.debtPayment.count({ where }),
        tx.accountLoan.count({ where }),
        tx.accountLoanPayment.count({ where }),
      ]);
      if (counts.reduce((a, b) => a + b, 0) > 20000)
        throw new TransactionError("exportTooLarge", 413);
      const [
        profile,
        accounts,
        categories,
        transactions,
        budgets,
        recurringRules,
        tags,
        attachments,
        notifications,
        debts,
        debtPayments,
        accountLoans,
        accountLoanPayments,
      ] = await Promise.all([
        tx.user.findUniqueOrThrow({
          where: { id: user.id },
          select: {
            name: true,
            email: true,
            image: true,
            currency: true,
            language: true,
            theme: true,
            timeZone: true,
            dateFormat: true,
            firstDayOfWeek: true,
            emailNotifications: true,
            budgetEmails: true,
            recurringEmails: true,
            summaryEmails: true,
            budgetInApp: true,
            recurringInApp: true,
            summaryInApp: true,
            createdAt: true,
          },
        }),
        tx.financialAccount.findMany({ where }),
        tx.category.findMany({ where }),
        tx.transaction.findMany({
          where,
          include: { tags: { select: { tagId: true } } },
          orderBy: [{ date: "asc" }, { id: "asc" }],
        }),
        tx.budget.findMany({ where }),
        tx.recurringRule.findMany({ where }),
        tx.tag.findMany({ where }),
        tx.attachment.findMany({
          where,
          select: {
            id: true,
            contentType: true,
            size: true,
            ready: true,
            createdAt: true,
          },
        }),
        tx.notification.findMany({ where, select: notificationSelect }),
        tx.debt.findMany({ where }),
        tx.debtPayment.findMany({ where }),
        tx.accountLoan.findMany({ where }),
        tx.accountLoanPayment.findMany({ where }),
      ]);
      const data = {
        version: 1,
        exportedAt: new Date().toISOString(),
        profile,
        accounts,
        categories,
        transactions,
        budgets,
        recurringRules,
        tags,
        attachments,
        notifications,
        debts,
        debtPayments,
        accountLoans,
        accountLoanPayments,
      };
      if (format === "json") return JSON.stringify(data, null, 2);
      const rows: string[][] = [
        [
          "recordType",
          "id",
          "date",
          "type",
          "amount",
          "currency",
          "account",
          "toAccount",
          "category",
          "note",
          "tags",
          "data",
        ],
      ];
      const accountMap = new Map(accounts.map((a) => [a.id, a.name])),
        categoryMap = new Map(
          categories.map((c) => [
            c.id,
            categoryPath({ ...c, parent: categories.find((parent) => parent.id === c.parentId) })
              .name,
          ]),
        ),
        tagMap = new Map(tags.map((t) => [t.id, t.name]));
      for (const [kind, items] of Object.entries({
        profile: [profile],
        accounts,
        categories,
        budgets,
        recurringRules,
        tags,
        attachments,
        notifications,
        debts,
        debtPayments,
        accountLoans,
        accountLoanPayments,
      }))
        for (const item of items)
          rows.push([
            kind,
            "id" in item ? String(item.id) : "",
            ...Array(9).fill(""),
            JSON.stringify(item),
          ]);
      const peers = new Map(
        transactions
          .filter((t) => t.transferGroupId && t.type === "INCOME" && !t.deletedAt)
          .map((t) => [t.transferGroupId, t]),
      );
      for (const t of transactions) {
        const peer = t.transferGroupId ? peers.get(t.transferGroupId) : undefined;
        rows.push([
          t.deletedAt
            ? "deleted-transaction"
            : t.transferGroupId && t.type === "INCOME"
              ? "transfer-peer"
              : "transaction",
          t.id,
          formatInTimeZone(t.date, user.timeZone, "yyyy-MM-dd"),
          t.transferGroupId ? "TRANSFER" : t.type,
          t.amount.toFixed(2),
          t.currency,
          accountMap.get(t.accountId) ?? "",
          peer ? (accountMap.get(peer.accountId) ?? "") : "",
          categoryMap.get(t.categoryId) ?? "",
          t.note ?? "",
          JSON.stringify(t.tags.map((tag) => tagMap.get(tag.tagId))),
          JSON.stringify(t),
        ]);
      }
      return buildCsv(rows);
    },
    { isolationLevel: "RepeatableRead", timeout: 30000 },
  );
}
export function parseImportCsv(csv: string) {
  let rows: Record<string, string>[];
  try {
    rows = parse(csv, {
      bom: true,
      columns: (headers: string[]) => {
        if (
          new Set(headers).size !== headers.length ||
          !["date", "type", "amount", "currency", "account"].every((k) => headers.includes(k))
        )
          throw new Error("Headers");
        return headers;
      },
      skip_empty_lines: true,
      max_record_size: 16384,
      relax_column_count: false,
    });
  } catch {
    throw new TransactionError("invalidCsv");
  }
  rows = rows.filter((r) => !r.recordType || r.recordType === "transaction");
  if (!rows.length || rows.length > 100) throw new TransactionError("importRowLimit");
  return rows;
}
export async function importData(user: TransactionUser, raw: unknown) {
  const parsed = importSchema.safeParse(raw);
  if (!parsed.success) throw new TransactionError("invalidInput");
  const { batchId, csv } = parsed.data,
    rows = parseImportCsv(csv),
    digest = createHash("sha256").update(csv).digest("hex");
  return prisma.$transaction(
    async (tx) => {
      await ownerLock(tx, user.id);
      const previous = await tx.importBatch.findUnique({
        where: { id: batchId },
      });
      if (previous) {
        if (previous.userId !== user.id || previous.digest !== digest)
          throw new TransactionError("conflict", 409);
        return previous.count;
      }
      const [accounts, categories] = await Promise.all([
        tx.financialAccount.findMany({
          where: { userId: user.id, isArchived: false },
        }),
        tx.category.findMany({
          where: { userId: user.id, isArchived: false, isSystem: false },
          include: { parent: { select: categoryParentSelect } },
        }),
      ]);
      const values = rows.map((r, index) => {
        const account = accounts.find((a) => a.name === r.account && a.currency === r.currency),
          target = accounts.find((a) => a.name === r.toAccount && a.currency === r.currency),
          category = categories.find(
            (c) =>
              c.type === r.type && (c.name === r.category || categoryPath(c).name === r.category),
          );
        const bytes = createHash("sha256").update(`${batchId}/${index}`).digest("hex").slice(0, 32),
          requestKey = `${bytes.slice(0, 8)}-${bytes.slice(8, 12)}-4${bytes.slice(13, 16)}-8${bytes.slice(17, 20)}-${bytes.slice(20)}`;
        let tags: unknown = [];
        try {
          tags = r.tags ? (r.tags.startsWith("[") ? JSON.parse(r.tags) : r.tags.split("|")) : [];
        } catch {
          throw new TransactionError("invalidCsv");
        }
        const result = transactionSchema.safeParse({
          kind: r.type,
          requestKey,
          amount: r.amount,
          currency: r.currency,
          accountId: account?.id ?? "",
          toAccountId: target?.id ?? "",
          categoryId: category?.id ?? "",
          date: r.date,
          note: r.note ?? "",
          tags,
        });
        if (!result.success || r.date > user.today)
          throw new TransactionError("invalidCsvRow", 400, {
            row: [String(index + 2)],
          });
        return result.data;
      });
      for (const value of values) await writeTransaction(user, value, undefined, tx);
      await tx.importBatch.create({
        data: { id: batchId, userId: user.id, digest, count: values.length },
      });
      return values.length;
    },
    { timeout: 45000 },
  );
}
export async function deleteUser(userId: string, deviceId: string, raw: unknown) {
  const parsed = deleteUserSchema.safeParse(raw);
  if (!parsed.success) throw new TransactionError("invalidInput");
  await prisma.$transaction(
    async (tx) => {
      await ownerLock(tx, userId);
      await requireProof(tx, userId, deviceId, parsed.data);
      const attachments = await tx.attachment.findMany({
        where: { userId },
        select: { pathname: true },
      });
      for (const row of attachments)
        await tx.blobDeletion.upsert({
          where: { pathname: row.pathname },
          create: { pathname: row.pathname },
          update: {},
        });
      await tx.accountLoanPayment.deleteMany({ where: { userId } });
      await tx.accountLoan.deleteMany({ where: { userId } });
      await tx.debtPayment.deleteMany({ where: { userId } });
      await tx.debt.deleteMany({ where: { userId } });
      await tx.transaction.deleteMany({ where: { userId } });
      await tx.budgetNotification.deleteMany({ where: { userId } });
      await tx.budget.updateMany({
        where: { userId },
        data: { previousBudgetId: null },
      });
      await tx.budget.deleteMany({ where: { userId } });
      await tx.recurringRule.deleteMany({ where: { userId } });
      await tx.financialAccount.deleteMany({ where: { userId } });
      await tx.category.updateMany({
        where: { userId, parentId: { not: null } },
        data: { parentId: null },
      });
      await tx.category.deleteMany({ where: { userId } });
      await tx.tag.deleteMany({ where: { userId } });
      await tx.attachment.deleteMany({ where: { userId } });
      await tx.user.delete({ where: { id: userId } });
    },
    { timeout: 45000 },
  );
}
