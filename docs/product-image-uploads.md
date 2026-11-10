# Upload five product images from Nexus on Vercel

Select, preview and save up to five images in the existing product form. Each may
be up to 5 MiB. No manual Supabase dashboard upload is required. Browser-to-Storage
uploads avoid Vercel's 4.5 MB Function request limit; server actions receive only
small metadata or UUID references. JavaScript is required for this workflow.

## Activate

1. Follow [the production rollout](production-hardening.md), including backup and
   confirmation of the target database. Apply all migrations before this release.
2. Confirm that `product-image-staging` is private, limited to 5 MiB per file, and
   has no general client read/write policy. The migration configures these rules
   and removes client write policies from the public `product-images` bucket.
3. Configure `SUPABASE_SECRET_KEY` only on the server. Keep the existing public
   Supabase URL/publishable key available at build time. Never expose the secret
   key to the browser. No new environment variable or Vercel storage service is needed.
4. Test on a Preview deployment against a non-production database/Storage project
   before enabling production writes. Existing public image URLs remain unchanged.

## Request flow and contract

All three operations are authenticated Next.js Server Actions, not stable public
REST endpoints. They check active administrator membership server-side.

| Operation | Input | Result |
| --- | --- | --- |
| `prepareProductImageUploads` | Optional existing product UUID, one to five `{size, type}` descriptors, browser-generated batch UUID | `{status: "success", uploads: [{id, path, token, expiresAt}]}` or `{status: "error", message}`. Same batch/metadata retries reuse reservations. Foreign products/batches and more than ten active pending reservations per administrator are rejected. |
| Direct Storage upload | Scoped path/token and one original `File` | Browser calls `uploadToSignedUrl` on the private staging bucket. No file bytes pass through Vercel. Tokens do not permit upsert. |
| `finalizeProductImageUpload` | One upload UUID | `{status: "success"}` or `{status: "error", message}`. Server checks ownership/expiry, downloads staged bytes, verifies exact size and signature against the expected MIME type, then uploads those validated bytes to a server-derived public path. Repeated finalization is safe. |
| `saveProduct` | Existing product fields plus zero to five repeated `imageUploadId` UUID fields; no file bodies | Product state with `status`, `message`, `productId`, `imageCount`. Product/recipe changes, count checking and image association commit in one business-locked transaction. Only validated, unexpired, actor-owned references are accepted. |

Finalization performs one image's Storage IO outside database transactions. The
server copies its validated bytes; it never moves a client-controlled object after
validation. General authenticated users cannot write/update the public image bucket.
Successful attachment consumes the reservation. Replaying a creation with those
same references reuses its product instead of creating duplicates. References
cannot be attached to another product or resurrect an image already removed.

The signature check is not a full image decoder or malware scanner. Bucket limits,
MIME restrictions and the server's actual-byte checks are independent of browser
validation. Files with an accepted signature are published with the server-selected
image MIME type and extension, not the user's filename extension.

## Retries and cleanup

- The form shows upload/validation progress and disables file reselection while
  submitting. Failed saves preserve the selection and reservations for retry.
- Successful uploads and validations are not repeated unnecessarily. If an upload
  response is lost, server validation of the actual stored object resolves the
  ambiguity rather than trusting a client error code.
- Reservations expire after two hours. Expired selections receive fresh batch IDs
  and upload tokens. Replacing a selection abandons its prior reservations until
  expiry; the ten-pending cap bounds active reservations.
- Signed upload tokens are bearer capabilities. They remain usable until their
  Supabase expiry even if membership is disabled, but permit writes only to one
  private staging path. The disabled user cannot finalize or attach those bytes.
  Do not log tokens, use them as public image URLs, or send them to analytics.
- Each preparation opportunistically cleans up at most twenty of that member's
  expired reservations, waiting **three additional hours after expiry** to outlast
  even signing retries. Cleanup removes private objects and unreferenced public
  copies, preserves public objects still referenced, and retains records if Storage
  deletion fails so a later preparation can retry.
- Cleanup is not a scheduled job. If a member stops uploading, an operator must
  invoke/reuse the scoped cleanup helper in an authorized maintenance workflow.
  Do not delete Storage SQL metadata directly. No cron job or hosted maintenance
  operation is created by this change.

## Acceptance checks

- [ ] In Nexus, create and edit a product with five real 5 MiB files, then reload
      and view the public product. Vercel requests contain metadata/references only.
- [ ] Anonymous access to staged objects fails. Direct browser writes to the
      public bucket fail; existing public image URLs and admin image deletion work.
- [ ] A sixth image, oversized file, forged signature, foreign owner/product UUID,
      unvalidated reference and expired reservation fail.
- [ ] Disconnect during an upload/finalization and retry. Fix a product-form error
      and retry. No successful earlier image is attached twice.
- [ ] Submit competing saves for the last available image slot: the database count
      stays at five. A lost creation response does not create a second product when
      retried with the same references within the reservation lifetime.
- [ ] Verify cleanup preserves referenced images and retries failed removals.

Local regression tests cover the orchestration, metadata-only actions, size/signature
checks, ownership/expiry, retries, count limits, cleanup and migration/RLS behavior.
Storage SDK calls are mocked; PGlite verifies local SQL permissions. A live Supabase
token/Storage test and complete browser/Vercel acceptance run remain deployment checks.
