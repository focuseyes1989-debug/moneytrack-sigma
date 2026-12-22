"use server";
import { saveTransactionAction } from "@/app/transactions/actions";
import { transactionUser } from "@/lib/transactions/access";
import { prisma } from "@/lib/prisma";
import { quickEntrySchema } from "@/lib/dashboard/entry-validation";
import { z } from "zod";
import { ensureCurrencyAccount } from "@/lib/settings/accounts";
import { allowAttempt } from "@/lib/auth/rate-limit";
import { revalidatePath } from "next/cache";

export async function prepareQuickEntryAccount(input: unknown, shopInput: unknown = "") {
  try {
    const currency = z.enum(["MMK", "THB", "USD"]).parse(input);
    const shop = z.string().trim().max(60).parse(shopInput);
    const user = await transactionUser();
    if (!(await allowAttempt("quick-account", user.id, 120))) return { ok: false as const };
    const account = await ensureCurrencyAccount(user.id, currency, shop);
    revalidatePath("/settings/accounts");
    return { ok: true as const, account };
  } catch {
    return { ok: false as const };
  }
}
export async function saveQuickEntry(
  input: unknown,
): Promise<{ ok: boolean; code: "saved" | "invalidEntry" | "failed" }> {
  try {
    const parsed = quickEntrySchema.safeParse(input);
    if (!parsed.success) return { ok: false, code: "invalidEntry" };
    const user = await transactionUser();
    const account = await prisma.financialAccount.findFirst({
      where: { id: parsed.data.accountId, userId: user.id },
      select: { currency: true },
    });
    if (!account) return { ok: false, code: "invalidEntry" };
    const result = await saveTransactionAction({ ...parsed.data, currency: account.currency });
    return { ok: result.ok, code: result.ok ? "saved" : "invalidEntry" };
  } catch {
    return { ok: false, code: "failed" };
  }
}
