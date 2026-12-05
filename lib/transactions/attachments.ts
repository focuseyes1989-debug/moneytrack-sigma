import "server-only";
import { get, head } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { TransactionError } from "./errors";
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
export const imageTypes = ["image/jpeg", "image/png", "image/webp"] as const;
export function imageSignature(bytes: Uint8Array, type: string): boolean {
  if (type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png")
    return [137, 80, 78, 71, 13, 10, 26, 10].every((b, index) => bytes[index] === b);
  return (
    type === "image/webp" &&
    Buffer.from(bytes.slice(0, 4)).toString() === "RIFF" &&
    Buffer.from(bytes.slice(8, 12)).toString() === "WEBP"
  );
}
export async function ensureAttachment(userId: string, id: string | null) {
  if (!id) return;
  const row = await prisma.attachment.findFirst({ where: { id, userId } });
  if (!row) throw new TransactionError("invalidAttachment");
  if (row.ready) return;
  try {
    const info = await head(row.pathname);
    if (
      info.size !== row.size ||
      info.size < 1 ||
      info.size > MAX_ATTACHMENT_BYTES ||
      info.contentType !== row.contentType
    )
      throw new Error();
    const result = await get(row.pathname, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200) throw new Error();
    const reader = result.stream.getReader();
    let first = new Uint8Array();
    try {
      while (first.length < 12) {
        const { done, value } = await reader.read();
        if (done) break;
        const combined = new Uint8Array(first.length + Math.min(12 - first.length, value.length));
        combined.set(first);
        combined.set(value.slice(0, 12 - first.length), first.length);
        first = combined;
      }
    } finally {
      await reader.cancel();
    }
    if (!imageSignature(first, row.contentType)) throw new Error();
    await prisma.attachment.update({ where: { id }, data: { ready: true } });
  } catch {
    throw new TransactionError("invalidAttachment");
  }
}
