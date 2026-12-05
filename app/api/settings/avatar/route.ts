import { settingsRoute } from "@/lib/settings/http";
import { prisma } from "@/lib/prisma";
import { imageSignature, imageTypes } from "@/lib/transactions/attachments";
import { TransactionError } from "@/lib/transactions/errors";
export async function GET(request: Request) {
  return settingsRoute(request, async (user) => {
    const row = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { avatarData: true, avatarType: true },
    });
    if (!row.avatarData || !row.avatarType) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(row.avatarData), {
      headers: {
        "Content-Type": row.avatarType,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Content-Disposition": "inline",
      },
    });
  });
}
export async function POST(request: Request) {
  return settingsRoute(request, async (user) => {
    const type = request.headers.get("content-type") ?? "";
    if (!imageTypes.includes(type as (typeof imageTypes)[number]))
      throw new TransactionError("invalidAttachment", 415);
    const reader = request.body?.getReader();
    if (!reader) throw new TransactionError("invalidInput");
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 1024 * 1024) {
        await reader.cancel();
        throw new TransactionError("imageSize", 413);
      }
      chunks.push(value);
    }
    const data = Buffer.concat(chunks);
    if (!imageSignature(data, type)) throw new TransactionError("invalidAttachment");
    const image = `/api/settings/avatar?v=${Date.now()}`;
    await prisma.user.update({
      where: { id: user.id },
      data: { avatarData: data, avatarType: type, image },
    });
    return Response.json({ image });
  });
}
export async function DELETE(request: Request) {
  return settingsRoute(request, async (user) => {
    await prisma.user.update({
      where: { id: user.id },
      data: { avatarData: null, avatarType: null, image: null },
    });
    return Response.json({ ok: true });
  });
}
