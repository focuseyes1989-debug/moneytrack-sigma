import { beforeEach, afterAll, describe, it, expect, vi } from "vitest";
const { authMock } = vi.hoisted(() => ({ authMock: vi.fn() }));
vi.mock("@/auth", () => ({ auth: authMock }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// Direct route calls do not run inside a React/Next request memoization context.
vi.mock("react", async (importActual) => ({
  ...(await importActual<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));
import { prisma } from "@/lib/prisma";
import * as transactions from "@/app/api/transactions/route";
import * as transaction from "@/app/api/transactions/[id]/route";
import * as budgets from "@/app/api/budgets/route";
import * as budget from "@/app/api/budgets/[id]/route";
import { resetTestDatabase } from "../../scripts/test-db";
import { formatInTimeZone } from "date-fns-tz";
const today = () => formatInTimeZone(new Date(), "Asia/Yangon", "yyyy-MM-dd");
async function owner() {
  const u = await prisma.user.create({
    data: {
      email: `integration-${crypto.randomUUID()}@example.test`,
      name: "Integration owner",
      emailVerified: new Date(),
      language: "en",
      financialAccounts: {
        create: { name: "Cash", currency: "MMK", type: "CASH", isDefault: true },
      },
      categories: {
        create: [
          { name: "Food", nameMy: "အစားအသောက်", type: "EXPENSE" },
          { name: "Salary", nameMy: "လစာ", type: "INCOME" },
        ],
      },
    },
    include: { financialAccounts: true, categories: true },
  });
  return {
    user: u,
    account: u.financialAccounts[0],
    food: u.categories.find((c) => c.type === "EXPENSE")!,
    salary: u.categories.find((c) => c.type === "INCOME")!,
  };
}
function authenticate(id: string) {
  authMock.mockResolvedValue({
    user: { id, mfaVerified: true, deviceId: crypto.randomUUID(), sessionVersion: 0 },
    expires: new Date(Date.now() + 3600000).toISOString(),
  });
}
function req(path: string, method = "GET", data?: unknown, origin = process.env.APP_URL!) {
  return new Request(`${process.env.APP_URL}${path}`, {
    method,
    headers: { origin, "content-type": "application/json" },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
}
function entry(o: Awaited<ReturnType<typeof owner>>, changes: Record<string, unknown> = {}) {
  return {
    kind: "EXPENSE",
    requestKey: crypto.randomUUID(),
    amount: "250.00",
    currency: "MMK",
    accountId: o.account.id,
    categoryId: o.food.id,
    date: today(),
    note: "integration expense",
    ...changes,
  };
}
beforeEach(async () => {
  await resetTestDatabase();
  authMock.mockReset();
  authMock.mockResolvedValue(null);
});
afterAll(async () => {
  await prisma.$disconnect();
});
describe("transaction collection routes with PostgreSQL", () => {
  it("requires an authenticated and second-factor-verified session", async () => {
    expect((await transactions.GET(req("/api/transactions"))).status).toBe(401);
    authMock.mockResolvedValue({ user: { id: "missing", mfaVerified: false } });
    expect((await transactions.GET(req("/api/transactions"))).status).toBe(403);
  });
  it("creates income/expense, filters notes and updates Decimal balances exactly", async () => {
    const o = await owner();
    authenticate(o.user.id);
    expect(
      (
        await transactions.POST(
          req(
            "/api/transactions",
            "POST",
            entry(o, {
              kind: "INCOME",
              categoryId: o.salary.id,
              amount: "1000.10",
              note: "Salary",
            }),
          ),
        )
      ).status,
    ).toBe(201);
    expect(
      (await transactions.POST(req("/api/transactions", "POST", entry(o, { amount: "250.05" }))))
        .status,
    ).toBe(201);
    const response = await transactions.GET(
      req("/api/transactions?type=EXPENSE&search=integration&page=1"),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.json();
    expect(body.total).toBe(1);
    expect(body.rows[0].amount).toBe("250.05");
    expect(
      (
        await prisma.financialAccount.findUniqueOrThrow({ where: { id: o.account.id } })
      ).balance.toFixed(2),
    ).toBe("750.05");
  });
  it("deduplicates simultaneous create retries under the actual PostgreSQL owner lock", async () => {
    const o = await owner();
    authenticate(o.user.id);
    const value = entry(o, { amount: "12.34" });
    const responses = await Promise.all([
      transactions.POST(req("/api/transactions", "POST", value)),
      transactions.POST(req("/api/transactions", "POST", value)),
    ]);
    expect(responses.map((r) => r.status)).toEqual([201, 201]);
    const ids = await Promise.all(responses.map((r) => r.json()));
    expect(ids[0].id).toBe(ids[1].id);
    expect(await prisma.transaction.count()).toBe(1);
    expect(
      (
        await prisma.financialAccount.findUniqueOrThrow({ where: { id: o.account.id } })
      ).balance.toString(),
    ).toBe("-12.34");
  });
  it("rejects invalid input, CSRF origins and foreign accounts without changing balances", async () => {
    const o = await owner(),
      other = await owner();
    authenticate(o.user.id);
    expect(
      (await transactions.POST(req("/api/transactions", "POST", entry(o, { amount: "-1" }))))
        .status,
    ).toBe(400);
    expect(
      (await transactions.POST(req("/api/transactions", "POST", entry(o), "https://evil.example")))
        .status,
    ).toBe(403);
    expect(
      (
        await transactions.POST(
          req("/api/transactions", "POST", entry(o, { accountId: other.account.id })),
        )
      ).status,
    ).toBe(400);
    expect(await prisma.transaction.count()).toBe(0);
    await expect(
      prisma.transaction.create({
        data: {
          userId: o.user.id,
          accountId: other.account.id,
          categoryId: o.food.id,
          type: "EXPENSE",
          amount: "1",
          currency: "MMK",
          date: new Date(),
        },
      }),
    ).rejects.toMatchObject({ code: "P2003" });
  });
  it("edits and soft-deletes an entry, reverses balances and isolates another owner", async () => {
    const o = await owner(),
      other = await owner();
    authenticate(o.user.id);
    const value = entry(o, { amount: "20" }),
      created = await transactions.POST(req("/api/transactions", "POST", value)),
      { id } = await created.json();
    authenticate(other.user.id);
    expect(
      (await transaction.GET(req(`/api/transactions/${id}`), { params: Promise.resolve({ id }) }))
        .status,
    ).toBe(404);
    authenticate(o.user.id);
    expect(
      (
        await transaction.PATCH(
          req(`/api/transactions/${id}`, "PATCH", { ...value, version: 1, amount: "30" }),
          { params: Promise.resolve({ id }) },
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await transaction.PATCH(req(`/api/transactions/${id}`, "PATCH", { ...value, version: 1 }), {
          params: Promise.resolve({ id }),
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await transaction.DELETE(req(`/api/transactions/${id}`, "DELETE"), {
          params: Promise.resolve({ id }),
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await prisma.financialAccount.findUniqueOrThrow({ where: { id: o.account.id } })
      ).balance.toFixed(2),
    ).toBe("0.00");
    expect(
      (await prisma.transaction.findUniqueOrThrow({ where: { id } })).deletedAt,
    ).not.toBeNull();
    expect((await (await transactions.GET(req("/api/transactions"))).json()).total).toBe(0);
  });
});
describe("budget collection routes with PostgreSQL", () => {
  it("requires authentication and validates overall/category period rules", async () => {
    expect((await budgets.GET(req("/api/budgets"))).status).toBe(401);
    const o = await owner();
    authenticate(o.user.id);
    expect(
      (
        await budgets.POST(
          req("/api/budgets", "POST", {
            amount: "0",
            period: "MONTHLY",
            currency: "MMK",
            startDate: today(),
          }),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await budgets.POST(
          req("/api/budgets", "POST", {
            amount: "100",
            period: "WEEKLY",
            currency: "MMK",
            startDate: today(),
          }),
        )
      ).status,
    ).toBe(400);
  });
  it("aggregates actual expenses, excludes transfers and prevents overlapping period budgets", async () => {
    const o = await owner();
    authenticate(o.user.id);
    const input = {
      categoryId: o.food.id,
      amount: "100",
      currency: "MMK",
      period: "MONTHLY",
      startDate: today(),
      repeat: false,
    };
    const created = await budgets.POST(req("/api/budgets", "POST", input));
    expect(created.status).toBe(201);
    const { id } = await created.json();
    expect((await budgets.POST(req("/api/budgets", "POST", input))).status).toBe(409);
    await transactions.POST(req("/api/transactions", "POST", entry(o, { amount: "120" })));
    const target = await prisma.financialAccount.create({
      data: { userId: o.user.id, name: "Bank", type: "BANK", currency: "MMK" },
    });
    await transactions.POST(
      req(
        "/api/transactions",
        "POST",
        entry(o, { kind: "TRANSFER", toAccountId: target.id, amount: "50" }),
      ),
    );
    const result = await budgets.GET(req("/api/budgets"));
    expect(result.status).toBe(200);
    const snapshot = await result.json();
    const row = snapshot.rows.find((r: { id: string }) => r.id === id);
    expect(row.spent).toBe("120.00");
    expect(row.percent).toBe("120.00");
    expect(row.remaining).toBe("-20.00");
    expect(row.state).toBe("red");
  });
  it("isolates owners and enforces optimistic versions on budget edits and archive", async () => {
    const o = await owner(),
      other = await owner();
    authenticate(o.user.id);
    const input = {
      categoryId: o.food.id,
      amount: "100",
      currency: "MMK",
      period: "MONTHLY",
      startDate: today(),
      repeat: false,
    };
    const { id } = await (await budgets.POST(req("/api/budgets", "POST", input))).json();
    authenticate(other.user.id);
    expect((await (await budgets.GET(req("/api/budgets"))).json()).rows).toHaveLength(0);
    expect(
      (
        await budget.PATCH(
          req(`/api/budgets/${id}`, "PATCH", { ...input, version: 1, amount: "200" }),
          { params: Promise.resolve({ id }) },
        )
      ).status,
    ).toBe(404);
    authenticate(o.user.id);
    expect(
      (
        await budget.PATCH(
          req(`/api/budgets/${id}`, "PATCH", { ...input, version: 1, amount: "200" }),
          { params: Promise.resolve({ id }) },
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await budget.PATCH(
          req(`/api/budgets/${id}`, "PATCH", { ...input, version: 1, amount: "300" }),
          { params: Promise.resolve({ id }) },
        )
      ).status,
    ).toBe(409);
    const archived = await budget.DELETE(req(`/api/budgets/${id}`, "DELETE"), {
      params: Promise.resolve({ id }),
    });
    expect(archived.status).toBe(200);
    expect((await prisma.budget.findUniqueOrThrow({ where: { id } })).isArchived).toBe(true);
  });
});
