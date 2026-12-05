ALTER TABLE "User"
  ADD COLUMN "emailNotifications" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "recurringEmails" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "summaryEmails" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "budgetEmails" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "RecurringRule"
  ADD COLUMN "name" VARCHAR(100) NOT NULL DEFAULT 'Recurring transaction',
  ADD COLUMN "anchorDate" VARCHAR(10),
  ADD COLUMN "scheduleTime" VARCHAR(5) NOT NULL DEFAULT '12:00',
  ADD COLUMN "occurrenceIndex" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "deletedAt" TIMESTAMPTZ(3),
  ADD COLUMN "lastRunAt" TIMESTAMPTZ(3),
  ADD COLUMN "failureCode" TEXT;

-- Retain the original calendar anchor and pending instant of pre-existing rules.
UPDATE "RecurringRule" SET
  "name" = COALESCE(NULLIF(LEFT(note, 100), ''), 'Recurring transaction'),
  "anchorDate" = to_char("startsAt" AT TIME ZONE "timeZone", 'YYYY-MM-DD'),
  "scheduleTime" = to_char("nextRunAt" AT TIME ZONE "timeZone", 'HH24:MI'),
  "occurrenceIndex" = GREATEST(0, FLOOR((CASE frequency
    WHEN 'DAILY' THEN (("nextRunAt" AT TIME ZONE "timeZone")::date - ("startsAt" AT TIME ZONE "timeZone")::date)::numeric
    WHEN 'WEEKLY' THEN (("nextRunAt" AT TIME ZONE "timeZone")::date - ("startsAt" AT TIME ZONE "timeZone")::date)::numeric / 7
    WHEN 'MONTHLY' THEN (EXTRACT(YEAR FROM "nextRunAt" AT TIME ZONE "timeZone") - EXTRACT(YEAR FROM "startsAt" AT TIME ZONE "timeZone")) * 12 + EXTRACT(MONTH FROM "nextRunAt" AT TIME ZONE "timeZone") - EXTRACT(MONTH FROM "startsAt" AT TIME ZONE "timeZone")
    WHEN 'YEARLY' THEN EXTRACT(YEAR FROM "nextRunAt" AT TIME ZONE "timeZone") - EXTRACT(YEAR FROM "startsAt" AT TIME ZONE "timeZone")
  END) / "interval"))::integer;

ALTER TABLE "RecurringRule" ADD CONSTRAINT "RecurringRule_cursor_check" CHECK ("occurrenceIndex" >= 0 AND version > 0 AND "scheduleTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
CREATE TYPE "NotificationKind" AS ENUM ('BUDGET_WARNING', 'RECURRING_CREATED', 'WEEKLY_SUMMARY', 'MONTHLY_SUMMARY');
CREATE TABLE "Notification" (
  id TEXT NOT NULL PRIMARY KEY, "userId" TEXT NOT NULL, kind "NotificationKind" NOT NULL,
  "dedupeKey" TEXT NOT NULL, title TEXT NOT NULL, "titleMy" TEXT NOT NULL,
  body TEXT NOT NULL, "bodyMy" TEXT NOT NULL, href TEXT NOT NULL,
  "readAt" TIMESTAMPTZ(3), "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "emailPayload" JSONB, "emailSentAt" TIMESTAMPTZ(3), "emailCancelledAt" TIMESTAMPTZ(3),
  "emailAttempts" INTEGER NOT NULL DEFAULT 0, "emailFirstAttemptAt" TIMESTAMPTZ(3),
  "emailNextAttemptAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "emailLeaseUntil" TIMESTAMPTZ(3), "emailLeaseToken" TEXT, "emailNeedsReview" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Notification_dedupeKey_key" ON "Notification"("dedupeKey");
CREATE INDEX "Notification_userId_readAt_createdAt_idx" ON "Notification"("userId", "readAt", "createdAt");
CREATE INDEX "Notification_email_delivery_idx" ON "Notification"("emailSentAt", "emailCancelledAt", "emailNeedsReview", "emailNextAttemptAt");
-- Global consent is newly off. Do not deliver previously pending budget mail.
UPDATE "BudgetNotification" SET "cancelledAt" = CURRENT_TIMESTAMP WHERE "sentAt" IS NULL AND "cancelledAt" IS NULL;
