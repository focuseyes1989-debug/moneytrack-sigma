import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import speakeasy from "speakeasy";
function key() {
  const value = process.env.TOTP_ENCRYPTION_KEY ?? "";
  if (!/^[A-Za-z0-9+/]{43}=$/.test(value))
    throw new Error("Configure TOTP_ENCRYPTION_KEY with 32 random base64 bytes");
  const bytes = Buffer.from(value, "base64");
  if (bytes.length !== 32) throw new Error("Invalid encryption key");
  return bytes;
}
export function encryptSecret(secret: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}
export function decryptSecret(value: string) {
  const data = Buffer.from(value, "base64");
  const cipher = createDecipheriv("aes-256-gcm", key(), data.subarray(0, 12));
  cipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString("utf8");
}
export function tokenStep(encrypted: string, token: string, lastStep: number, now = Date.now()) {
  if (!/^\d{6}$/.test(token)) return null;
  const result = speakeasy.totp.verifyDelta({
    secret: decryptSecret(encrypted),
    encoding: "base32",
    token,
    window: 1,
    time: Math.floor(now / 1000),
  });
  const step = result ? Math.floor(now / 30000) + result.delta : -1;
  return step > lastStep ? step : null;
}
export const recoveryHash = (code: string) =>
  createHash("sha256").update(code.trim().toLowerCase()).digest("hex");
export function recoveryCodes() {
  const codes = Array.from({ length: 10 }, () => randomBytes(12).toString("hex"));
  return { codes, hashes: codes.map(recoveryHash) };
}
