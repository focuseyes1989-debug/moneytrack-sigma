import "server-only";
import { PrismaClient } from "@prisma/client";

const globalDb = globalThis as unknown as { moneytrackPrisma?: PrismaClient };
export const prisma = globalDb.moneytrackPrisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") globalDb.moneytrackPrisma = prisma;
