import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { TransactionError } from "@/lib/transactions/errors";
import {
  categorySchema,
  categoryStateSchema,
  categoryReorderSchema,
  normalizedCategoryName,
} from "./validation";

const counts = { transactions: true, budgets: true, recurringRules: true, children: true } as const;
async function lock(tx: Prisma.TransactionClient, userId: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
}
async function owned(tx: Prisma.TransactionClient, userId: string, id: string) {
  const category = await tx.category.findFirst({
    where: { id, userId },
    include: { _count: { select: counts } },
  });
  if (!category) throw new TransactionError("notFound", 404);
  if (category.isSystem) throw new TransactionError("systemLocked", 403);
  return category;
}
const referenced = (category: {
  _count: { transactions: number; budgets: number; recurringRules: number };
}) => Object.values(category._count).some((value) => value > 0);
async function bumpOrder(tx: Prisma.TransactionClient, userId: string) {
  const user = await tx.user.update({
    where: { id: userId },
    data: { categoryOrderVersion: { increment: 1 } },
    select: { categoryOrderVersion: true },
  });
  return user.categoryOrderVersion;
}
export async function saveCategory(userId: string, raw: unknown, id?: string) {
  const parsed = categorySchema.safeParse(raw);
  if (!parsed.success)
    throw new TransactionError("invalidInput", 400, parsed.error.flatten().fieldErrors);
  const value = parsed.data;
  return prisma.$transaction(async (tx) => {
    await lock(tx, userId);
    const previous = id ? await owned(tx, userId, id) : null;
    const parentId =
      value.parentId === undefined ? (previous?.parentId ?? null) : value.parentId || null;
    if (parentId) {
      const parent = await tx.category.findFirst({
        where: {
          id: parentId,
          userId,
          type: value.type,
          parentId: null,
          isArchived: false,
          isSystem: false,
        },
      });
      if (!parent || parentId === id || (previous?._count.children ?? 0) > 0)
        throw new TransactionError("invalidParent", 409);
    }
    if (previous && previous.version !== value.version) throw new TransactionError("conflict", 409);
    if (previous && previous.type !== value.type && referenced(previous))
      throw new TransactionError("typeLocked", 409);
    const categories = await tx.category.findMany({
      where: { userId },
      select: { id: true, name: true, type: true, position: true },
    });
    if (!previous && categories.length >= 1000) throw new TransactionError("categoryLimit", 409);
    if (
      categories.some(
        (row) =>
          row.id !== id &&
          row.type === value.type &&
          normalizedCategoryName(row.name) === normalizedCategoryName(value.name),
      )
    )
      throw new TransactionError("duplicateName", 409);
    const position =
      previous?.type === value.type
        ? previous.position
        : Math.max(
            -1,
            ...categories.filter((row) => row.type === value.type).map((row) => row.position),
          ) + 1;
    const data = {
      name: value.name,
      nameMy: value.nameMy || value.name,
      type: value.type,
      icon: value.icon,
      color: value.color,
      parentId,
      position,
    };
    try {
      const category = previous
        ? await tx.category.update({
            where: { id: previous.id },
            data: { ...data, version: { increment: 1 } },
          })
        : await tx.category.create({ data: { ...data, userId } });
      return { id: category.id, orderVersion: await bumpOrder(tx, userId), code: "saved" };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
        throw new TransactionError("duplicateName", 409);
      throw error;
    }
  });
}
export async function setCategoryArchived(userId: string, id: string, raw: unknown) {
  const parsed = categoryStateSchema.safeParse(raw);
  if (!parsed.success) throw new TransactionError("invalidInput");
  return prisma.$transaction(async (tx) => {
    await lock(tx, userId);
    const category = await owned(tx, userId, id);
    if (category.version !== parsed.data.version) throw new TransactionError("conflict", 409);
    if (
      parsed.data.isArchived &&
      (await tx.category.count({ where: { userId, parentId: id, isArchived: false } }))
    )
      throw new TransactionError("groupHasChildren", 409);
    if (
      !parsed.data.isArchived &&
      category.parentId &&
      !(await tx.category.findFirst({
        where: { id: category.parentId, userId, isArchived: false },
      }))
    )
      throw new TransactionError("invalidParent", 409);
    await tx.category.update({
      where: { id },
      data: { isArchived: parsed.data.isArchived, version: { increment: 1 } },
    });
    if (parsed.data.isArchived)
      await tx.recurringRule.updateMany({
        where: { userId, categoryId: id, isActive: true },
        data: { isActive: false, version: { increment: 1 } },
      });
    return {
      code: parsed.data.isArchived ? "archived" : "restored",
      orderVersion: await bumpOrder(tx, userId),
    };
  });
}
export async function deleteCategory(userId: string, id: string) {
  return prisma.$transaction(async (tx) => {
    await lock(tx, userId);
    const category = await owned(tx, userId, id);
    if (category.isDefault) throw new TransactionError("defaultLocked", 403);
    if (await tx.category.count({ where: { userId, parentId: id, isArchived: false } }))
      throw new TransactionError("groupHasChildren", 409);
    if (referenced(category)) {
      await tx.category.update({
        where: { id },
        data: { isArchived: true, version: { increment: 1 } },
      });
      await tx.recurringRule.updateMany({
        where: { userId, categoryId: id, isActive: true },
        data: { isActive: false, version: { increment: 1 } },
      });
      return { code: "archived", orderVersion: await bumpOrder(tx, userId) };
    }
    await tx.category.delete({ where: { id } });
    return { code: "deleted", orderVersion: await bumpOrder(tx, userId) };
  });
}
export async function reorderCategories(userId: string, raw: unknown) {
  const parsed = categoryReorderSchema.safeParse(raw);
  if (!parsed.success) throw new TransactionError("invalidOrder");
  return prisma.$transaction(
    async (tx) => {
      await lock(tx, userId);
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { categoryOrderVersion: true },
      });
      if (!user || user.categoryOrderVersion !== parsed.data.orderVersion)
        throw new TransactionError("orderConflict", 409);
      const rows = await tx.category.findMany({
        where: { userId, type: parsed.data.type, isArchived: false, isSystem: false },
        select: { id: true },
      });
      const expected = new Set(rows.map((row) => row.id));
      if (rows.length !== parsed.data.ids.length || parsed.data.ids.some((id) => !expected.has(id)))
        throw new TransactionError("invalidOrder");
      if (parsed.data.ids.length)
        await tx.$executeRaw(Prisma.sql`
      UPDATE "Category" c SET position = ordered.position, "updatedAt" = NOW()
      FROM (VALUES ${Prisma.join(parsed.data.ids.map((id, position) => Prisma.sql`(${id}, ${position}::integer)`))}) AS ordered(id, position)
      WHERE c.id = ordered.id AND c."userId" = ${userId}`);
      return { code: "reordered", orderVersion: await bumpOrder(tx, userId) };
    },
    { timeout: 15000 },
  );
}
