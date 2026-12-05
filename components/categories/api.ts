"use client";
export async function categoryRequest(
  path: string,
  method: string,
  body?: unknown,
): Promise<{
  ok: boolean;
  code: string;
  orderVersion?: number;
  fields?: Record<string, string[] | undefined>;
}> {
  try {
    const response = await fetch(`/api/categories${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const result = await response.json();
    return {
      ...result,
      ok: response.ok,
      code: typeof result.code === "string" ? result.code : "failed",
    };
  } catch {
    return { ok: false, code: "failed" };
  }
}
