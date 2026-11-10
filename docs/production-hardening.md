# Deploy the operational integrity fixes

Apply the database migration before serving the new application. These changes
prevent concurrent overpayments, overscheduling, negative stock withdrawals,
repeated production consumption, duplicate conversions, and unbounded public
quote inserts. They do not configure your hosting provider or create backups.

## Deployment order

1. Back up the database and Storage objects; verify access to the restore process.
2. Pause application writes, including old application instances. Run the preflight
   queries below against the intended database using an authorized operator account.
3. Investigate any returned rows before proceeding. Never silently delete financial
   or inventory history to make a migration succeed.
4. With the intended deployment secrets configured, run `npm run db:migrate`,
   `npm run db:generate`, and `npm run build`.
5. Start only the new release. Perform the acceptance checks below before reopening
   writes. Do not run an old application version alongside the new one: old writers
   do not acquire the shared business lock or supply idempotency keys.

Also complete [account activation](user-management.md), including hosted signup
disablement and a second trusted administrator. No live migration or hosting
configuration is performed automatically by this patch.

## Preflight existing data

The migration deliberately rejects duplicate job/material consumption rather than
erasing ledger entries. Run this query before applying it:

```sql
SELECT "productionJobId", "materialId", count(*)
FROM public.inventory_movements
WHERE "productionJobId" IS NOT NULL AND type = 'CONSUMPTION'
GROUP BY "productionJobId", "materialId"
HAVING count(*) > 1;
```

Check historical stock and balances too. The fixes prevent new violations; they
do not repair previously incorrect balances:

```sql
SELECT "materialId", sum("quantityDelta") AS stock
FROM public.inventory_movements
GROUP BY "materialId" HAVING sum("quantityDelta") < 0;

WITH totals AS (
  SELECT "orderId", sum(quantity * "unitPrice") AS total
  FROM public.order_items GROUP BY "orderId"
), receipts AS (
  SELECT "orderId", sum(amount) AS paid
  FROM public.payments GROUP BY "orderId"
)
SELECT receipts."orderId", receipts.paid, coalesce(totals.total, 0) AS total
FROM receipts LEFT JOIN totals USING ("orderId")
WHERE receipts.paid > coalesce(totals.total, 0);
```

## Behavior and limits

| Area | Contract |
| --- | --- |
| Serialized writes | Payments, production scheduling/completion, manual stock changes, order-state changes and quote conversions lock the business row in a short `READ COMMITTED` transaction. This favors correctness over parallel write throughput for one workshop. Future writers must use the same helper. |
| Retry keys | Each rendered payment/scheduling form supplies a UUID `requestId`. An identical retry is a no-op; reuse with other data is rejected. Existing historical keys remain null. Keys are not authorization. |
| Production | Start a queued job before completing it. Completed, failed and cancelled jobs cannot reopen; repeating the same status is a no-op. Create a new job to retry failed work. |
| Stock and money | Payments use exact decimal arithmetic and at most two fractional digits; manual movements use at most three. Stock withdrawals cannot exceed the available balance. |
| Orders | Finished orders cannot reopen. Active jobs must be cancelled before their order. Ready/delivered states require fully completed production. |
| Public requests | Shared PostgreSQL counters allow 60 attempts per minute globally and five per contact per 15 minutes. Both email and normalized phone are checked when present. Counters survive restarts and are atomic across workers. Persistence failures reject the request. |
| Abuse tradeoff | Contact quotas and the global budget limit inserts, not all HTTP traffic or distributed denial of service. Attackers can temporarily exhaust the public budget. Add edge/IP protection at a trusted reverse proxy; do not trust arbitrary forwarding headers. |
| Counter retention | Contact keys are SHA-256 digests, not plaintext contact details or guaranteed anonymization. Expired counters older than 24 hours are removed on the next submission. |
| Product uploads | Up to five JPEG/PNG/WebP files, 5 MiB each, directly from the Nexus form to private Supabase staging. The server validates actual sizes/signatures one image at a time and publishes validated bytes before attaching references atomically. Next body limits are 3 MiB for metadata and avatars; product files bypass Vercel ingress. |

**Vercel deployment:** the direct-upload flow avoids the 4.5 MB Function request
limit; do not restore multipart product uploads or increase Next body limits to
try to bypass the platform limit. Apply the `20261110130000_direct_product_image_uploads`
migration before this release. It creates private staging/reservations and removes
browser write policies from the public product bucket. `SUPABASE_SECRET_KEY` is
required on the server for signing, validation, publication and image deletion.
See [the image upload contract](product-image-uploads.md) for permissions, retries,
cleanup and deployment acceptance checks. Apply edge traffic limits to public routes.

## Acceptance checks

- [ ] Submit the same payment twice: one receipt. Submit two different payments
      concurrently against the same final balance: no overpayment.
- [ ] Schedule competing jobs for the last remaining unit: only one succeeds.
- [ ] Repeat production completion: stock changes once. Reopening a terminal job
      fails. Competing stock withdrawals never produce a negative balance.
- [ ] Convert a public request or accepted quote twice: one resulting record.
- [ ] Exhaust the contact quota: no further inserts; recovery follows window expiry.
- [ ] Upload five actual 5 MiB images from the deployed Nexus form directly to
      Supabase. No request to Vercel carries product file bytes. Forged signatures,
      oversized files, foreign/expired references and more than five images fail.
- [ ] Run the browser flow: public request → quote → order → started production →
      completion → stock consumption → payment. Verify disabled-member denial too.
- [ ] Confirm error alerts, uptime checks, database/Storage restoration and release
      rollback ownership. Do not undo ledger constraints as an unreviewed rollback.

Local checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
Tests include real PostgreSQL SQL and migration constraints via PGlite, plus action
regressions with a simulated mutex. They are not a multi-connection hosted
concurrency test or a complete browser acceptance run.
