ALTER TABLE "User" ADD COLUMN "categoryOrderVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Category"
  ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "isSystem" BOOLEAN NOT NULL DEFAULT false;
WITH ordered AS (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY "userId", type ORDER BY "createdAt", id) - 1 AS position
  FROM "Category"
)
UPDATE "Category" c SET position = ordered.position FROM ordered WHERE c.id = ordered.id;
-- Hide internal transfer categories from settings; preserve their ledger history.
UPDATE "Category" c SET "isSystem" = true
WHERE c."isArchived" = true AND c.icon = 'arrow-left-right'
  AND c.name IN ('Transfer In', 'Transfer Out')
  AND EXISTS (SELECT 1 FROM "Transaction" t WHERE t."categoryId" = c.id AND t."transferGroupId" IS NOT NULL);
CREATE INDEX "Category_userId_type_isArchived_position_idx" ON "Category"("userId", "type", "isArchived", "position");
ALTER TABLE "Category" ADD CONSTRAINT "Category_position_nonnegative" CHECK (position >= 0);
