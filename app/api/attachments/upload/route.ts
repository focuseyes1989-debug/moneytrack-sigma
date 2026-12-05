import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { transactionUser } from "@/lib/transactions/access";
import { readJson, sameOrigin } from "@/lib/transactions/http";
import { allowAttempt } from "@/lib/auth/rate-limit";
export const runtime = "nodejs";
const payloadSchema = z.object({
  id: z.string().uuid(),
  size: z
    .number()
    .int()
    .min(1)
    .max(5 * 1024 * 1024),
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
});
export async function POST(request: Request) {
  try {
    const body = (await readJson(request)) as HandleUploadBody;
    // The SDK verifies callback signatures; only token generation requires a session.
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload, multipart) => {
        sameOrigin(request);
        const user = await transactionUser();
        if (!(await allowAttempt("attachment-upload", user.id, 20)))
          throw new Error("Upload limit");
        const meta = payloadSchema.parse(JSON.parse(clientPayload ?? "{}"));
        if (multipart || pathname !== `receipts/${user.id}/${meta.id}`)
          throw new Error("Invalid path");
        await prisma.attachment.create({
          data: {
            id: meta.id,
            userId: user.id,
            pathname,
            contentType: meta.contentType,
            size: meta.size,
          },
        });
        return {
          allowedContentTypes: [meta.contentType],
          maximumSizeInBytes: 5 * 1024 * 1024,
          validUntil: Date.now() + 10 * 60_000,
          addRandomSuffix: false,
          allowOverwrite: false,
          tokenPayload: JSON.stringify({ attachmentId: meta.id }),
        };
      },
      // Attachment readiness is verified on save/complete with server-side metadata
      // and magic bytes, so a delayed provider callback cannot race a form save.
      onUploadCompleted: async () => {},
    });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ code: "uploadFailed" }, { status: 400 });
  }
}
