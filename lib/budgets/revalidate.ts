import "server-only";
import { revalidatePath } from "next/cache";
export function revalidateBudgets() {
  revalidatePath("/budgets");
  revalidatePath("/dashboard");
  revalidatePath("/categories");
}
