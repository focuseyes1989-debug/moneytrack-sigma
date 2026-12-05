ALTER TABLE "User" ADD COLUMN "reportVersion" INTEGER NOT NULL DEFAULT 0;
CREATE INDEX "Transaction_userId_currency_deletedAt_transferGroupId_date_idx"
ON "Transaction"("userId", currency, "deletedAt", "transferGroupId", date);
