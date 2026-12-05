ALTER TABLE "Transaction" ADD COLUMN "exchangeRate" DECIMAL(60,30);
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_exchangeRate_positive"
  CHECK ("exchangeRate" IS NULL OR "exchangeRate" > 0);
