# ADR-001: Modular Monolith and Core Technology Stack

**Status:** Accepted
**Date:** 2026-12-15

## Context
NCLMS requires strict relational integrity across institutions, programmes, student enrolments, assessments, and an immutable credit ledger, while serving six distinct portal experiences with a small engineering team.

## Decision
- **Monorepo:** `pnpm` workspaces.
- **Frontend:** Next.js (App Router, React, TypeScript) with Tailwind CSS, Radix UI primitives, TanStack Table, React Hook Form, Zod, and Lucide icons.
- **Backend:** NestJS (TypeScript, REST `/api/v1`, OpenAPI) structured as a **modular monolith** with strict module boundaries.
- **Database & ORM:** Managed PostgreSQL with Prisma ORM (plus parameterized SQL for complex reporting/ledger queries).
- **Testing:** Jest (`apps/api`, `apps/worker`), Vitest (`apps/web`, `packages/*`), Playwright (E2E), k6 (load).

## Consequences
- Avoids premature microservice network/deployment overhead while preserving clean module boundaries for future extraction if ever needed.
- Relational foreign keys and ACID transactions protect credit ledger and academic history integrity.
