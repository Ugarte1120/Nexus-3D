ALTER TABLE "products"
  ADD COLUMN "machineTimeUnit" VARCHAR(7) NOT NULL DEFAULT 'minutes',
  ADD COLUMN "manualPrice" DECIMAL(12,2);

ALTER TABLE "products"
  ADD CONSTRAINT "Product_machineTimeUnit_check" CHECK ("machineTimeUnit" IN ('minutes', 'hours')),
  ADD CONSTRAINT "Product_manualPrice_check" CHECK ("manualPrice" IS NULL OR "manualPrice" > 0);
