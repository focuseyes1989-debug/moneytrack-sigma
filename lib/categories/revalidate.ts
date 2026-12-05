import "server-only";
import { revalidatePath } from "next/cache";
export function revalidateCategories() {
  revalidatePath("/categories");
  revalidatePath("/transactions", "layout");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  revalidatePath("/budgets");
  revalidatePath("/settings/recurring");
}
