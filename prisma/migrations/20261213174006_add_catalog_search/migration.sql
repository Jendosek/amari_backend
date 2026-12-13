CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "popularity" INTEGER NOT NULL DEFAULT 0;

UPDATE "products" p
SET "popularity" = p."view_count" + 5 * (
  SELECT COUNT(*) FROM "wishlist_items" w WHERE w."product_id" = p."id"
);

-- CreateIndex
CREATE INDEX "products_popularity_idx" ON "products"("popularity");

-- CreateIndex
CREATE INDEX "products_is_active_created_at_idx" ON "products"("is_active", "created_at");

-- CreateIndex
CREATE INDEX "products_name_trgm_idx" ON "products" USING GIN ("name" gin_trgm_ops);
