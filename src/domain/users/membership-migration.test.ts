import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Real PostgreSQL semantics, with only the Supabase-owned auth/storage schemas stubbed.
// No live database, Auth identity, secret, or application file is modified.
const db = new PGlite();
const biz = "00000000-0000-4000-8000-000000000001";
const otherBiz = "00000000-0000-4000-8000-000000000002";
const first = "00000000-0000-4000-8000-000000000011";
const second = "00000000-0000-4000-8000-000000000012";
const outsider = "00000000-0000-4000-8000-000000000013";

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE SCHEMA auth;
    CREATE SCHEMA storage;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$ SELECT string_to_array(name, '/') $$;
    CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    CREATE TABLE storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text, name text);
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    GRANT USAGE ON SCHEMA auth, storage, public TO anon, authenticated;
    GRANT ALL ON storage.objects TO anon, authenticated;
  `);
  const migrations = new URL("../../../prisma/migrations/", import.meta.url);
  for (const name of (await readdir(migrations)).filter(name => /^\d/.test(name)).sort()) {
    await db.exec(await readFile(new URL(`${name}/migration.sql`, migrations), "utf8"));
  }
  await db.exec(`
    INSERT INTO businesses(id,name,"updatedAt") VALUES ('${biz}','A',now()),('${otherBiz}','B',now());
    INSERT INTO user_profiles(id,"businessId",email,name,status,"updatedAt") VALUES
      ('${first}','${biz}','first@example.com','First','ACTIVE',now()),
      ('${second}','${biz}','second@example.com','Second','ACTIVE',now()),
      ('${outsider}','${otherBiz}','other@example.com','Other','ACTIVE',now());
    INSERT INTO storage.objects(bucket_id,name) VALUES ('avatars','${outsider}/other.png');
    INSERT INTO storage.objects(bucket_id,name) VALUES ('product-image-staging','${biz}/${first}/private.upload');
  `);
}, 30_000);

afterAll(async () => { await db.close(); });

async function authenticatedAs(id: string) {
  await db.exec("RESET ROLE; SET ROLE authenticated;");
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [id]);
}

describe("membership migration and Storage RLS", { concurrent: false }, () => {
  it("installs all migrations and isolates membership reads to the business", async () => {
    await authenticatedAs(first);
    expect((await db.query<{ id: string }>("SELECT public.current_business_id() AS id")).rows[0].id).toBe(biz);
    expect((await db.query("SELECT * FROM user_profiles")).rows).toHaveLength(2);
  });
  it("prevents direct account-link, business-table and membership-write bypasses", async () => {
    await authenticatedAs(first);
    await expect(db.query("SELECT * FROM businesses")).rejects.toThrow("permission denied");
    await expect(db.query("SELECT * FROM account_links")).rejects.toThrow("permission denied");
    await expect(db.query("SELECT * FROM request_rate_limits")).rejects.toThrow("permission denied");
    await expect(db.query("SELECT * FROM product_image_uploads")).rejects.toThrow("permission denied");
    await expect(db.query("UPDATE user_profiles SET role='ADMIN'")).rejects.toThrow("permission denied");
  });
  it("allows only owner uploads and reads avatars only from the same business", async () => {
    await authenticatedAs(first);
    await db.exec(`INSERT INTO storage.objects(bucket_id,name) VALUES ('avatars','${first}/own.png')`);
    await expect(db.exec(`INSERT INTO storage.objects(bucket_id,name) VALUES ('avatars','${second}/forged.png')`)).rejects.toThrow("row-level security");
    expect((await db.query("SELECT * FROM storage.objects WHERE bucket_id='avatars'")).rows).toHaveLength(1);
    await authenticatedAs(second);
    expect((await db.query("SELECT * FROM storage.objects WHERE bucket_id='avatars'")).rows).toHaveLength(1);
    await expect(db.exec(`DELETE FROM storage.objects WHERE name='${first}/own.png' RETURNING *`)).resolves.toBeDefined();
    await authenticatedAs(first);
    expect((await db.query("SELECT * FROM storage.objects WHERE bucket_id='avatars'")).rows).toHaveLength(1);
  });
  it("denies direct public publication and all general access to private staging", async () => {
    await authenticatedAs(first);
    await expect(db.exec(`INSERT INTO storage.objects(bucket_id,name) VALUES ('product-images','${biz}/product/photo.png')`)).rejects.toThrow("row-level security");
    await expect(db.exec(`INSERT INTO storage.objects(bucket_id,name) VALUES ('product-images','${otherBiz}/product/photo.png')`)).rejects.toThrow("row-level security");
    await expect(db.exec(`INSERT INTO storage.objects(bucket_id,name) VALUES ('product-image-staging','${biz}/${first}/photo.upload')`)).rejects.toThrow("row-level security");
    expect((await db.query("SELECT * FROM storage.objects WHERE bucket_id='product-image-staging'")).rows).toHaveLength(0);
    await db.exec("RESET ROLE");
    const bucket = (await db.query<{ public: boolean; file_size_limit: number }>("SELECT public, file_size_limit FROM storage.buckets WHERE id='product-image-staging'")).rows[0];
    expect(bucket.public).toBe(false);
    expect(Number(bucket.file_size_limit)).toBe(5 * 1024 * 1024);
  });
  it("protects the last active administrator from update and deletion", async () => {
    await db.exec(`RESET ROLE; UPDATE user_profiles SET status='DISABLED' WHERE id='${first}'`);
    await expect(db.exec(`UPDATE user_profiles SET status='DISABLED' WHERE id='${second}'`)).rejects.toThrow("last active administrator");
    await expect(db.exec(`DELETE FROM user_profiles WHERE id='${second}'`)).rejects.toThrow("last active administrator");
  });
  it("denies Storage access immediately to a disabled session", async () => {
    await authenticatedAs(first);
    expect((await db.query<{ id: string | null }>("SELECT public.current_business_id() AS id")).rows[0].id).toBeNull();
    expect((await db.query("SELECT * FROM storage.objects")).rows).toHaveLength(0);
    await expect(db.exec(`INSERT INTO storage.objects(bucket_id,name) VALUES ('avatars','${first}/disabled.png')`)).rejects.toThrow("row-level security");
  });
  it("denies anonymous access even with a forged subject", async () => {
    await db.exec("RESET ROLE; SET ROLE anon;");
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [second]);
    await expect(db.query("SELECT * FROM user_profiles")).rejects.toThrow("permission denied");
    expect((await db.query("SELECT * FROM storage.objects")).rows).toHaveLength(0);
  });
  it("enforces idempotency and one material consumption per job in PostgreSQL", async () => {
    await db.exec(`RESET ROLE;
      INSERT INTO materials(id,"businessId",name,category,unit,"updatedAt") VALUES ('00000000-0000-4000-8000-000000000020','${biz}','PLA','Filament','GRAM',now());
      INSERT INTO orders(id,"businessId","updatedAt") VALUES ('00000000-0000-4000-8000-000000000021','${biz}',now());
      INSERT INTO order_items(id,"orderId",description,quantity,"unitPrice") VALUES ('00000000-0000-4000-8000-000000000022','00000000-0000-4000-8000-000000000021','Part',1,100);
      INSERT INTO production_jobs(id,"orderItemId",quantity,"updatedAt","requestId") VALUES ('00000000-0000-4000-8000-000000000023','00000000-0000-4000-8000-000000000022',1,now(),'00000000-0000-4000-8000-000000000030');
      INSERT INTO payments(id,"orderId",amount,"requestId") VALUES ('00000000-0000-4000-8000-000000000024','00000000-0000-4000-8000-000000000021',10,'00000000-0000-4000-8000-000000000031');
      INSERT INTO inventory_movements(id,"materialId",type,"quantityDelta","productionJobId") VALUES ('00000000-0000-4000-8000-000000000025','00000000-0000-4000-8000-000000000020','CONSUMPTION',-1,'00000000-0000-4000-8000-000000000023');
    `);
    await expect(db.exec(`INSERT INTO payments(id,"orderId",amount,"requestId") VALUES (gen_random_uuid(),'00000000-0000-4000-8000-000000000021',10,'00000000-0000-4000-8000-000000000031')`)).rejects.toThrow("payments_requestId_key");
    await expect(db.exec(`INSERT INTO production_jobs(id,"orderItemId",quantity,"updatedAt","requestId") VALUES (gen_random_uuid(),'00000000-0000-4000-8000-000000000022',1,now(),'00000000-0000-4000-8000-000000000030')`)).rejects.toThrow("production_jobs_requestId_key");
    await expect(db.exec(`INSERT INTO inventory_movements(id,"materialId",type,"quantityDelta","productionJobId") VALUES (gen_random_uuid(),'00000000-0000-4000-8000-000000000020','CONSUMPTION',-1,'00000000-0000-4000-8000-000000000023')`)).rejects.toThrow("inventory_movements_job_material_consumption_key");
  });
  it("enforces upload byte and batch-position caps in the database", async () => {
    await db.exec("RESET ROLE");
    const insert = (bytes: number, position: number) => db.exec(`INSERT INTO product_image_uploads(id,"batchId",position,"businessId","userId","expectedBytes","mimeType","stagingPath","expiresAt") VALUES (gen_random_uuid(),gen_random_uuid(),${position},'${biz}','${first}',${bytes},'image/jpeg',gen_random_uuid()::text,now()+interval '2 hours')`);
    await expect(insert(5242880, 4)).resolves.toBeDefined();
    await expect(insert(5242881, 0)).rejects.toThrow("check constraint");
    await expect(insert(10, 5)).rejects.toThrow("check constraint");
  });
});
