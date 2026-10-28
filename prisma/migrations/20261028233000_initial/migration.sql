-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "MeasurementUnit" AS ENUM ('GRAM', 'MILLILITER', 'UNIT');

-- CreateEnum
CREATE TYPE "PrinterStatus" AS ENUM ('PLANNED', 'AVAILABLE', 'PRINTING', 'MAINTENANCE', 'OUT_OF_SERVICE');

-- CreateEnum
CREATE TYPE "InventoryMovementType" AS ENUM ('PURCHASE', 'CONSUMPTION', 'WASTE', 'ADJUSTMENT', 'RETURN');

-- CreateTable
CREATE TABLE "businesses" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "currencyCode" CHAR(3) NOT NULL DEFAULT 'MXN',
    "locale" VARCHAR(20) NOT NULL DEFAULT 'es-MX',
    "timezone" VARCHAR(80) NOT NULL DEFAULT 'America/Mexico_City',
    "electricityRate" DECIMAL(12,4) NOT NULL DEFAULT 0,
    "laborHourlyCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "defaultMarginBasisPoints" INTEGER NOT NULL DEFAULT 3000,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "businesses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "technology_profiles" (
    "id" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "description" TEXT,
    "materialUnit" "MeasurementUnit" NOT NULL,
    "isBuiltIn" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "technology_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "printers" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "technologyProfileId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "manufacturer" VARCHAR(100),
    "model" VARCHAR(100),
    "status" "PrinterStatus" NOT NULL DEFAULT 'PLANNED',
    "acquisitionCost" DECIMAL(12,2),
    "powerWatts" INTEGER,
    "machineHourlyCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "printers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "materials" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "technologyProfileId" UUID,
    "name" VARCHAR(120) NOT NULL,
    "category" VARCHAR(80) NOT NULL,
    "brand" VARCHAR(100),
    "color" VARCHAR(80),
    "unit" "MeasurementUnit" NOT NULL,
    "unitCost" DECIMAL(14,6) NOT NULL DEFAULT 0,
    "reorderPoint" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "materials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_movements" (
    "id" UUID NOT NULL,
    "materialId" UUID NOT NULL,
    "type" "InventoryMovementType" NOT NULL,
    "quantityDelta" DECIMAL(14,3) NOT NULL,
    "unitCost" DECIMAL(14,6),
    "note" TEXT,
    "occurredAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_movements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "technology_profiles_code_key" ON "technology_profiles"("code");

-- CreateIndex
CREATE INDEX "printers_businessId_status_idx" ON "printers"("businessId", "status");

-- CreateIndex
CREATE INDEX "printers_technologyProfileId_idx" ON "printers"("technologyProfileId");

-- CreateIndex
CREATE INDEX "materials_businessId_isActive_idx" ON "materials"("businessId", "isActive");

-- CreateIndex
CREATE INDEX "materials_technologyProfileId_idx" ON "materials"("technologyProfileId");

-- CreateIndex
CREATE INDEX "inventory_movements_materialId_occurredAt_idx" ON "inventory_movements"("materialId", "occurredAt");

-- AddForeignKey
ALTER TABLE "printers" ADD CONSTRAINT "printers_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "printers" ADD CONSTRAINT "printers_technologyProfileId_fkey" FOREIGN KEY ("technologyProfileId") REFERENCES "technology_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "materials" ADD CONSTRAINT "materials_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "materials" ADD CONSTRAINT "materials_technologyProfileId_fkey" FOREIGN KEY ("technologyProfileId") REFERENCES "technology_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Protect business invariants that are not expressible in Prisma schema syntax.
ALTER TABLE "businesses"
    ADD CONSTRAINT "businesses_electricityRate_nonnegative" CHECK ("electricityRate" >= 0),
    ADD CONSTRAINT "businesses_laborHourlyCost_nonnegative" CHECK ("laborHourlyCost" >= 0),
    ADD CONSTRAINT "businesses_defaultMarginBasisPoints_range" CHECK ("defaultMarginBasisPoints" >= 0 AND "defaultMarginBasisPoints" < 10000);

ALTER TABLE "printers"
    ADD CONSTRAINT "printers_acquisitionCost_nonnegative" CHECK ("acquisitionCost" IS NULL OR "acquisitionCost" >= 0),
    ADD CONSTRAINT "printers_powerWatts_positive" CHECK ("powerWatts" IS NULL OR "powerWatts" > 0),
    ADD CONSTRAINT "printers_machineHourlyCost_nonnegative" CHECK ("machineHourlyCost" >= 0);

ALTER TABLE "materials"
    ADD CONSTRAINT "materials_unitCost_nonnegative" CHECK ("unitCost" >= 0),
    ADD CONSTRAINT "materials_reorderPoint_nonnegative" CHECK ("reorderPoint" >= 0);

ALTER TABLE "inventory_movements"
    ADD CONSTRAINT "inventory_movements_quantityDelta_nonzero" CHECK ("quantityDelta" <> 0),
    ADD CONSTRAINT "inventory_movements_unitCost_nonnegative" CHECK ("unitCost" IS NULL OR "unitCost" >= 0);

-- Built-in profiles stay selectable while allowing custom profiles later.
INSERT INTO "technology_profiles" (
    "id",
    "code",
    "name",
    "description",
    "materialUnit",
    "isBuiltIn",
    "createdAt",
    "updatedAt"
) VALUES
    ('00000000-0000-4000-8000-000000000001', 'FDM', 'FDM / FFF', 'Filament-based material extrusion.', 'GRAM', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000002', 'RESIN', 'Resin (SLA / MSLA)', 'Photopolymer resin printing.', 'MILLILITER', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('00000000-0000-4000-8000-000000000003', 'OTHER', 'Other', 'Generic profile for another printing technology.', 'UNIT', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
