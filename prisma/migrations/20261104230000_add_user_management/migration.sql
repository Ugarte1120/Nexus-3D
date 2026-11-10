CREATE TYPE "UserStatus" AS ENUM ('INVITED', 'ACTIVE', 'DISABLED');
CREATE TYPE "AccountLinkType" AS ENUM ('INVITATION', 'RECOVERY');

CREATE TABLE "user_profiles" (
  "id" UUID PRIMARY KEY,
  "businessId" UUID NOT NULL REFERENCES "businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "email" VARCHAR(254) NOT NULL UNIQUE CHECK ("email" = lower("email")),
  "name" VARCHAR(120) NOT NULL,
  "role" VARCHAR(20) NOT NULL DEFAULT 'ADMIN' CHECK ("role" = 'ADMIN'),
  "status" "UserStatus" NOT NULL DEFAULT 'INVITED',
  "avatarPath" VARCHAR(500),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "user_profiles_businessId_status_role_idx" ON "user_profiles"("businessId", "status", "role");

CREATE TABLE "account_links" (
  "id" UUID PRIMARY KEY,
  "userId" UUID NOT NULL REFERENCES "user_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "createdById" UUID NOT NULL REFERENCES "user_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "type" "AccountLinkType" NOT NULL,
  "tokenHash" CHAR(64) NOT NULL UNIQUE,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "usedAt" TIMESTAMPTZ(3),
  "revokedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "account_links_userId_type_createdAt_idx" ON "account_links"("userId", "type", "createdAt");

-- This identity lookup is independent of caller-editable JWT metadata.
CREATE FUNCTION public.current_business_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT "businessId" FROM public.user_profiles
  WHERE id = (SELECT auth.uid()) AND status = 'ACTIVE' AND role = 'ADMIN'
$$;
REVOKE ALL ON FUNCTION public.current_business_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_business_id() TO authenticated;

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.account_links FROM anon, authenticated;
REVOKE ALL ON public.user_profiles FROM anon, authenticated;
GRANT SELECT ON public.user_profiles TO authenticated;
CREATE POLICY "Active members read business profiles" ON public.user_profiles
FOR SELECT TO authenticated USING ("businessId" = public.current_business_id());

-- All account-management mutations use this lock, including the last-admin check.
CREATE FUNCTION public.protect_last_administrator() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(20261104, 1);
  IF OLD.status = 'ACTIVE' AND OLD.role = 'ADMIN' AND
     (TG_OP = 'DELETE' OR NEW.status <> 'ACTIVE' OR NEW.role <> 'ADMIN' OR NEW."businessId" <> OLD."businessId") THEN
    IF NOT EXISTS (SELECT 1 FROM public.user_profiles
      WHERE "businessId" = OLD."businessId" AND id <> OLD.id AND status = 'ACTIVE' AND role = 'ADMIN') THEN
      RAISE EXCEPTION 'Cannot remove the last active administrator';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER protect_last_administrator BEFORE UPDATE OR DELETE ON public.user_profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_last_administrator();

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('avatars', 'avatars', false, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp']);

CREATE POLICY "Active members read avatars" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'avatars' AND EXISTS (
  SELECT 1 FROM public.user_profiles WHERE id::text = (storage.foldername(storage.objects.name))[1]
  AND "businessId" = public.current_business_id()
));
CREATE POLICY "Members upload own avatar" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND public.current_business_id() IS NOT NULL);
CREATE POLICY "Members delete own avatar" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND public.current_business_id() IS NOT NULL);

DROP POLICY "Authenticated users upload product images" ON storage.objects;
DROP POLICY "Authenticated users update product images" ON storage.objects;
DROP POLICY "Authenticated users delete product images" ON storage.objects;
CREATE POLICY "Members upload business product images" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'product-images' AND (storage.foldername(name))[1] = public.current_business_id()::text);
CREATE POLICY "Members update business product images" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'product-images' AND (storage.foldername(name))[1] = public.current_business_id()::text)
WITH CHECK (bucket_id = 'product-images' AND (storage.foldername(name))[1] = public.current_business_id()::text);
CREATE POLICY "Members delete business product images" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'product-images' AND (storage.foldername(name))[1] = public.current_business_id()::text);

-- Business data is accessed exclusively through server-side Prisma, not PostgREST.
-- A disabled (or self-registered) Auth identity must not bypass the application guard.
DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'businesses', 'technology_profiles', 'printers', 'materials', 'inventory_movements',
    'products', 'product_images', 'product_materials', 'customers', 'quotes', 'quote_items',
    'orders', 'order_items', 'production_jobs', 'payments', 'expenses', 'quote_requests'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', table_name);
  END LOOP;
END;
$$;
