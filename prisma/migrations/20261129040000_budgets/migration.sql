ALTER TABLE "Budget" ALTER COLUMN "categoryId" DROP NOT NULL;
ALTER TABLE "Budget"
  ADD COLUMN "rollover" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "repeat" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "emailAlerts" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "isArchived" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "previousBudgetId" TEXT;
CREATE UNIQUE INDEX "Budget_userId_id_key" ON "Budget"("userId", "id");
CREATE UNIQUE INDEX "Budget_userId_previousBudgetId_key" ON "Budget"("userId", "previousBudgetId");
CREATE UNIQUE INDEX "Budget_overall_period_unique" ON "Budget"("userId", currency, "startDate", "endDate") WHERE "categoryId" IS NULL;
CREATE INDEX "Budget_repeat_isArchived_endDate_idx" ON "Budget"("repeat", "isArchived", "endDate");
ALTER TABLE "Budget" ADD CONSTRAINT "Budget_userId_previousBudgetId_fkey" FOREIGN KEY ("userId", "previousBudgetId") REFERENCES "Budget"("userId", id) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "Budget" ADD CONSTRAINT "Budget_overall_monthly" CHECK ("categoryId" IS NOT NULL OR period = 'MONTHLY');
ALTER TABLE "Budget" ADD CONSTRAINT "Budget_not_self_previous" CHECK ("previousBudgetId" IS NULL OR "previousBudgetId" <> id);
CREATE TABLE "BudgetNotification" (
  id TEXT PRIMARY KEY, "userId" TEXT NOT NULL, "budgetId" TEXT NOT NULL,
  payload JSONB NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
  "firstAttemptAt" TIMESTAMPTZ(3), "nextAttemptAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "leaseUntil" TIMESTAMPTZ(3), "leaseToken" TEXT, "sentAt" TIMESTAMPTZ(3), "cancelledAt" TIMESTAMPTZ(3),
  "needsReview" BOOLEAN NOT NULL DEFAULT false, "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "BudgetNotification_budgetId_key" ON "BudgetNotification"("budgetId");
CREATE INDEX "BudgetNotification_sentAt_cancelledAt_needsReview_nextAttemptAt_idx" ON "BudgetNotification"("sentAt", "cancelledAt", "needsReview", "nextAttemptAt");
ALTER TABLE "BudgetNotification" ADD CONSTRAINT "BudgetNotification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"(id) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BudgetNotification" ADD CONSTRAINT "BudgetNotification_userId_budgetId_fkey" FOREIGN KEY ("userId", "budgetId") REFERENCES "Budget"("userId", id) ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE TABLE "BudgetCronState" (id TEXT PRIMARY KEY, cursor TEXT, "updatedAt" TIMESTAMPTZ(3) NOT NULL);
