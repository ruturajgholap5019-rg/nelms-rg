# NCLMS — NEP Credit & Learning Management System

A multi-institution academic credit and learning management platform for universities, colleges, students, evaluators, and approved external learning providers.

## Monorepo Structure
- `apps/web` — Next.js App Router (TypeScript, Tailwind CSS)
- `apps/api` — NestJS REST API (`/api/v1`, OpenAPI, modular monolith)
- `apps/worker` — Standalone background job processor (PostgreSQL outbox)
- `packages/ui` — Shared institutional design system
- `packages/contracts` — Shared API DTOs and contracts
- `packages/validation` — Shared Zod validation schemas
- `packages/types` — Shared domain enums and TypeScript types
- `packages/config` — Shared ESLint and TypeScript configurations
- `database/prisma` — Prisma schema and migrations

## Quick Start (Local Development)
```bash
pnpm install
cp .env.example .env
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

See `PROJECT_STATUS.md` and `ROADMAP.md` for current phase and progress.
