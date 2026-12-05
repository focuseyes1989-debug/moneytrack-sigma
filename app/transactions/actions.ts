"use server";
import { revalidatePath } from "next/cache";
import { transactionUser } from "@/lib/transactions/access";
import { writeTransaction, deleteTransactions } from "@/lib/transactions/service";
import { TransactionError } from "@/lib/transactions/errors";
import { allowAttempt } from "@/lib/auth/rate-limit";

export async function saveTransactionAction(input: unknown, id?: string) {
  try {
    const user = await transactionUser();
    if (!(await allowAttempt("transaction-write", user.id, 120)))
      throw new TransactionError("tooManyRequests", 429);
    const savedId = await writeTransaction(user, input, id);
    revalidatePath("/transactions");
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    revalidatePath("/budgets");
    revalidatePath("/categories");
    if (id) revalidatePath(`/transactions/${id}`);
    return { ok: true as const, id: savedId };
  } catch (error) {
    return {
      ok: false as const,
      code: error instanceof TransactionError ? error.code : "serverError",
      fields: error instanceof TransactionError ? error.fields : undefined,
    };
  }
}
export async function deleteTransactionsAction(ids: string[]) {
  try {
    const user = await transactionUser();
    if (!(await allowAttempt("transaction-write", user.id, 120)))
      throw new TransactionError("tooManyRequests", 429);
    const count = await deleteTransactions(user, { ids });
    revalidatePath("/transactions");
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    revalidatePath("/budgets");
    revalidatePath("/categories");
    return { ok: true as const, count };
  } catch (error) {
    return {
      ok: false as const,
      code: error instanceof TransactionError ? error.code : "serverError",
    };
  }
}
