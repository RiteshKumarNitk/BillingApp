-- M4: defence in depth against negative stock. These constraints existed in the archived history
-- (migrations_archive/20260708190000_add_stock_check_constraints) but were lost when the history
-- was re-baselined, because Prisma's schema can't express CHECK constraints. A database built from
-- the current migrations (staging, a new production database) therefore had none.
--
-- Idempotent: databases that still carry the original constraints are left alone.
-- NOT VALID: existing rows are not scanned (no long lock on a big table, and the migration can't
-- fail on old data); every new INSERT/UPDATE is checked. Before deploying, check for rows that
-- would be rejected on their next update (see docs/PRODUCTION_READINESS.md):
--   SELECT count(*) FROM "Product" WHERE "stock" < 0;   -- same for ProductVariant, ProductBatch
-- Once those are zero, `ALTER TABLE ... VALIDATE CONSTRAINT ...` makes them fully validated.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Product_stock_nonnegative') THEN
    ALTER TABLE "Product" ADD CONSTRAINT "Product_stock_nonnegative" CHECK ("stock" >= 0) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductVariant_stock_nonnegative') THEN
    ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_stock_nonnegative" CHECK ("stock" >= 0) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductBatch_stock_nonnegative') THEN
    ALTER TABLE "ProductBatch" ADD CONSTRAINT "ProductBatch_stock_nonnegative" CHECK ("stock" >= 0) NOT VALID;
  END IF;
END $$;
