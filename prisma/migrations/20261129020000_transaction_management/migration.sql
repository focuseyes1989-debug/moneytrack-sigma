CREATE TABLE "Attachment" (
  "id" UUID NOT NULL,
  "userId" TEXT NOT NULL,
  "pathname" TEXT NOT NULL,
  "contentType" TEXT NOT NULL,
  "size" INTEGER NOT NULL,
  "ready" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Attachment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Attachment_valid_size" CHECK ("size" > 0 AND "size" <= 5242880),
  CONSTRAINT "Attachment_image_type" CHECK ("contentType" IN ('image/jpeg', 'image/png', 'image/webp'))
);
CREATE UNIQUE INDEX "Attachment_pathname_key" ON "Attachment"("pathname");
CREATE UNIQUE INDEX "Attachment_userId_id_key" ON "Attachment"("userId", "id");
CREATE INDEX "Attachment_userId_createdAt_idx" ON "Attachment"("userId", "createdAt");
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Transaction" ADD COLUMN "attachmentId" UUID, ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;
CREATE INDEX "Transaction_userId_attachmentId_idx" ON "Transaction"("userId", "attachmentId");
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_userId_attachmentId_fkey" FOREIGN KEY ("userId", "attachmentId") REFERENCES "Attachment"("userId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
