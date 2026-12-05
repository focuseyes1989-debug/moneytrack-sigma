"use client";
export async function budgetRequest(
  path: string,
  method: string,
  body?: unknown,
): Promise<{ ok: boolean; code: string; fields?: Record<string, string[] | undefined> }> {
  try {
    const response = await fetch(`/api/budgets${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const result = await response.json();
    return { ...result, ok: response.ok, code: result.code ?? "failed" };
  } catch {
    return { ok: false, code: "failed" };
  }
}
