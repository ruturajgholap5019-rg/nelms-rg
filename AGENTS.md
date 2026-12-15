# AGENTS.md — Mandatory Engineering & AI Coding Agent Rules

This file governs all development and AI coding agent contributions in the **NCLMS** repository.

## 1. Before Writing Any Code
1. Read `PROJECT_STATUS.md`, `ROADMAP.md`, and relevant ADRs in `docs/decisions/`.
2. Inspect existing modules and shared packages (`packages/*`) before creating new files.
3. Never invent academic rules, credit values, approval hierarchies, or certificate permissions. Keep academic policies data-driven and versioned.

## 2. Architecture & Module Boundaries
- **Modular Monolith:** Business logic lives in `apps/api/src/modules/*` domain services, never in controllers or `apps/web` React components.
- **Strict Isolation:** Modules must not import another module's internal Prisma queries or private helpers directly. Communicate via exported application services or transactional outbox events.
- **No Unapproved Infrastructure:** Do not add Redis, BullMQ, microservices, or Kubernetes without an approved ADR.
- **No Unnecessary Packages:** Justify any new dependency (purpose, alternatives, maintenance, bundle/security impact) before installing.

## 3. Security & Multi-Tenancy Rules
- **Server-Side Enforcement:** Every protected API endpoint must enforce authentication, role permissions, and canonical institution/scope checks on the server.
- **Tenant Context:** Never trust a client-supplied `institutionId` or URL slug alone. Always verify the authenticated user's active membership and scope.
- **Immutable Records:** `CreditLedger` and `AuditLog` entries are append-only. Never overwrite or delete approved academic/credit records; create reversal or superseding entries with a reason and actor.
- **No Sensitive Logging:** Never log passwords, OTPs, session tokens, or unnecessary PII.

## 4. Quality & Testing Gate (Definition of Done)
A feature or phase is **not** complete until:
- Server-side validation (shared Zod schemas in `packages/validation`) and authorization are implemented.
- Loading, empty, error, permission-denied, and success states are implemented in UI screens.
- Unit, integration, and multi-tenant isolation tests are written and actually executed.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` pass.
- `PROJECT_STATUS.md` and `CHANGELOG.md` are updated with exact files changed, commands run, and test results.
