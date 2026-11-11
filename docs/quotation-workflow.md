# Prepare, issue and follow up on quotations

New inquiries remain prospects until the customer accepts the proposal. Preparing
a draft or generating/downloading its PDF never creates a customer or an order.

## Operator workflow

1. Open **Cotizaciones → Solicitudes → Abrir detalle** and review the original
   message, contact information, product photo and requested quantity.
2. Select **Preparar cotización**. Edit the contact, description, quantity, unit
   price, validity, delivery/payment terms and customer-facing observations.
3. Save the proposal and inspect **Vista previa**. Draft PDFs are labeled as drafts.
4. Select **Generar PDF definitivo** when the proposal is ready. This archives
   the exact PDF, including embedded photos, and locks its commercial content.
5. Select **Enviar cotización** to open the customer's WhatsApp chat with a
   prepared message and a real link to the final PDF. Review and send the message
   in WhatsApp, then select **Marcar como enviada**. Manual PDF download remains
   available. Opening WhatsApp never confirms delivery or changes quotation status.
6. Select **El cliente aceptó** only after the customer confirms acceptance.
   The customer is linked or created atomically, without overwriting existing data.
7. Select **Crear pedido** to carry the accepted products and prices into an order.

Internal notes remain editable in every state and are never exported. The activity
timeline records proposal changes, PDF issuance, status changes and order creation.
Rejected/expired proposals and issued commercial content cannot be reopened or
edited; create a new proposal if the terms change.

## Customer matching

| Situation | Result |
| --- | --- |
| A customer is already linked | Reuse that customer within the business. |
| One email or phone match | Reuse it; never overwrite its details. |
| No match | Create the customer on acceptance. |
| Multiple matches, including conflicting channels | Stop acceptance; review and explicitly select the correct customer. |

Emails are trimmed and lowercased. Phone punctuation and international `00`
prefixes are normalized, but country codes are never guessed: include the same
country code consistently. Names are not identity keys. Business-row locking makes
repeated acceptance and competing acceptances safe from duplicate creation through
this workflow. Historical duplicates are not automatically merged or removed.

## Share a quotation through WhatsApp

- The button requires an issued final PDF and a valid phone with country code.
  Country codes are never guessed. Rejected, expired or out-of-validity proposals
  cannot generate new links.
- The prepared message contains the actual PDF address, not placeholder text.
  No WhatsApp Business API or automatic file attachment is involved.
- Each send preparation creates an independent link valid for **30 days**.
  Previously shared links remain valid until expiry or revocation. The customer
  can open/download the exact archived PDF without signing in.
- Links are bearer credentials: anyone receiving or forwarding a link can read
  that PDF. They expose no dashboard, internal notes or original request text.
  Tokens have 256 bits of randomness; only SHA-256 hashes are stored.
- **Revocar ligas compartidas** invalidates all links for that quotation. It does
  not remove PDFs already downloaded. A subsequent send creates a new link.
- If the browser blocks the new window, use **Abrir WhatsApp nuevamente** after
  preparation. The app cannot verify that the user pressed Send in WhatsApp.

Set `NEXUS_APP_URL` to the public HTTPS origin (for example,
`https://nexus.example.com`) before sharing; localhost is for development only
and is not reachable by customers. Apply `20261111160000_quote_share_links` with
`npm run db:migrate` before deploying this feature, and regenerate the Prisma
client with `npm run db:generate` for local development.

### Customer PDF HTTP contract

`GET /cotizacion/{token}` is anonymous and requires only the unguessable link.
It serves the archived final PDF inline; `?download=1` selects attachment delivery.
It never renders drafts, exposes other quote fields, or mutates quotation state.

| Response | Meaning |
| --- | --- |
| `200 application/pdf` | Exact archived PDF with a quotation filename. |
| `404 application/json` | Malformed, unknown, revoked or expired link, or unavailable final PDF. |
| `503 application/json` | Temporary storage/database failure; retry is safe. |

All responses use `Cache-Control: private, no-store`, `Referrer-Policy: no-referrer`,
`X-Content-Type-Options: nosniff` and `X-Robots-Tag: noindex, nofollow, noarchive`.
JSON errors contain `{ "error": "Human-readable message" }`. Do not record full
customer URLs in analytics or access logs: the token in the path grants access.
The existing `/cotizaciones/{uuid}/pdf` endpoint remains administrator-only.

## Activation and historical records

Apply `20261111140000_quote_workflow` with `npm run db:migrate` **before deploying
the new application**, then run `npm run db:generate` for local development.
The migration is additive: existing customer contacts and product image references
are copied into quotations without modifying original prices or observations.

The server requires the existing Supabase configuration and `SUPABASE_SECRET_KEY`
to load photos from the product-images bucket. Missing photos use a placeholder;
unavailable or invalid referenced image files produce a recoverable error rather
than silently issuing an incomplete document. Re-save a draft after repairing or
removing the product's photo to refresh its reference.

Historical converted requests cannot be reliably linked to their original quotes,
so the application does not guess a link or reconvert them. Historical sent quotes
without archived PDF bytes have a clearly identified reconstructed draft preview,
not a fabricated original. Existing customers are never retroactively deleted.

PDF bytes are stored in PostgreSQL to make issuance atomic with the audit record.
List/detail queries exclude the binary column; consider object storage if document
volume eventually makes database storage unsuitable. PDFs use the business currency,
explicit payment/delivery terms and the Nexus logo. No tax or deposit amount is
invented, and no electronic-signature or fiscal-invoice functionality is implied.

## PDF HTTP contract

`GET /cotizaciones/{uuid}/pdf` requires an active administrator session. It serves
the archived final PDF, or renders a watermarked draft if none exists. The request
does not modify state. `?download=1` selects attachment rather than inline delivery.

| Response | Meaning |
| --- | --- |
| `200 application/pdf` | Private PDF; `Content-Disposition` contains the quote filename. |
| `401 application/json` | Missing/expired/disabled session. |
| `404 application/json` | Invalid identifier, unknown quote or another business's quote. |
| `422 application/json` | Referenced product image needs attention. |
| `500 application/json` | Unexpected rendering failure; safe retry message. |

Responses use `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`.
JSON errors use `{ "error": "Human-readable message" }`. The original message and
internal notes are excluded through an explicit PDF field allowlist.

## Verification

Run `npm test`, `npm run typecheck`, `npm run lint` and `npm run build`.
Tests cover normalized matching, ambiguous contacts, concurrent/repeated acceptance,
business scoping, revision conflicts, immutable PDF downloads, actual multipage PDF
rendering with embedded images, WebP conversion and migration backfill/constraints.
Before release, manually check the authenticated workflow on desktop/mobile with
real Storage images and inspect the final PDF. No hosted data is changed by tests.
