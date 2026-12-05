import { createHash, randomBytes } from "node:crypto";

export const hashToken = (value: string): string =>
  createHash("sha256").update(value).digest("hex");
export function newToken(minutes: number) {
  const token = randomBytes(32).toString("hex");
  return { token, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + minutes * 60_000) };
}
