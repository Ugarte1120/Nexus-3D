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
- Empty-state operational summary.
- Guided setup sequence for a new workshop.
- Placeholder navigation for the planned modules.
- PostgreSQL schema for business settings, technologies, printers, and inventory.
- Tested pricing calculation for production cost, failure reserve, commission,
  and target margin.
- Private Supabase login, verified server sessions, and logout.

The initial persistence model covers business settings, printer technologies,
printers, materials, and auditable inventory movements. Copy `.env.example` to a
local secret file and provide the Supabase public configuration, `DATABASE_URL`,
and `DIRECT_URL` before connecting to the hosted services. Public user signup is
not exposed by the application.
