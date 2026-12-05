export function progressState(value: number | null | undefined, max = 100) {
  const limit = Number.isFinite(max) && max > 0 ? max : 100;
  const normalized =
    value == null || !Number.isFinite(value) ? null : Math.min(limit, Math.max(0, value));
  return {
    max: limit,
    value: normalized,
    percent: normalized === null ? null : (normalized / limit) * 100,
  };
}
export function paginationRange(page: number, totalPages: number): Array<number | "ellipsis"> {
  const total = Math.max(1, Math.trunc(Number.isFinite(totalPages) ? totalPages : 1));
  const current = Math.min(total, Math.max(1, Math.trunc(Number.isFinite(page) ? page : 1)));
  const values = [
    ...new Set([1, total, current - 1, current, current + 1].filter((v) => v >= 1 && v <= total)),
  ].sort((a, b) => a - b);
  const result: Array<number | "ellipsis"> = [];
  for (const value of values) {
    const last = result.at(-1);
    if (typeof last === "number" && value - last === 2) result.push(last + 1);
    else if (typeof last === "number" && value - last > 2) result.push("ellipsis");
    result.push(value);
  }
  return result;
}
