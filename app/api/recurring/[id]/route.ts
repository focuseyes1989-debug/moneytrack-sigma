import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { transactionRoute, readJson } from "@/lib/transactions/http";
import { saveRule, ruleAction } from "@/lib/recurring/service";
export async function PATCH(
  request: Request,
  { params: pendingParams }: { params: Promise<{ id: string }> },
) {
  const params = await pendingParams;
  return transactionRoute(request, async (user) => {
    await saveRule(user.id, await readJson(request), params.id);
    refresh();
    return NextResponse.json({ ok: true });
  });
}
export async function POST(
  request: Request,
  { params: pendingParams }: { params: Promise<{ id: string }> },
) {
  const params = await pendingParams;
  return transactionRoute(request, async (user) => {
    await ruleAction(user.id, params.id, await readJson(request));
    refresh();
    return NextResponse.json({ ok: true });
  });
}
function refresh() {
  revalidatePath("/settings/recurring");
  revalidatePath("/dashboard");
}
