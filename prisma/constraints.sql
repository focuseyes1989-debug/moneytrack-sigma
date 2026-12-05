-- Append to the generated INITIAL migration.sql before applying it.
-- Prisma schema syntax does not express these PostgreSQL CHECK constraints.
ALTER TABLE "Transaction"
  ADD CONSTRAINT "Transaction_positive_amount" CHECK ("amount" > 0),
  ADD CONSTRAINT "Transaction_recurrence_pair" CHECK (
    ("recurringRuleId" IS NULL AND "scheduledFor" IS NULL) OR
    ("recurringRuleId" IS NOT NULL AND "scheduledFor" IS NOT NULL)
  );
ALTER TABLE "Budget"
  ADD CONSTRAINT "Budget_positive_amount" CHECK ("amount" > 0),
  ADD CONSTRAINT "Budget_expense_only" CHECK ("type" = 'EXPENSE'),
  ADD CONSTRAINT "Budget_date_order" CHECK ("endDate" > "startDate");
ALTER TABLE "RecurringRule"
  ADD CONSTRAINT "RecurringRule_positive_amount" CHECK ("amount" > 0),
  ADD CONSTRAINT "RecurringRule_positive_interval" CHECK ("interval" > 0),
  ADD CONSTRAINT "RecurringRule_date_order" CHECK ("endsAt" IS NULL OR "endsAt" >= "startsAt"),
  ADD CONSTRAINT "RecurringRule_next_run_start" CHECK ("nextRunAt" >= "startsAt");
