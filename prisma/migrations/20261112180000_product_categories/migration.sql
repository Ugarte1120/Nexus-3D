BEGIN;

CREATE TABLE "product_categories" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "businessId" UUID NOT NULL,
  "name" VARCHAR(80) NOT NULL,
  "nameKey" VARCHAR(80) NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "product_categories_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "product_categories_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "product_categories_name_check" CHECK (length("name") > 0 AND "name" = btrim(regexp_replace("name", '\s+', ' ', 'g'))),
  CONSTRAINT "product_categories_nameKey_check" CHECK ("nameKey" = lower("name"))
);
CREATE UNIQUE INDEX "product_categories_businessId_name_key" ON "product_categories"("businessId", "name");
CREATE UNIQUE INDEX "product_categories_businessId_nameKey_key" ON "product_categories"("businessId", "nameKey");

-- Preserve legacy categories, merging only case and whitespace variants.
INSERT INTO "product_categories" ("businessId", "name", "nameKey")
SELECT "businessId", min(clean_name), lower(clean_name)
FROM (
  SELECT "businessId", coalesce(nullif(btrim(regexp_replace(category, '\s+', ' ', 'g')), ''), 'General') AS clean_name
  FROM "products"
) legacy
GROUP BY "businessId", lower(clean_name);

UPDATE "products" p SET "category" = c."name"
FROM "product_categories" c
WHERE c."businessId" = p."businessId"
  AND c."nameKey" = lower(coalesce(nullif(btrim(regexp_replace(p.category, '\s+', ' ', 'g')), ''), 'General'));

ALTER TABLE "products" ALTER COLUMN "category" DROP DEFAULT;
ALTER TABLE "products" ADD CONSTRAINT "products_businessId_category_fkey"
  FOREIGN KEY ("businessId", "category") REFERENCES "product_categories"("businessId", "name") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The same defaults apply to existing businesses and every future business.
CREATE FUNCTION seed_product_categories(target_business UUID) RETURNS void
LANGUAGE sql SET search_path = public AS $$
  INSERT INTO product_categories ("businessId", name, "nameKey")
  SELECT target_business, name, lower(name) FROM (VALUES
    ('Figuras y miniaturas'), ('Juegos y juguetes'), ('Hogar y decoración'),
    ('Organización y soportes'), ('Refacciones y piezas funcionales'),
    ('Herramientas y taller'), ('Prototipos y maquetas'), ('Cosplay y utilería'),
    ('Joyería y accesorios'), ('Otros')
  ) defaults(name)
  ON CONFLICT ("businessId", "nameKey") DO NOTHING;
$$;
SELECT seed_product_categories(id) FROM businesses;

CREATE FUNCTION initialize_business_product_categories() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  PERFORM seed_product_categories(NEW.id);
  RETURN NEW;
END;
$$;
CREATE TRIGGER initialize_product_categories AFTER INSERT ON businesses
FOR EACH ROW EXECUTE FUNCTION initialize_business_product_categories();

ALTER TABLE "product_categories" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "product_categories" FROM anon, authenticated;
REVOKE ALL ON FUNCTION seed_product_categories(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION initialize_business_product_categories() FROM PUBLIC, anon, authenticated;

COMMIT;
