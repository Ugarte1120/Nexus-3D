ALTER TABLE "quotes"
  ADD COLUMN "contactName" VARCHAR(140),
  ADD COLUMN "contactEmail" VARCHAR(200),
  ADD COLUMN "contactPhone" VARCHAR(40),
  ADD COLUMN "requestId" UUID,
  ADD COLUMN "originalMessage" TEXT,
  ADD COLUMN "internalNotes" TEXT,
  ADD COLUMN "deliveryTerms" TEXT,
  ADD COLUMN "paymentTerms" TEXT,
  ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "issuedPdf" BYTEA,
  ADD COLUMN "issuedAt" TIMESTAMPTZ(3);

UPDATE "quotes" q SET
  "contactName" = c."name", "contactEmail" = c."email", "contactPhone" = c."phone"
FROM "customers" c WHERE q."customerId" = c."id" AND q."businessId" = c."businessId";

ALTER TABLE "quote_items" ADD COLUMN "imagePath" VARCHAR(500), ADD COLUMN "imageUrl" VARCHAR(1000);
UPDATE "quote_items" i SET "imagePath" = img."storagePath", "imageUrl" = img."publicUrl"
FROM (
  SELECT DISTINCT ON ("productId") "productId", "storagePath", "publicUrl"
  FROM "product_images" ORDER BY "productId", "position", "createdAt", "id"
) img WHERE i."productId" = img."productId";

CREATE UNIQUE INDEX "quotes_requestId_key" ON "quotes"("requestId");
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_requestId_fkey"
  FOREIGN KEY ("requestId") REFERENCES "quote_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "quote_activity" (
  "id" UUID NOT NULL,
  "quoteId" UUID NOT NULL,
  "label" VARCHAR(240) NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "quote_activity_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "quote_activity_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "quotes"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "quote_activity_quoteId_createdAt_idx" ON "quote_activity"("quoteId", "createdAt");
ALTER TABLE "quote_activity" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "quote_activity" FROM PUBLIC, anon, authenticated;
