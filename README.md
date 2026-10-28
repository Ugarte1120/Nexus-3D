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
| `npm run build` | Produce and validate the production bundle. |
| `npm audit` | Check installed dependencies for known vulnerabilities. |

## Foundation decisions

| Area | Decision |
| --- | --- |
| Application | Next.js App Router with strict TypeScript. |
| Styling | Tailwind CSS 4 plus semantic Nexus design tokens. |
| Scope | One business; no SaaS tenancy or module marketplace. |
| Delivery | Incremental work units with verification in each unit. |
| Brand source | Files in `Logos nexus/` remain the untouched originals. |

Runtime-ready copies of selected brand assets live in `public/brand/`.

## Current scope

- Branded responsive dashboard shell.
- Empty-state operational summary.
- Guided setup sequence for a new workshop.
- Placeholder navigation for the planned modules.

Persistence, authentication, and interactive workflows are intentionally out of
scope for this foundation unit. They will be added after the domain model and
deployment requirements are fixed.
