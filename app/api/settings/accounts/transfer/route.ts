import { settingsRoute, readJson } from "@/lib/settings/http";
import { writeTransaction } from "@/lib/transactions/service";
import { TransactionError } from "@/lib/transactions/errors";
import { revalidatePath } from "next/cache";
export async function POST(request: Request) {
  return settingsRoute(request, async (user) => {
    const raw = await readJson(request);
    if (!raw || typeof raw !== "object" || !("kind" in raw) || raw.kind !== "TRANSFER")
      throw new TransactionError("invalidInput");
    const id = await writeTransaction(user, raw);
    revalidatePath("/", "layout");
    return Response.json({ id });
  });
}
