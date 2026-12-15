# Changelog

All notable changes to NCLMS will be documented in this file.

## [Unreleased]

## NCLMS Web Experience Refresh — 2026-12-16
- Replaced the basic portal-directory homepage with a responsive product landing page introducing the six role-based workspaces, core capabilities, and learning lifecycle.
- Improved global keyboard focus visibility, reduced-motion handling, text selection, and smooth anchor navigation.
- Files changed: `apps/web/src/app/page.tsx`, `apps/web/src/app/globals.css`.
- Verification: Not run in this session. No local build/test runner or linked NCLMS Vercel project was available through the connected tools. The Vercel project creation attempt returned HTTP 403.
- This is an initial UI refresh, not a claim that all portal modules or production integrations are complete.

### Portal Navigation Route Recovery
- Added catch-all routes for each portal so sidebar destinations resolve instead of showing Next.js 404 pages.
- Routed student activities/attendance, assessment, credit, and lifecycle destinations, evaluator evidence/grading, and provider attendance to existing panels.
- Added a shared portal section page with active navigation, breadcrumbs, overview links, and a clear message where a dedicated module screen is not yet implemented.
- Verification: `corepack pnpm --filter @nclms/web typecheck`, `corepack pnpm lint`, `corepack pnpm --filter @nclms/web test` (**4 passed**), `corepack pnpm --filter @nclms/web build`, and local HTTP smoke for all **38 sidebar URLs** passed.
- Files changed: `apps/web/src/components/portal-section-page.tsx`; `apps/web/src/app/(platform)/platform/[...section]/page.tsx`; `apps/web/src/app/college/[slug]/[...section]/page.tsx`; `apps/web/src/app/university/[slug]/[...section]/page.tsx`; `apps/web/src/app/provider/[slug]/[...section]/page.tsx`; `apps/web/src/app/evaluator/[...section]/page.tsx`; `apps/web/src/app/student/[collegeCode]/[...section]/page.tsx`; `PROJECT_STATUS.md`; `ROADMAP.md`; `CHANGELOG.md`.
- This restores route handling only; it does not claim that every portal workflow is implemented.

### Phase 12 Hardening and Pilot Readiness
- Added production API configuration validation for PostgreSQL, Supabase HTTPS, explicit HTTPS CORS origins, port, and API prefix; Swagger is disabled in production and responses receive security and no-store headers.
- Added API configuration tests and authenticated HTTP assertions for response headers; API startup failures now return a non-zero process status without logging secrets.
- Updated the PostgreSQL integration runner to prefer explicit environment URLs while retaining its loopback `nclms_dev` target guard.
- Extended GitHub Actions CI with an ephemeral PostgreSQL 18 service, Prisma Client generation, migration deployment, and PostgreSQL integration suites.
- Added a bounded, loopback-only health load smoke and backup/restore and pilot-readiness runbooks. No performance SLA or production readiness is inferred.
- Verified a fresh disposable local database with all 10 migrations, PostgreSQL 18 custom-format backup inspection and restore (10 applied migrations and 58 public tables matched), and 200 local health requests at concurrency 10 with zero failures.
- Verification: `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test` (**102 passed, 9 skipped**), `corepack pnpm build`, `corepack pnpm db:validate`, `corepack pnpm db:generate`, `corepack pnpm db:integration` (**3 suites / 9 tests passed**), and `corepack pnpm api:health-smoke` passed. Fresh migration and restore verification databases and temporary backup archives were removed. The GitHub Actions workflow itself was not run remotely.
- Files changed: `.env.example`; `.github/workflows/ci.yml`; `apps/api/scripts/test-database-integration.mjs`; `apps/api/src/app.module.ts`; `apps/api/src/common/app-config.spec.ts`; `apps/api/src/common/app-config.ts`; `apps/api/src/common/security-headers.middleware.ts`; `apps/api/src/integration/authentication.integration.spec.ts`; `apps/api/src/main.ts`; `docs/phase-12-hardening-proposal.md`; `docs/runbooks/backup-restore.md`; `docs/runbooks/pilot-readiness.md`; `package.json`; `scripts/api-health-load-smoke.mjs`; `PROJECT_STATUS.md`; `ROADMAP.md`; `CHANGELOG.md`.
- Production security review, managed backup/restore service configuration, live auth, and pilot acceptance remain external gates.

### Phase 11 Reports and Notifications
- Added institution-scoped aggregate dashboards, local ABC/APAAR identifier-presence indicators, export creation/status/download APIs, and college/university report screens with loading, denied, empty, error, and success states.
- Added asynchronous aggregate CSV rendering from an API-captured snapshot; exports contain aggregate counts only, and requester, tenant, and permission scope are enforced server-side.
- Added an email outbox status API and internal transactional enqueue service. Completed exports enqueue a report-ready email without including export data in the notification.
- Replaced the timer-only worker with PostgreSQL `SKIP LOCKED` claims, expiring leases, safe failure codes, bounded exponential retry, stale-lease recovery, and event-ID idempotency for the configurable HTTPS email delivery adapter.
- Added `ReportExport`, report enums, and outbox lease fields in migration `20261215200000_phase_11_reports_notifications`; applied only to disposable loopback `nclms_dev`.
- ABC/APAAR metrics indicate local identifier presence only; identifier verification/effective periods and official authority status are not assessed. Production email provider, official integrations, Supabase auth, and browser E2E remain external gates.
- Files changed: `apps/api/scripts/test-database-integration.mjs`; `apps/api/src/app.module.ts`; `apps/api/src/integration/authentication.integration.spec.ts`; `apps/api/src/modules/reports/notifications.controller.ts`; `apps/api/src/modules/reports/notifications.service.spec.ts`; `apps/api/src/modules/reports/notifications.service.ts`; `apps/api/src/modules/reports/reports.controller.ts`; `apps/api/src/modules/reports/reports.module.ts`; `apps/api/src/modules/reports/reports.service.spec.ts`; `apps/api/src/modules/reports/reports.service.ts`; `apps/web/src/app/college/[slug]/reports/page.tsx`; `apps/web/src/app/university/[slug]/reports/page.tsx`; `apps/web/src/components/reports-panel.tsx`; `apps/worker/package.json`; `apps/worker/src/main.ts`; `apps/worker/src/outbox-processor.integration.spec.ts`; `apps/worker/src/outbox-processor.ts`; `apps/worker/src/worker.spec.ts`; `apps/worker/src/worker.ts`; `database/prisma/migrations/20261215200000_phase_11_reports_notifications/migration.sql`; `database/prisma/schema.prisma`; `docs/phase-11-design-proposal.md`; `packages/validation/src/index.spec.ts`; `packages/validation/src/index.ts`; `pnpm-lock.yaml`; `PROJECT_STATUS.md`; `ROADMAP.md`; `CHANGELOG.md`.
- Commands and results: `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test` (**90 passed, 9 opt-in integration tests skipped**), `corepack pnpm build`, `corepack pnpm db:validate`, `corepack pnpm db:generate`, `corepack pnpm db:integration` (**3 suites / 9 tests passed**), and Prisma migrate status (**up to date**) passed.

### Phase 10 Progression and Documents
- Added append-only student lifecycle events, progression rule versions and progression decisions.
- Added transfer requests/decisions, grievance requests/events, document templates, issued documents and document events.
- Added mandatory-condition promotion protection and explicit degree-certificate workflow blocking.
- Added student progression/document/grievance UI with loading, denied, empty, error and success states.
- Added migration `20261215190000_phase_10_progression_documents` and applied it to disposable local `nclms_dev`; migration status is up to date.
- Verification: lint, typecheck, unit tests, 2 PostgreSQL/HTTP integration suites with 5 tests, production build, migration status and local route smoke passed.
- Official degree authority, PDF/object storage, live authentication and browser E2E remain external gates.

### Phase 9 Credit and Recognition Engine
- Added institution-scoped credit rule versions, append-only ledger entries, recognition requests/decisions, and programme credit applications.
- Added ledger posting/reversal, recognition approval, programme mapping, and separate student credit summaries.
- Added no-automatic-surplus behavior and explicit reason/audit handling for reversals and recognition decisions.
- Added student credit wallet UI and shared validation for rules, ledger, recognition, application and reversal inputs.
- Added migration `20261215180000_phase_9_credit_recognition` and applied it to disposable local `nclms_dev`; migration status is up to date.
- Verification: lint, typecheck, unit tests, 2 PostgreSQL/HTTP integration suites with 5 tests, production build, migration status and local route smoke passed.
- Official ABC confirmation and live provider/browser verification remain external gates.

### Phase 8 Assessment and Evidence
- Added institution/course-version assessment rubrics and rubric criteria with mark-total and pass-mark validation.
- Added learning journal records, evidence metadata submissions, evidence review events, assessment submissions, criterion scores, moderation events, and audit history.
- Added tenant-scoped student/evaluator assessment APIs and protected batch assignment checks.
- Added student journal/evidence and evaluator evidence/moderation UI with loading, denied, empty, error, and success states.
- Added Phase 8 validation and service unit coverage.
- Added migration `20261215170000_phase_8_assessment_evidence` and applied it to disposable local `nclms_dev`; migration status is up to date.
- Verification: lint, typecheck, unit tests, database integration suites, production build, migration status, and local API/web route smoke passed.
- Live object-storage provisioning, live Supabase authentication, signed download infrastructure, and browser E2E remain external gates.

### Phase 7 Completion
- Completed the remaining student, evaluator, and provider delivery journeys.
- Added student own-session, own-attendance, active Activity Bank catalogue, activity submission history, and report read models.
- Added evaluator pending-activity queue with batch/evaluator assignment filtering and review submission.
- Added assigned-staff enforcement for session scheduling, challenge issuance, attendance roster access, and activity review.
- Added functional student check-in/activity forms and evaluator/provider summaries with loading, empty, denied, error, and success states.
- Improved the login shell to preserve an access token and institution slug for local authenticated portal development.
- Verified `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test`, `corepack pnpm build`, `corepack pnpm db:integration`, and local API/web route smoke. Database integration: 2 suites / 5 tests passed.
- Live Supabase authentication and Playwright automation remain production gates, not missing Phase 7 server/UI implementation.

### Phase 7.0 Discovery and Design Proposal
- Inspected the current Prisma schema, existing course/enrolment/identity boundaries, authorization guards, shared validation patterns, and Phase 7 plan.
- Added `docs/phase-7-design-proposal.md` with proposed data relationships, authorization scopes, sub-phase delivery order, policy decisions, and verification gates.
- The reviewed 7.0 proposal is complete; later sub-phases remain separately scoped.

### Phase 7.1 Activity Bank and Learning-Outcome Mapping
- Added the institution-scoped `ActivityBankItem`, immutable `ActivityBankVersion` lifecycle, `ActivityOutcomeMapping` relation, and Prisma migrations `20261215120000_phase_7_1_activity_bank` and `20261215121500_phase_7_1_policy_reference`.
- Added authenticated API routes, `activity:read`, `activity:write`, and `activity:approve` permissions, shared Zod request validation, tenant checks, same-course-version outcome constraints, version row locking, one-active-version enforcement, and transactional audit records.
- Later academic-review eligibility defaults off and requires an institutional policy citation and explicit approval. NCLMS records the citation; it does not validate the underlying external policy or award credits.
- Added service, validation, PostgreSQL, and authenticated HTTP tests for lifecycle transitions, version immutability, tenant boundaries, outcome mapping, reasons, policy references, and audit behavior.
- Updated `PROJECT_STATUS.md`, `ROADMAP.md`, and the Phase 7 design record. No portal UI, browser E2E, session delivery, QR attendance, or student activity-log functionality was implemented in this sub-phase.
- Files changed: `apps/api/scripts/test-database-integration.mjs`; `apps/api/src/app.module.ts`; `apps/api/src/integration/authentication.integration.spec.ts`; `apps/api/src/integration/database.integration.spec.ts`; `apps/api/src/modules/activity/activity.controller.ts`; `apps/api/src/modules/activity/activity.module.ts`; `apps/api/src/modules/activity/activity.service.ts`; `apps/api/src/modules/activity/activity.service.spec.ts`; `database/prisma/schema.prisma`; `database/prisma/migrations/20261215120000_phase_7_1_activity_bank/migration.sql`; `database/prisma/migrations/20261215121500_phase_7_1_policy_reference/migration.sql`; `database/prisma/migrations/migration_lock.toml`; `packages/types/src/index.ts`; `packages/validation/src/index.ts`; `packages/validation/src/index.spec.ts`; `docs/phase-7-design-proposal.md`; `PROJECT_STATUS.md`; `ROADMAP.md`; `CHANGELOG.md`.
- Commands and results: `corepack pnpm lint` and `corepack pnpm typecheck` passed; `corepack pnpm test` — 55 passed, 3 opt-in integration tests skipped; `corepack pnpm build` passed; `corepack pnpm db:validate` and `corepack pnpm db:generate` passed; `corepack pnpm db:integration` — 2 suites / 3 tests passed against disposable `nclms_dev`. Prisma `migrate dev --create-only` generated each reviewed migration; `migrate deploy` applied them to loopback `nclms_dev`.

### Phase 7.2 Learning Session Scheduling (working tree; review pending)
- Added explicit `LearningSession` records linked to existing batches, with planned/open/completed/cancelled states, timestamp validation, optional active Activity Bank version, tenant-scoped API routes, and transactional audit events.
- Session overlap checks use explicit `startsAt`/`endsAt` values within the same batch. Cancelled sessions are retained and excluded from conflict checks. The batch row is locked before conflict checking to serialize concurrent writes; legacy `Batch.scheduleSlot` remains descriptive.
- Added unit, PostgreSQL service integration, and authenticated HTTP permission/tenant coverage. Migration `20261215041211_phase_7_2_learning_sessions` is present; prior recorded application to disposable loopback `nclms_dev` remains to be rechecked after fixes.
- Added Phase 7.3 attendance/activity foundation: QR challenge digests, attendance policies and immutable records/events, student activity logs, review events, student ownership checks, batch/evaluator assignment checks, and institution-scoped reports.
- Corrected `20261215160000_phase_7_3_attendance_and_activity/migration.sql` before deployment because `Student.userId` already existed in the initial migration. Applied all five migrations to loopback `nclms_dev`; Prisma reports no pending migrations.
- Fixed tenant guard handling so student-only self routes use a scoped institutional self-access exception while administrative `student:read` routes remain denied to student portal users.
- Added deterministic integration fixture permissions and identifier-based duplicate import coverage.
- Verification: `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test`, `corepack pnpm build`, `corepack pnpm db:validate`, and `corepack pnpm db:generate` pass. `corepack pnpm db:integration` — 2 suites / 5 tests pass against disposable loopback `nclms_dev`. Unit tests: 62 passed across workspaces; 5 opt-in API integration tests are skipped in the default unit run.

### Phase 6.5 Authentication and Integration Acceptance
- Made student identity merge transactional and append-audited: stable ordered `FOR UPDATE` row locks serialize concurrent attempts; existing identifier collisions return a conflict; all student identifiers and enrolments move to the surviving record; source ID, user mapping and merged relationship remain; audit and data changes commit/rollback together; same-target retries are idempotent.
- Added database integration coverage for bulk import success/duplicate/invalid rows; merge history preservation through enrolment/course records; identifier collision rejection; idempotent/concurrent retry; and rollback when the transactional audit write fails.
- Added authenticated Nest HTTP integration coverage using an in-memory controlled `AuthProvider` override only in the test module. The production provider binding remains `SupabaseAuthProvider`.
- Authentication API checks cover missing bearer token, invalid token, unknown database identity, university governance, college access, cross-college denial, provider own/cross-provider access, evaluator cross-tenant and role denial, student administrative-route denial, course permission denial, invalid/missing tenant path, URL scope manipulation, and HTTP liveness/readiness.
- Reviewed the Prisma graph: Student currently has direct relations only to identifiers and enrolments; course history is attached through preserved enrolment IDs. Attendance, assessment, activity, credit, and document relations do not exist in the current schema and therefore were not merge-tested.
- Reviewed worker scope: current worker validates a poll interval and starts/stops an empty timer. It does not consume PostgreSQL outbox rows, lease, dispatch, retry, or mark events complete. PostgreSQL transactional outbox remains the architecture; no Redis/BullMQ dependency was added.
- Acceptance limitation: no student self-service endpoint exists, and no evaluator/assessment endpoint enforces `Batch.evaluatorUserId`. Tests verify role and tenant denial on existing routes; these requested specialized access flows remain unimplemented. Supabase authentication and browser E2E remain unverified.
- `corepack pnpm db:integration`: 2 suites / 2 tests passed against disposable `nclms_dev`. `corepack pnpm lint`, `typecheck`, `test`, and `build` passed; default unit run: 47 passed, 2 opt-in integration tests skipped.

### Added
- Added an opt-in PostgreSQL service integration test at `apps/api/src/integration/database.integration.spec.ts` covering institution and membership relations, identity resolution, university governance, cross-college isolation, student registration/identifiers/verification, academic structure, course approval, basket eligibility, credit and timetable rejection, waitlisting, batch allocation, and database uniqueness.
- Added `corepack pnpm db:integration`, guarded to loopback `nclms_dev` only. Test records are synthetic and retained in the disposable database.
- Added `scripts/dev-api.mjs` so root `pnpm dev:api` loads local ignored `.env` without adding a dotenv dependency.

### Fixed
- Fixed `CourseService.createCourseOffering` to persist the validated `scheduleSlot` and `requiresApproval` values. PostgreSQL integration exposed that dropping the schedule slot prevented timetable conflict checks from detecting clashes.
- Replaced the example PostgreSQL password with an explicit local placeholder and documented optional Supabase auth variables in `.env.example`.

### Database and Runtime Verification
- Installed official EDB PostgreSQL 18.7 locally; `postgresql-x64-18` runs on `127.0.0.1:5432`. Created the disposable `nclms_dev` database and stored its generated local-only credential in ignored `.env`.
- Reviewed and applied `20261215000000_initial_schema` only to `nclms_dev`. `prisma migrate status` reports the database is up to date. The database contains synthetic integration fixtures only; no real student data was connected.
- `corepack pnpm db:integration` passed twice after the timetable field fix. A duplicate institution insert was rejected by PostgreSQL uniqueness; related institution, identity, student, academic, course, offering, enrolment and batch rows persisted successfully.
- With PostgreSQL available, `/api/v1/health/live` returned HTTP 200 and `/api/v1/health/ready` returned HTTP 200 with `database: up`. With a synthetic unreachable database URL, liveness returned HTTP 200 and readiness returned HTTP 503 with `database: down`.
- One agent-managed Nest watch rebuild during source edits received Windows `taskkill` access denied while replacing a child process. A fresh start and health check passed; recheck watch reload in a normal interactive shell if it recurs.
- `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test`, `corepack pnpm build`, `corepack pnpm db:validate`, and `corepack pnpm db:generate` passed. Default tests reported 47 passed and one opt-in database integration test skipped; the integration test was run separately and passed.
- Supabase is not provisioned or configured. Live provider-token verification, authenticated HTTP/browser E2E, bulk student import/merge DB flows, and outbox worker persistence remain unverified. Production readiness is not claimed; Phase 7 has not started.

### Foundation Stabilisation (commit `97fa72a`)
- Pinned `pnpm@10.34.10`; repaired ESLint 9 flat configuration and workspace lint/test commands; removed no-op lint placeholders.
- Added the NestJS `class-validator` and `class-transformer` runtime dependencies needed by the existing global `ValidationPipe`.
- Made Prisma connections lazy, readiness database-aware with correct HTTP status codes, and enabled Nest shutdown hooks.
- Resolved Prisma generation `EPERM`: stale Node PID 22360 held `query_engine-windows.dll.node` open. The DLL ACL permitted modification and it was not read-only; stopping the stale process resolved generation without deleting dependencies or generated files.
- Generated and statically reviewed the initial Prisma migration. The reviewed SQL contains 13 enums, 23 tables, 20 unique indexes, 25 indexes, and 30 foreign keys; it contains no `DROP`, `TRUNCATE`, or `DELETE` statements.
- Initial foundation validation passed lint, typecheck, 47 unit tests, Prisma validation/client generation, and workspace build. At that commit PostgreSQL was not yet installed and the migration was unapplied.

### Earlier Phase Implementation History
- **Phase 6:** Added `Batch` and `CourseEnrolment`; implemented Course Basket eligibility, credit caps, timetable checks, waitlisting, and batch allocation.
- **Phase 5:** Added academic years, programmes, curricula, categories, versioned courses, learning outcomes, offerings, and course approval flows.
- **Phase 4:** Added student identities, identifiers, enrolment, bulk import reporting, profile verification, and tenant-scoped identity merging.
- **Phase 3:** Added institution relationships, users, roles, memberships, support grants, audit, auth provider abstraction, guards, permissions, and tenant isolation tests.
- **Phase 2:** Added the shared UI design system and six portal shells plus login/error/not-found states.
- **Phase 0–1:** Approved architecture ADRs and initialized the pnpm monorepo, Prisma foundation schema, Nest health routes, Next.js entry page, and CI workflow.
