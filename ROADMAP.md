# NCLMS — Development Roadmap

**Current focus:** Phase 12 — Hardening repository gates are implemented and locally verified. Phase 13 — Pilot is next and remains externally gated.

| Phase | Scope | Acceptance gate | Status |
|---|---|---|---|
| **0. Discovery & Architecture** | Requirement validation, stack evaluation, ADRs, execution plan. | Approved Phase 0 plan. | Done; ADRs present |
| **1. Repo & Engineering Foundation** | `pnpm` monorepo, shared configs, web/API/worker skeletons, Prisma, CI. | Lint, typecheck, unit tests, build and health checks. | Implemented; lint, typecheck, unit tests, builds, Prisma generation and API health checks pass |
| **2. Design System & Portal Shells** | Institutional tokens, shared UI, six portal shells and state patterns. | Portal routes/build and accessibility baseline verified. | Sidebar destinations now resolve without 404s; unfinished modules show explicit status screens. Full user journeys and accessibility audit remain pending |
| **3. Identity & Institution Tenancy** | Auth provider wrapper, RBAC/ABAC, memberships, tenant context, audit. | Authenticated HTTP tenant/role checks pass; live provider auth and student/evaluator specialized access are implemented and verified. | Implemented; service/database and controlled-provider HTTP tests pass for university, college, provider, invalid identity/context, permissions, URL scope manipulation and cross-tenant denials. Supabase, student self-service and evaluator assignment enforcement remain gaps |
| **4. Master Data & Student Registry** | Institutions, relationships, student IDs, imports, verification, merge. | Registration, import error/duplicate, verification and transactional merge scenarios verified. | Implemented; PostgreSQL tests cover bulk import and merge preservation, conflict rejection, idempotency/concurrency and rollback. No student self-service endpoint exists |
| **5. Academic Structure & Courses** | Academic years, programmes, curriculum, course versions, offerings and approvals. | Academic data, approval and offering scenarios verified against PostgreSQL. | Implemented; selected PostgreSQL service workflows verified |
| **6. Course Basket & Enrolment** | Eligibility, credit caps, timetable conflicts, waitlist, batch allocation. | Successful and rejected enrolment paths verified against PostgreSQL. | Implemented; basket, credit/timetable rejection, waitlist and batch workflows verified at service/database level |
| **7. Learning Delivery & Attendance** | Activity Bank, outcomes, sessions, rotating QR attendance, Activity Log. | QR replay/expiry and verified-hour tests pass. | Complete. Activity Bank, session scheduling, QR/check-in, student/evaluator/provider UI, assigned reviewer checks, and scoped reports pass unit, PostgreSQL, authenticated HTTP, build, and route smoke verification. Live Supabase and Playwright remain production gates. |
| **8. Assessment & Evidence** | Learning Journal, evidence metadata/private storage boundary, rubrics, grading, moderation. | Rubric validation, evidence lifecycle, score/moderation integrity, tenant assignment, and UI states pass. | Complete for repository implementation. Live object-storage provider, Supabase auth, and Playwright remain external gates. |
| **9. Credit & Recognition Engine** | Credit Ledger, Rules Engine, surplus/gap analysis, multi-college requests. | Ledger immutability and recognition E2E pass. | Complete for repository implementation. Credit posting, recognition decisions, programme application, reversal, tenant summaries and audit history pass unit, PostgreSQL, HTTP, build and route smoke gates. Official ABC confirmation remains external. |
| **10. Progression & Documents** | Backlogs, promotion, transfer, readmission, grievance, certificates. | Progression and document verification/revocation pass. | Complete for repository implementation. Lifecycle events, transfer/grievance workflows, document templates/issuance/revoke, UI and verification pass unit, PostgreSQL, HTTP, build and route smoke gates. Degree authority, PDF storage and browser E2E remain external. |
| **11. Reports & Notifications** | Tenant-scoped aggregate dashboards, asynchronous CSV exports, email outbox, ABC/APAAR local data-presence indicators. | Permission, tenant isolation, export ownership, worker retry/lease recovery, duplicate claim, explicit provider failure, and UI build pass. | Complete for repository implementation. Migration applied to disposable `nclms_dev`; official ABC/APAAR integration, production email provider, live auth, and browser E2E remain external gates. |
| **12. Hardening** | Production API configuration and headers, PostgreSQL CI integration, backup/restore runbook, bounded loopback health load smoke. | Production config tests, PostgreSQL migrations/integration, backup restore verification, and local smoke pass. | Repository implementation and local verification complete; remote Actions, production security review, and managed operations remain open |
| **13. Pilot** | Institution-approved pilot scope, users, data handling, support, and acceptance. | Institution/operator readiness sign-off and pilot acceptance. | Pending; no institution, live environment, or pilot acceptance is available |

## Current Verification Commands

- `corepack pnpm lint`
- `corepack pnpm typecheck`
- `corepack pnpm test`
- `corepack pnpm build`
- `corepack pnpm db:validate`
- `corepack pnpm db:generate`
- `corepack pnpm db:integration` — requires local `.env` targeting loopback `nclms_dev`; test rows are synthetic and retained.
- `corepack pnpm api:health-smoke` — bounded local health load only; defaults to loopback and does not define an SLA.

**Production readiness is not claimed.** Phase 12 repository hardening checks pass locally. Production security review, managed backup/restore operations, production email provider configuration, live Supabase auth, official ABC/APAAR integration, browser E2E, pilot acceptance, and Phase 7 specialized-access gaps remain open.
