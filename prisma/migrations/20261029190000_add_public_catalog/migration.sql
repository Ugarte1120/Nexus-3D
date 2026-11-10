CREATE TYPE "QuoteRequestStatus" AS ENUM ('NEW', 'CONTACTED', 'CONVERTED', 'CLOSED');

ALTER TABLE "products"
  ADD COLUMN "printerId" UUID,
  ADD COLUMN "slug" VARCHAR(180),
  ADD COLUMN "category" VARCHAR(80) NOT NULL DEFAULT 'General',
  ADD COLUMN "publicDescription" TEXT,
  ADD COLUMN "isPublished" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "publishedAt" TIMESTAMPTZ(3);

UPDATE "products" SET "slug" = 'product-' || LEFT("id"::text, 8) WHERE "slug" IS NULL;
ALTER TABLE "products" ALTER COLUMN "slug" SET NOT NULL;
CREATE UNIQUE INDEX "products_businessId_slug_key" ON "products"("businessId", "slug");
CREATE INDEX "products_printerId_idx" ON "products"("printerId");
CREATE INDEX "products_businessId_isPublished_category_idx" ON "products"("businessId", "isPublished", "category");
ALTER TABLE "products" ADD CONSTRAINT "products_printerId_fkey" FOREIGN KEY ("printerId") REFERENCES "printers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "product_images" (
  "id" UUID NOT NULL,
  "productId" UUID NOT NULL,
  "storagePath" VARCHAR(500) NOT NULL,
  "publicUrl" VARCHAR(1000) NOT NULL,
  "altText" VARCHAR(180),
  "position" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "product_images_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "product_images_productId_position_idx" ON "product_images"("productId", "position");
ALTER TABLE "product_images" ADD CONSTRAINT "product_images_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "quote_requests" (
  "id" UUID NOT NULL,
  "businessId" UUID NOT NULL,
  "productId" UUID NOT NULL,
  "status" "QuoteRequestStatus" NOT NULL DEFAULT 'NEW',
  "name" VARCHAR(140) NOT NULL,
  "email" VARCHAR(200),
  "phone" VARCHAR(40),
  "quantity" INTEGER NOT NULL DEFAULT 1,
  "message" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "quote_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "quote_requests_quantity_positive" CHECK ("quantity" > 0),
  CONSTRAINT "quote_requests_contact_required" CHECK ("email" IS NOT NULL OR "phone" IS NOT NULL)
);
CREATE INDEX "quote_requests_businessId_status_createdAt_idx" ON "quote_requests"("businessId", "status", "createdAt");
CREATE INDEX "quote_requests_productId_idx" ON "quote_requests"("productId");
ALTER TABLE "quote_requests" ADD CONSTRAINT "quote_requests_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "quote_requests" ADD CONSTRAINT "quote_requests_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('product-images', 'product-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "Authenticated users upload product images"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'product-images');

CREATE POLICY "Authenticated users update product images"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'product-images')
WITH CHECK (bucket_id = 'product-images');

CREATE POLICY "Authenticated users delete product images"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'product-images');
