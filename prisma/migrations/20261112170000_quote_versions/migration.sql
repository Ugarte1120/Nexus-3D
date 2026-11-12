BEGIN;

ALTER TABLE "quotes"
  ADD COLUMN "versionNumber" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "rootQuoteId" UUID,
  ADD COLUMN "previousVersionId" UUID,
  ADD COLUMN "adjustmentReason" VARCHAR(3000),
  ADD COLUMN "supersededAt" TIMESTAMPTZ(3),
  ADD CONSTRAINT "quotes_versionNumber_check" CHECK ("versionNumber" > 0),
  ADD CONSTRAINT "quotes_version_lineage_check" CHECK (
    ("versionNumber" = 1 AND "rootQuoteId" IS NULL AND "previousVersionId" IS NULL)
    OR ("versionNumber" > 1 AND "rootQuoteId" IS NOT NULL AND "previousVersionId" IS NOT NULL AND "rootQuoteId" <> "id" AND "previousVersionId" <> "id")
  ),
  ADD CONSTRAINT "quotes_rootQuoteId_fkey" FOREIGN KEY ("rootQuoteId") REFERENCES "quotes"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "quotes_previousVersionId_fkey" FOREIGN KEY ("previousVersionId") REFERENCES "quotes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "quotes_previousVersionId_key" ON "quotes"("previousVersionId");
CREATE UNIQUE INDEX "quotes_rootQuoteId_versionNumber_key" ON "quotes"("rootQuoteId", "versionNumber");

COMMIT;
