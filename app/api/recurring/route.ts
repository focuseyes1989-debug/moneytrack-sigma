import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { transactionRoute, readJson } from "@/lib/transactions/http";
import { saveRule } from "@/lib/recurring/service";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  return transactionRoute(request, async (user) =>
    NextResponse.json(
      await prisma.recurringRule.findMany({
        where: { userId: user.id, deletedAt: null },
        orderBy: { nextRunAt: "asc" },
        take: 100,
      }),
    ),
  );
}
export async function POST(request: Request) {
  return transactionRoute(request, async (user) => {
    const rule = await saveRule(user.id, await readJson(request));
    revalidatePath("/settings/recurring");
    revalidatePath("/dashboard");
    return NextResponse.json({ id: rule.id }, { status: 201 });
  });
}
