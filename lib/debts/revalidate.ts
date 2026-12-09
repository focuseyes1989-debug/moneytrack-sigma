import "server-only";
import { revalidatePath } from "next/cache";
export function revalidateDebts() {
  for (const path of ["/debts", "/dashboard", "/settings/accounts", "/transactions", "/reports"])
    revalidatePath(path);
}
