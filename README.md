# Nexus 3D operations system

Nexus 3D is a single-business application for managing 3D-printing products,
custom jobs, materials, costs, orders, and production. The first delivery
establishes the branded application shell before persistence and business
workflows are introduced.

## Quick start

1. Install dependencies with `npm install`.
2. Start the local server with `npm run dev`.
3. Open [http://localhost:3000](http://localhost:3000).

## Checks

| Command | Purpose |
| --- | --- |
| `npm run lint` | Check Next.js and TypeScript lint rules. |
| `npm run typecheck` | Verify TypeScript without emitting files. |
| `npm test` | Run domain unit tests once. |
| `npm run build` | Produce and validate the production bundle. |
| `npm audit` | Check installed dependencies for known vulnerabilities. |

## Foundation decisions

| Area | Decision |
| --- | --- |
| Application | Next.js App Router with strict TypeScript. |
| Styling | Tailwind CSS 4 plus semantic Nexus design tokens. |
| Persistence | PostgreSQL with Prisma ORM and versioned migrations. |
| Deployment | Private hosted web application for desktop and mobile access. |
| Authentication | Supabase Auth with server-verified sessions and no public signup UI. |
| Scope | One business; no SaaS tenancy or module marketplace. |
| Delivery | Incremental work units with verification in each unit. |
| Brand source | Files in `Logos nexus/` remain the untouched originals. |

Runtime-ready copies of selected brand assets live in `public/brand/`.

## Current scope

- Branded responsive dashboard shell.
- Live operational summary backed by PostgreSQL data.
- Guided setup sequence for a new workshop.
- Responsive routed navigation for every operational module.
- Pending-count badges on desktop and mobile navigation, including a combined
  badge on mobile **More** for sections outside the bottom bar. Zero counts are
  hidden and visual counts above 99 show `99+`. Counts refresh after operational
  changes, every 60 seconds while visible, and immediately on returning to the app.
  Opening a section does not clear its badge.
- PostgreSQL workflows for workshop settings, inventory, catalog pricing,
  customers, quotes, orders, production, payments, expenses, and cash balance.
- Tested pricing calculation for production cost, failure reserve, commission,
  and target margin.
- Private Supabase login, verified server sessions, and logout.
- Administrator-only user management with manually shared, expiring invitations
  and password-recovery links; no SMTP provider required.
- Personal profiles with private avatar uploads and initials fallback.
- Functional workshop configuration for business costs and printer management.
- Guided product administration with multi-material recipes, live price previews,
  five direct-to-Supabase images up to 5 MiB each, publication controls, and editable
  product records. Private staging and server validation keep uploads compatible
  with Vercel without sending product file bodies through Server Actions.
- Public customer catalog at `/productos` with product detail pages, "price from"
  messaging, and quote requests that flow into the internal quotations module.
- Mobile-first NFC contact pages managed from `/paginas-nfc`, including optional
  image uploads and automatic publication to the configured GitHub Pages repository.

### Pending-count rules

| Section | Counted work |
| --- | --- |
| Quotes | New public requests, draft quotes, and accepted quotes without an order. |
| Orders | Pending confirmation or ready for delivery. |
| Production | Queued, paused, or failed jobs on orders that are not completed/cancelled. |
| Inventory | Active materials at or below the reorder point, using all inventory movements. |

The persistence model covers business settings, printer technologies, printers,
materials, products, customers, sales, production, and auditable inventory and
financial movements. Copy `.env.example` to a local secret file and provide the
Supabase public configuration, `DATABASE_URL`, and `DIRECT_URL` before connecting
to the hosted services. Public user signup is not exposed by the application.

Before enabling user management, follow [the activation guide](docs/user-management.md)
to apply the migration, configure the explicit initial administrator and server
secret, and disable signup in the hosted Supabase project.

Before deploying operational writes, follow [the production hardening guide](docs/production-hardening.md)
for migration preflight, deployment order, upload limits, and acceptance checks.
The [image upload guide](docs/product-image-uploads.md) covers Storage permissions,
retries, cleanup, and the Vercel-compatible upload contract.
The [quotation workflow guide](docs/quotation-workflow.md) covers prospect review,
editable proposals, Nexus-branded PDFs, customer acceptance and migration activation.
The [NFC pages guide](docs/nfc-pages.md) covers GitHub token permissions, deployment
configuration, page URLs, and public contact information.
# Nexus-3D
