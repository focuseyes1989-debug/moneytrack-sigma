-- AlterTable
ALTER TABLE "User" ADD COLUMN     "avatarData" BYTEA,
ADD COLUMN     "avatarType" TEXT,
ADD COLUMN     "budgetInApp" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "dateFormat" TEXT NOT NULL DEFAULT 'yyyy-MM-dd',
ADD COLUMN     "firstDayOfWeek" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "recoveryCodeHashes" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "recurringInApp" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "summaryInApp" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "totpLastStep" INTEGER NOT NULL DEFAULT -1,
ADD COLUMN     "totpPendingExpiresAt" TIMESTAMPTZ(3),
ADD COLUMN     "totpPendingSecret" TEXT,
ADD COLUMN     "totpSecret" TEXT;

-- AlterTable
ALTER TABLE "FinancialAccount" ADD COLUMN     "isDefault" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "inApp" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "AuthDevice" (
    "id" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "label" VARCHAR(200) NOT NULL,
    "mfaVerified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "revokedAt" TIMESTAMPTZ(3),

    CONSTRAINT "AuthDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailChange" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "EmailChange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportBatch" (
    "id" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "digest" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImportBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlobDeletion" (
    "pathname" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "completedAt" TIMESTAMPTZ(3),

    CONSTRAINT "BlobDeletion_pkey" PRIMARY KEY ("pathname")
);

-- CreateIndex
CREATE INDEX "AuthDevice_userId_revokedAt_expiresAt_idx" ON "AuthDevice"("userId", "revokedAt", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "EmailChange_userId_key" ON "EmailChange"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "EmailChange_tokenHash_key" ON "EmailChange"("tokenHash");

-- CreateIndex
CREATE INDEX "ImportBatch_userId_idx" ON "ImportBatch"("userId");

-- AddForeignKey
ALTER TABLE "AuthDevice" ADD CONSTRAINT "AuthDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailChange" ADD CONSTRAINT "EmailChange_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportBatch" ADD CONSTRAINT "ImportBatch_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- One active default per owner; preserve deterministic selection for existing users.
WITH ranked AS (
  SELECT id, row_number() OVER (PARTITION BY "userId" ORDER BY "createdAt",id) AS position
  FROM "FinancialAccount" WHERE "isArchived" = false
)
UPDATE "FinancialAccount" SET "isDefault" = true FROM ranked
WHERE "FinancialAccount".id=ranked.id AND ranked.position=1;
CREATE UNIQUE INDEX "FinancialAccount_one_default_per_user" ON "FinancialAccount"("userId") WHERE "isDefault" = true AND "isArchived" = false;
ALTER TABLE "User" ADD CONSTRAINT "User_first_day_check" CHECK ("firstDayOfWeek" IN (0,1)),
  ADD CONSTRAINT "User_date_format_check" CHECK ("dateFormat" IN ('yyyy-MM-dd','dd/MM/yyyy','MM/dd/yyyy'));
ALTER TABLE "FinancialAccount" ADD CONSTRAINT "FinancialAccount_version_check" CHECK (version > 0);

