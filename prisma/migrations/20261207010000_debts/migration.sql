-- CreateEnum
CREATE TYPE "DebtType" AS ENUM ('PAYABLE', 'RECEIVABLE');

-- CreateTable
CREATE TABLE "Debt" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "DebtType" NOT NULL,
    "person" VARCHAR(100) NOT NULL,
    "currency" "Currency" NOT NULL,
    "amount" DECIMAL(20,2) NOT NULL,
    "date" DATE NOT NULL,
    "dueDate" DATE,
    "note" VARCHAR(500) NOT NULL DEFAULT '',
    "requestKey" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deletedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Debt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DebtPayment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "debtId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "currency" "Currency" NOT NULL,
    "amount" DECIMAL(20,2) NOT NULL,
    "date" DATE NOT NULL,
    "note" VARCHAR(500) NOT NULL DEFAULT '',
    "requestKey" UUID NOT NULL,
    "voidedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DebtPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Debt_requestKey_key" ON "Debt"("requestKey");

-- CreateIndex
CREATE INDEX "Debt_userId_deletedAt_type_dueDate_idx" ON "Debt"("userId", "deletedAt", "type", "dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "Debt_userId_id_currency_key" ON "Debt"("userId", "id", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "DebtPayment_requestKey_key" ON "DebtPayment"("requestKey");

-- CreateIndex
CREATE INDEX "DebtPayment_userId_debtId_voidedAt_date_idx" ON "DebtPayment"("userId", "debtId", "voidedAt", "date");

-- CreateIndex
CREATE INDEX "DebtPayment_userId_accountId_currency_idx" ON "DebtPayment"("userId", "accountId", "currency");

-- AddForeignKey
ALTER TABLE "Debt" ADD CONSTRAINT "Debt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebtPayment" ADD CONSTRAINT "DebtPayment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebtPayment" ADD CONSTRAINT "DebtPayment_userId_debtId_currency_fkey" FOREIGN KEY ("userId", "debtId", "currency") REFERENCES "Debt"("userId", "id", "currency") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "DebtPayment" ADD CONSTRAINT "DebtPayment_userId_accountId_currency_fkey" FOREIGN KEY ("userId", "accountId", "currency") REFERENCES "FinancialAccount"("userId", "id", "currency") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "Debt" ADD CONSTRAINT "Debt_positive_amount" CHECK ("amount" > 0);
ALTER TABLE "Debt" ADD CONSTRAINT "Debt_due_date_order" CHECK ("dueDate" IS NULL OR "dueDate" >= "date");
ALTER TABLE "DebtPayment" ADD CONSTRAINT "DebtPayment_positive_amount" CHECK ("amount" > 0);
