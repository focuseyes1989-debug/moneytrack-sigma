-- Preserve legacy multiplication rates; new MMK quotes can opt into division.
ALTER TABLE "Transaction" ADD COLUMN "exchangeRateInverse" BOOLEAN NOT NULL DEFAULT false;
