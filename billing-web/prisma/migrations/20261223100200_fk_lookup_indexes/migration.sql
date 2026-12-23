-- Foreign-key lookup indexes that were missing (Checkpoint 4, 2026-12-23).
--
-- Every menu load reads variants by productId, every order queue reads items by orderRequestId,
-- and deleting a product cascades to its variants/batches — all were sequential scans of the
-- whole table (measured locally: items for 50 orders scanned all 4,538 OrderRequestItem rows;
-- the table is not tenant-scoped, so this grows with every tenant's order history).
--
-- Additive only. IF NOT EXISTS makes it safe to pre-create the indexes on a large production
-- table without blocking writes, then deploy (this migration becomes a no-op):
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS "OrderRequestItem_orderRequestId_idx" ON "OrderRequestItem"("orderRequestId");
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS "ProductVariant_productId_idx" ON "ProductVariant"("productId");
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS "ProductBatch_productId_idx" ON "ProductBatch"("productId");
CREATE INDEX IF NOT EXISTS "OrderRequestItem_orderRequestId_idx" ON "OrderRequestItem"("orderRequestId");
CREATE INDEX IF NOT EXISTS "ProductVariant_productId_idx" ON "ProductVariant"("productId");
CREATE INDEX IF NOT EXISTS "ProductBatch_productId_idx" ON "ProductBatch"("productId");
