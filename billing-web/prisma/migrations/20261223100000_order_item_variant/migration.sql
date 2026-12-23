-- H9: online-order lines remember which size/variant was ordered, so completing the order deducts
-- that variant's stock (it used to deduct the parent product's). Nullable, no default, no backfill:
-- a metadata-only change on Postgres 11+ (no table rewrite, brief ACCESS EXCLUSIVE lock only).
-- Lines written before this column existed are matched by name in lib/orders/orderStock.ts.
ALTER TABLE "OrderRequestItem" ADD COLUMN IF NOT EXISTS "variantId" TEXT;
