ALTER TABLE "FinancialAccount" ADD COLUMN "shop" VARCHAR(60) NOT NULL DEFAULT '';
CREATE INDEX "FinancialAccount_userId_shop_isArchived_idx" ON "FinancialAccount"("userId", "shop", "isArchived");
-- Existing account names are retained; recognize only explicit shop prefixes.
UPDATE "FinancialAccount" SET "shop" = CASE
 WHEN "name" ~* '^Service([ (:_-]|$)' THEN 'Service'
 WHEN "name" ~* '^Stationary([ (:_-]|$)' THEN 'Stationary'
 WHEN "name" ~* '^Icecream([ (:_-]|$)' THEN 'Icecream'
 ELSE '' END;
