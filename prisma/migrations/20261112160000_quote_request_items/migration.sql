BEGIN;

CREATE TABLE "quote_request_items" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "requestId" UUID NOT NULL,
  "productId" UUID NOT NULL,
  "quantity" INTEGER NOT NULL DEFAULT 1,
  "message" VARCHAR(2000),
  "position" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "quote_request_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "quote_request_items_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "quote_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "quote_request_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "quote_request_items_requestId_productId_key" ON "quote_request_items"("requestId", "productId");
CREATE INDEX "quote_request_items_productId_idx" ON "quote_request_items"("productId");

-- Preserve every legacy request and its quantity before replacing the single-product columns.
-- Legacy requests had no upper bound; retain them rather than failing the migration.
INSERT INTO "quote_request_items" ("requestId", "productId", "quantity")
SELECT "id", "productId", "quantity" FROM "quote_requests";
ALTER TABLE "quote_request_items" ADD CONSTRAINT "quote_request_items_quantity_check" CHECK ("quantity" BETWEEN 1 AND 1000000) NOT VALID;
ALTER TABLE "quote_requests" DROP COLUMN "productId", DROP COLUMN "quantity";

ALTER TABLE "quote_request_items" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "quote_request_items" FROM anon, authenticated;

COMMIT;
