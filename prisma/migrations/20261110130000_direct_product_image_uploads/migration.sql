CREATE TABLE public.product_image_uploads (
  id UUID PRIMARY KEY,
  "batchId" UUID NOT NULL,
  position INTEGER NOT NULL CHECK (position >= 0 AND position < 5),
  "businessId" UUID NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  "userId" UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  "productId" UUID REFERENCES public.products(id) ON DELETE SET NULL ON UPDATE CASCADE,
  "expectedBytes" INTEGER NOT NULL CHECK ("expectedBytes" > 0 AND "expectedBytes" <= 5242880),
  "mimeType" VARCHAR(40) NOT NULL CHECK ("mimeType" IN ('image/jpeg', 'image/png', 'image/webp')),
  "stagingPath" VARCHAR(500) NOT NULL,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "validatedAt" TIMESTAMPTZ(3),
  "consumedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "product_image_uploads_stagingPath_key" ON public.product_image_uploads("stagingPath");
CREATE UNIQUE INDEX "product_image_uploads_batchId_position_key" ON public.product_image_uploads("batchId", position);
CREATE INDEX "product_image_uploads_businessId_userId_expiresAt_idx" ON public.product_image_uploads("businessId", "userId", "expiresAt");
ALTER TABLE public.product_image_uploads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.product_image_uploads FROM PUBLIC, anon, authenticated;

-- Only server-issued, non-upserting upload tokens can write to private staging.
-- No anonymous/authenticated SELECT, UPDATE, DELETE or general INSERT policy.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('product-image-staging', 'product-image-staging', false, 5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']);

-- Only the trusted server may publish validated bytes. Existing URLs keep working.
DROP POLICY "Members upload business product images" ON storage.objects;
DROP POLICY "Members update business product images" ON storage.objects;
DROP POLICY "Members delete business product images" ON storage.objects;
