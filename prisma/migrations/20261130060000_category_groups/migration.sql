-- Additive migration: existing category IDs and transaction links stay unchanged.
ALTER TABLE "Category" ADD COLUMN "parentId" TEXT;
CREATE INDEX "Category_userId_parentId_type_idx" ON "Category"("userId", "parentId", "type");
ALTER TABLE "Category" ADD CONSTRAINT "Category_userId_parentId_type_fkey"
  FOREIGN KEY ("userId", "parentId", "type") REFERENCES "Category"("userId", "id", "type")
  ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "Category" ADD CONSTRAINT "Category_not_own_parent" CHECK ("parentId" IS NULL OR "parentId" <> id);
