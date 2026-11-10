ALTER TYPE "MeasurementUnit" ADD VALUE 'KILOGRAM';

ALTER TABLE "materials"
ALTER COLUMN "reorderPoint" TYPE DECIMAL(14, 2)
USING ROUND("reorderPoint", 2);
