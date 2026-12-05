import { Prisma } from "@prisma/client";
import { seedDefaultCategories } from "@/prisma/seed";

export async function onboardUser(tx: Prisma.TransactionClient, userId: string) {
  await seedDefaultCategories(tx, userId);
  await tx.financialAccount.create({
    data: {
      userId,
      name: "Main Account",
      type: "CASH",
      currency: "MMK",
      balance: "0.00",
      isDefault: true,
    },
  });
}
