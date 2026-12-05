import { Prisma, PrismaClient, TransactionType } from "@prisma/client";

const categories = [
  {
    name: "Food",
    nameMy: "အစားအသောက်",
    type: TransactionType.EXPENSE,
    icon: "utensils",
    color: "#F97316",
  },
  {
    name: "Transport",
    nameMy: "သွားလာရေး",
    type: TransactionType.EXPENSE,
    icon: "bus",
    color: "#3B82F6",
  },
  {
    name: "Rent",
    nameMy: "အိမ်ငှားခ",
    type: TransactionType.EXPENSE,
    icon: "house",
    color: "#8B5CF6",
  },
  {
    name: "Utilities",
    nameMy: "မီတာနှင့်ဝန်ဆောင်ခ",
    type: TransactionType.EXPENSE,
    icon: "zap",
    color: "#EAB308",
  },
  {
    name: "Shopping",
    nameMy: "ဈေးဝယ်ခြင်း",
    type: TransactionType.EXPENSE,
    icon: "shopping-bag",
    color: "#EC4899",
  },
  {
    name: "Health",
    nameMy: "ကျန်းမာရေး",
    type: TransactionType.EXPENSE,
    icon: "heart-pulse",
    color: "#EF4444",
  },
  {
    name: "Education",
    nameMy: "ပညာရေး",
    type: TransactionType.EXPENSE,
    icon: "graduation-cap",
    color: "#06B6D4",
  },
  {
    name: "Entertainment",
    nameMy: "ဖျော်ဖြေရေး",
    type: TransactionType.EXPENSE,
    icon: "film",
    color: "#A855F7",
  },
  {
    name: "Other Expense",
    nameMy: "အခြားအသုံးစရိတ်",
    type: TransactionType.EXPENSE,
    icon: "ellipsis",
    color: "#64748B",
  },
  {
    name: "Salary",
    nameMy: "လစာ",
    type: TransactionType.INCOME,
    icon: "briefcase",
    color: "#22C55E",
  },
  {
    name: "Freelance",
    nameMy: "အလွတ်တန်းဝင်ငွေ",
    type: TransactionType.INCOME,
    icon: "laptop",
    color: "#14B8A6",
  },
  {
    name: "Business",
    nameMy: "စီးပွားရေးဝင်ငွေ",
    type: TransactionType.INCOME,
    icon: "store",
    color: "#10B981",
  },
  {
    name: "Gift",
    nameMy: "လက်ဆောင်ရငွေ",
    type: TransactionType.INCOME,
    icon: "gift",
    color: "#D946EF",
  },
  {
    name: "Other Income",
    nameMy: "အခြားဝင်ငွေ",
    type: TransactionType.INCOME,
    icon: "plus",
    color: "#84CC16",
  },
] satisfies Array<
  Pick<Prisma.CategoryCreateManyInput, "name" | "nameMy" | "type" | "icon" | "color">
>;

// Reusable inside a registration transaction. Idempotent; preserves user edits
// to existing names, colors and icons. PostgreSQL handles concurrent seed calls.
export async function seedDefaultCategories(
  db: Prisma.TransactionClient,
  userId: string,
): Promise<number> {
  const existing = await db.category.findMany({
    where: { userId },
    select: { type: true, position: true },
  });
  const next = {
    INCOME:
      Math.max(-1, ...existing.filter((row) => row.type === "INCOME").map((row) => row.position)) +
      1,
    EXPENSE:
      Math.max(-1, ...existing.filter((row) => row.type === "EXPENSE").map((row) => row.position)) +
      1,
  };
  const result = await db.category.createMany({
    data: categories.map((category) => ({
      ...category,
      userId,
      isDefault: true,
      position: next[category.type]++,
    })),
    skipDuplicates: true,
  });
  return result.count;
}

async function main(): Promise<void> {
  const email = process.env.SEED_USER_EMAIL?.trim();
  if (!email) {
    throw new Error("Set SEED_USER_EMAIL to an existing user email. No demo login is created.");
  }

  const prisma = new PrismaClient();
  try {
    const count = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { email }, select: { id: true } });
      if (!user) throw new Error("Seed user not found. Register the user before seeding.");
      return seedDefaultCategories(tx, user.id);
    });
    console.log(`Default categories ready; ${count} new categories inserted.`);
  } finally {
    await prisma.$disconnect();
  }
}

// Importing the helper does not execute the CLI or create a database client.
if (require.main === module) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Category seed failed.");
    process.exitCode = 1;
  });
}
