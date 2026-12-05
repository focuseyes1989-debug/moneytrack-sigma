ALTER TABLE "Transaction" ADD COLUMN "transferGroupId" UUID;
CREATE INDEX "Transaction_userId_transferGroupId_idx" ON "Transaction"("userId", "transferGroupId");
ALTER TABLE "Transaction" ADD COLUMN "requestKey" UUID;
CREATE UNIQUE INDEX "Transaction_requestKey_key" ON "Transaction"("requestKey");
