-- CreateTable
CREATE TABLE "AccountLoan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "lenderAccountId" TEXT NOT NULL,
    "borrowerAccountId" TEXT NOT NULL,
    "currency" "Currency" NOT NULL,
    "amount" DECIMAL(20,2) NOT NULL,
    "date" DATE NOT NULL,
    "dueDate" DATE,
    "note" VARCHAR(500) NOT NULL DEFAULT '',
    "requestKey" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "cancelledAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AccountLoan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccountLoanPayment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "loanId" TEXT NOT NULL,
    "amount" DECIMAL(20,2) NOT NULL,
    "date" DATE NOT NULL,
    "note" VARCHAR(500) NOT NULL DEFAULT '',
    "requestKey" UUID NOT NULL,
    "voidedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccountLoanPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AccountLoan_requestKey_key" ON "AccountLoan"("requestKey");

-- CreateIndex
CREATE INDEX "AccountLoan_userId_cancelledAt_date_idx" ON "AccountLoan"("userId", "cancelledAt", "date");

-- CreateIndex
CREATE INDEX "AccountLoan_userId_lenderAccountId_idx" ON "AccountLoan"("userId", "lenderAccountId");

-- CreateIndex
CREATE INDEX "AccountLoan_userId_borrowerAccountId_idx" ON "AccountLoan"("userId", "borrowerAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "AccountLoan_userId_id_key" ON "AccountLoan"("userId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "AccountLoanPayment_requestKey_key" ON "AccountLoanPayment"("requestKey");

-- CreateIndex
CREATE INDEX "AccountLoanPayment_userId_loanId_voidedAt_date_idx" ON "AccountLoanPayment"("userId", "loanId", "voidedAt", "date");

-- AddForeignKey
ALTER TABLE "AccountLoan" ADD CONSTRAINT "AccountLoan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountLoan" ADD CONSTRAINT "AccountLoan_userId_lenderAccountId_currency_fkey" FOREIGN KEY ("userId", "lenderAccountId", "currency") REFERENCES "FinancialAccount"("userId", "id", "currency") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "AccountLoan" ADD CONSTRAINT "AccountLoan_userId_borrowerAccountId_currency_fkey" FOREIGN KEY ("userId", "borrowerAccountId", "currency") REFERENCES "FinancialAccount"("userId", "id", "currency") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "AccountLoanPayment" ADD CONSTRAINT "AccountLoanPayment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountLoanPayment" ADD CONSTRAINT "AccountLoanPayment_userId_loanId_fkey" FOREIGN KEY ("userId", "loanId") REFERENCES "AccountLoan"("userId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;


ALTER TABLE "AccountLoan" ADD CONSTRAINT "AccountLoan_positive_amount" CHECK (amount > 0);
ALTER TABLE "AccountLoan" ADD CONSTRAINT "AccountLoan_different_accounts" CHECK ("lenderAccountId" <> "borrowerAccountId");
ALTER TABLE "AccountLoan" ADD CONSTRAINT "AccountLoan_due_after_date" CHECK ("dueDate" IS NULL OR "dueDate" >= date);
ALTER TABLE "AccountLoanPayment" ADD CONSTRAINT "AccountLoanPayment_positive_amount" CHECK (amount > 0);
