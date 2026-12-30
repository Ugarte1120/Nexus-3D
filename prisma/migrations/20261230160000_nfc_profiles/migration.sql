CREATE TABLE "nfc_profiles" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "tagline" VARCHAR(140),
    "whatsapp" VARCHAR(20),
    "phone" VARCHAR(40),
    "address" VARCHAR(240),
    "imagePath" VARCHAR(180),
    "publishedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "nfc_profiles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "nfc_profiles_businessId_slug_key" ON "nfc_profiles"("businessId", "slug");
CREATE INDEX "nfc_profiles_businessId_createdAt_idx" ON "nfc_profiles"("businessId", "createdAt");

ALTER TABLE "nfc_profiles" ADD CONSTRAINT "nfc_profiles_businessId_fkey"
  FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
