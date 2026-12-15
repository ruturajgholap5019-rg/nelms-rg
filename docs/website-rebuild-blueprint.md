# NCLMS Full-System Rebuild Blueprint

**Status:** Initial repository-backed blueprint; implementation audit is in progress.  
**Branch:** `rebuild/system-audit-and-blueprint`  
**Scope:** Public website, authentication entry, platform administration, university, college, student, external-provider and evaluator workspaces, shared UI, API integration, security and operational acceptance.

This document is a working source of truth for the rebuild. It distinguishes verified repository facts from intended product behavior. It does not declare the product production-ready.

## 1. Rebuild decision

The existing frontend is not a suitable finished product foundation. Rebuild the experience as a coherent application rather than polishing isolated screens. Preserve backend domain services, database integrity, validation, audit history and tested workflows when they pass review. Replace frontend structure and interaction patterns where they are placeholder, duplicated, insecure, misleading or inconsistent.

Do not reset or discard the repository wholesale. Do not change academic policy, credit values, approval authority or certificate permissions by assumption. Policy must remain institution-owned, configurable and versioned.

## 2. Current repository facts

- Monorepo: pnpm workspaces and TypeScript.
- Web: Next.js App Router in `apps/web`.
- API: NestJS modular monolith in `apps/api`, REST under `/api/v1`.
- Worker: PostgreSQL outbox worker in `apps/worker`.
- Persistence: PostgreSQL and Prisma in `database/prisma`.
- Shared packages include UI, validation, contracts, types and configuration.
- Accepted ADRs require server-side authorization, canonical tenant membership checks, immutable credit ledger/audit records and no unapproved Redis/BullMQ/microservices.
- Existing documented local verification: lint, typecheck, unit tests, build and selected PostgreSQL integration tests. These are historical repository claims; they have not been rerun in this audit session.
- Production gates remain: managed/live authentication, production security review, production backup/restore operations, real email provider, official ABC/APAAR integration, browser E2E/accessibility and institution pilot acceptance.

## 3. Verified frontend audit findings

### 3.1 Public entry and sign-in

| Route | Current implementation | Finding | Required rebuild |
|---|---|---|---|
| `/` | Public marketing/portal directory page | Current visual and content structure is not approved as final product experience. Preview links must not be confused with production access. | Rebuild as a concise public product website with clear product purpose, role-specific entry, trust/security explanation and a real sign-in path. |
| `/login` | Client form asks for institution slug and development access token; writes both to localStorage; redirects to `/student/{slug}`. | This is a development shortcut, not real authentication or role resolution. It must not be used as a production login. | Implement managed identity-provider flow through the existing AuthProvider abstraction; resolve active membership, role and canonical scope server-side; support the approved login methods only. |

### 3.2 Portal routes and navigation

| Portal | Root route | Sidebar destinations currently declared | Current known state |
|---|---|---|---|
| Platform administration | `/platform` | institutions, relationships, users, audit, settings | Root is an empty-state shell. Catch-all destinations use generic not-connected screen unless a dedicated page exists. |
| University | `/university/{slug}` | colleges, programmes, policies, providers, course approvals, oversight, reports | Root is a placeholder dashboard. Reports have a dedicated panel/page. Most other destinations route through generic placeholder. |
| College | `/college/{slug}` | students, enrolment, courses, attendance, assessment, credits, recognition, progression, certificates, reports, settings | Root is a placeholder dashboard. Reports have a dedicated page. Other destinations route through generic placeholder unless a dedicated page exists. |
| Student | `/student/{collegeCode}` | basket, activities, attendance, credits, requests, certificates | Root renders learning delivery, assessment, credit and progression panels. Activities/attendance, assessment, credits, requests/certificates are mapped to existing panels. Basket and other routes may be placeholders. |
| External provider | `/provider/{slug}` | profile, courses, batches, attendance, assessment, recognition | Root renders provider delivery panel. Attendance route reuses this panel; other destinations are generic placeholders. |
| Evaluator | `/evaluator` | assigned batches, evidence, grading, history | Root renders delivery and assessment panels; evidence/grading reuse assessment panel. History remains a generic placeholder unless a dedicated implementation is found. |

The current catch-all route component explicitly renders “This workspace does not have a dedicated screen yet” for unconnected destinations. A successful HTTP response for these routes is not evidence that the workflow exists.

### 3.3 Existing working UI slices found

- Student delivery panel calls student-self profile, activity, activity catalogue, sessions and attendance endpoints; supports check-in and activity submission.
- Student assessment panel loads journal/evidence records and supports journal submission. The currently displayed evidence list does not provide a complete file upload/storage workflow.
- Student credit and progression panels exist and require separate endpoint/action audit.
- Provider delivery panel exists; exact supported actions and server-side scope require full audit.
- Evaluator delivery and assessment panels exist; exact assigned-batch enforcement and decision lifecycle require full API/service verification.
- College and university report pages exist; exact export and report permission behavior must be checked against API services.
- Shared UI components exist but the current design system and shell are not accepted as final design.

### 3.4 High-priority defects and risks

1. **Authentication shortcut:** localStorage token entry and client-side redirect are not production authentication.
2. **Hardcoded dashboard data:** student overview currently renders zero-valued credit figures rather than fetching the student's actual summary. This can mislead users.
3. **Generic route fallbacks:** sidebar destinations are not complete product pages merely because a catch-all route renders.
4. **Duplicated portal shells:** dashboard roots and catch-all pages independently assemble shell metadata, creating inconsistent behavior and repeated logic.
5. **Fake identity labels:** current shells use hardcoded names and roles such as “Academic Officer” and “College Coordinator”; these must come from authenticated server context.
6. **Manual identifier entry in workflows:** student journal currently asks for a course enrolment ID as free text. Replace with server-loaded eligible selections.
7. **Evidence storage gap:** evidence metadata is visible, but production object storage and secure upload/download are not provisioned.
8. **Token handling duplication:** several client panels read the access token directly from localStorage. Replace with a centralized, secure session/API client design consistent with the chosen auth provider.
9. **Inconsistent route activation:** navigation functions receive different active-path shapes across portals; normalize route matching.
10. **Status/documentation drift:** project status and historical changelog contain differing statements about evaluator assignment enforcement and student self-service. Reconcile claims against current source and tests before closing those gaps.

## 4. Target product structure

### 4.1 Public website

- Home: what NCLMS is, who it serves, and the academic lifecycle it supports.
- Platform: capabilities grouped by institutional responsibilities, not generic feature claims.
- How it works: learning opportunity → enrolment → delivery → evidence/assessment → institutional decision → credit ledger → progression/recognition.
- Governance and security: tenant isolation, institutional authority, auditability, versioned policy.
- Portals: explain each role without exposing preview routes as live access.
- Sign in: one real entry point that resolves the user's permitted workspace.
- Contact/help: operational support contact only when an approved destination is configured.

### 4.2 Shared authenticated application

Common capabilities:
- Authenticated identity and membership context.
- Role- and scope-aware navigation.
- Institution switcher only when the user has multiple permitted memberships.
- Consistent page header, breadcrumbs, filters, tables, forms, drawers and confirmation patterns.
- Global notifications only when connected to real notification data.
- Loading, empty, error, permission-denied, validation and success states on every data page.
- Responsive navigation and accessible keyboard/focus behavior.
- No decorative controls that look functional but do nothing.

### 4.3 Role workspaces and page inventory

The route list below is derived from current navigation configuration. The final page inventory must be reconciled against API capabilities, schema and institutional requirements before each route is implemented.

#### Platform administration
- Overview: tenant/platform health and onboarding summary.
- Institutions: create, review and manage institution records.
- Relationships: configure governed university/college/provider relationships.
- Users and roles: identity mapping, memberships, role assignment and access review.
- Audit review: searchable append-only audit history with permission controls.
- System settings: platform-level configuration, feature availability and operational settings.

#### University authority
- Overview: governed institution summary and pending decisions.
- Colleges: affiliated/autonomous college registry and relationship details.
- Programmes and curricula: programme/curriculum versions and effective periods.
- Credit policies: versioned policy references and institution-authorized rules.
- External providers: provider approval status and scope.
- Course approvals: submitted offerings and decision history.
- Recognition and transfers: authority-level oversight where policy grants authority.
- Reports and audit: institution-scoped reporting and audit visibility.

#### College administration
- Overview: academic operations, pending work and verified summaries.
- Student registry: search, register, import, verify, merge with audit and manage identifiers.
- Enrolment and basket: student academic enrolments, course selection, eligibility and waitlists.
- Courses and batches: course versions, offerings, approvals, batch allocation and schedules.
- Attendance and hours: sessions, attendance policy, QR check-in and exception review.
- Assessment: rubrics, evidence review, scoring, moderation and feedback.
- Credit ledger: append-only credit entries, reversals and programme application.
- Recognition requests: external learning recognition intake and decisions.
- Progression and transfers: backlog, year-down, promotion, readmission, transfer and grievances under configured policy.
- Certificates: approved templates, issuance, verification and revocation, only where authorized.
- Reports: tenant-scoped dashboards and exports.
- Settings: institution configuration and policy versions permitted to college roles.

#### Student
- Overview: actual student identity, current programme/enrolment, pending tasks and verified credit summary.
- Course basket: eligible courses, selection, timetable/credit checks, waitlist and enrolment status.
- Learning activities and journal: activity catalogue, journal, evidence and submission history.
- Attendance: planned sessions, check-in and verified attendance.
- Assessment: rubric outcomes, feedback, moderation and resubmission where policy permits.
- Credit wallet: proposed, eligible, recognized, applied and surplus balances sourced from the ledger.
- Requests: recognition, transfer, grievance and other permitted requests with status history.
- Certificates: issued documents and verification status.

#### Approved external provider
- Overview: approved scope, active offerings, batches and pending delivery.
- Profile and approval: provider profile, approval state and permitted institution relationships.
- Courses and offerings: submit/manage approved learning offerings within authorized scope.
- Batches and roster: assigned batches and permitted participant data.
- Attendance and delivery: sessions, attendance capture and delivery records.
- Evidence and assessment: submit delivery/evidence records and evaluator-facing outcomes only within granted scope.
- Recognition requests: submit evidence for home-institution review; provider must not award home-institution credits.

#### Evaluator
- Overview / assigned batches: only assigned evaluation work.
- Evidence queue: assigned submissions, evidence and learner context needed for review.
- Rubrics and grading: rubric-based assessment and feedback, with submission/locking rules.
- Decision history: evaluator's own authorized decision history and audit references.

## 5. Core end-to-end workflows

These are target workflow chains. Each step must be traced to an existing API route/service and tested; do not infer that the full chain currently works from the presence of individual modules.

1. **Identity and portal resolution:** identity provider authenticates → NCLMS resolves user → active memberships and role scopes are loaded → server chooses permitted workspace → every request rechecks authorization and tenant scope.
2. **Institution onboarding:** platform admin creates institution → governed relationships are configured → users/memberships are assigned → authorized university/college workspace becomes available.
3. **Student lifecycle:** college registers/imports student → identifiers and enrolment are validated → student identity is verified → student self-service is restricted to their own record.
4. **Course lifecycle:** authorized institution defines programme/curriculum/course version → offering is proposed and approved according to configured authority → batch is created → eligible student selects/enrols → allocation and timetable/credit constraints are enforced.
5. **Learning delivery:** provider/college creates batch sessions → authorized staff records attendance → student submits activity/journal/evidence → evaluator reviews only assigned work → decision and audit events are recorded.
6. **Credit lifecycle:** approved assessment/recognition decision → authorized credit posting → immutable ledger entry → programme requirement application → correction by reversal/superseding entry, never destructive overwrite.
7. **External recognition:** provider submits evidence → student's home institution validates → authorized institution decides recognition → ledger is updated only through approved decision.
8. **Progression and transfer:** lifecycle request → applicable versioned policy evaluation → authorized review/decision → history and audit preserved → student and receiving institution see only permitted data.
9. **Reporting:** API derives aggregates within the caller's scope → export ownership/tenant checks → asynchronous outbox processing → download and notification only for authorized requester.

## 6. Data and governance rules that must not be weakened

- University, college, provider, evaluator and student data scopes are distinct.
- URL slugs and client-provided institution IDs are not authorization.
- Affiliated and autonomous college governance may differ; do not collapse their authority models.
- Academic policy, credit limits, attendance requirements, progression rules and approval chains are configurable and versioned. Do not hardcode assumptions.
- Student identity must support institutional identifiers and lifecycle changes without losing history.
- CreditLedger and AuditLog remain append-only.
- External providers do not become owners of home-institution credit decisions.
- ABC/APAAR/NAD claims must distinguish locally stored identifiers from verified official integration.
- Degree/certificate issuance is controlled by actual institutional authority and provisioned document infrastructure.

## 7. Design direction

- Calm, premium academic enterprise interface; clear hierarchy and restrained palette.
- Strong typography, readable density and consistent spacing.
- Functional tables and filters for operational work; forms optimized for accurate data entry.
- Avoid giant empty hero areas, excessive cards, decorative gradients, stock/AI imagery and unnecessary animation.
- Use charts only when real data and a clear decision purpose exist.
- Distinguish primary actions, secondary actions and destructive/irreversible actions.
- Confirm consequential actions and show the resulting audit/status state.
- Mobile support is required for student/provider use; dense administrative tasks must remain usable on desktop.
- Accessibility: keyboard navigation, visible focus, semantic labels, contrast, reduced-motion support and screen-reader states.

## 8. Technical rebuild sequence

1. **Complete source audit:** inspect every route, panel, API controller/service, validation schema, Prisma model, auth guard and test. Produce a route-to-API-to-permission matrix.
2. **Reconcile requirements:** align existing business logic document, ADRs, schema, roadmap and actual code; record unknown institutional rules instead of guessing.
3. **Security foundation:** implement/verify real identity-provider flow, server session/token handling, membership resolution and role/scope-aware route protection. Remove the localStorage development login from production path.
4. **Design system:** define tokens, app shell, navigation, tables, forms, filters, drawers, alerts, confirmation dialogs and reusable state patterns.
5. **Public site and sign-in:** rebuild the public information architecture and real login entry.
6. **Platform and university:** implement tenant governance and institution-wide oversight.
7. **College workflows:** student registry, academic structure, enrolment, delivery, assessment, credits, recognition, progression, documents and reports.
8. **Student workflows:** self-profile, basket, learning, attendance, assessment, credits, requests and documents.
9. **Provider and evaluator workflows:** enforce provider scope and evaluator assignment at the API and UI layers.
10. **Integration and acceptance:** connect all screens to real API data; no hardcoded identity or business metrics.
11. **Verification:** unit, API integration, multi-tenant negative tests, Playwright end-to-end, accessibility, responsive, build and deployment checks.
12. **Pilot readiness:** managed auth, storage, email, backup/restore, security review, operational monitoring, institution sign-off and controlled pilot.

## 9. Definition of done for every page

A page is not complete until:
- Its route is defined and reachable only by permitted roles/scopes.
- Its purpose, data source and actions are documented.
- Every visible control has a real action or is clearly non-interactive.
- API validates input and enforces identity, role and canonical tenant scope server-side.
- Loading, empty, validation, error, denied and success states are present.
- Forms use server-loaded options instead of requiring users to type opaque internal IDs.
- Mutations have appropriate audit/history and confirmation behavior.
- Unit and integration tests cover success, failure and cross-tenant denial.
- Browser E2E covers the real user journey.
- Responsive and accessibility checks pass.
- Project status/changelog accurately records changed files and commands actually run.

## 10. Open verification items

- Complete route inventory including nested dedicated pages not listed in the navigation file.
- Full API controller/service inventory and endpoint-to-page mapping.
- Confirm all current evaluator assignment checks and student self-ownership checks in source/tests; repository documents are not fully consistent.
- Confirm provider actions and cross-institution provider relationship checks.
- Audit course basket, credit, recognition, transfer, progression, grievance and document screens individually.
- Confirm object-storage adapter and secure evidence upload/download implementation.
- Confirm current API client/auth provider implementation and whether a server-side session bridge already exists.
- Review latest shared UI commits before deciding which components to retain or replace.
- Run the required pnpm validation suite in an environment with repository checkout and dependencies; this audit session has not run builds or tests.

## 11. Release gates

NCLMS must not be labelled production-ready until live authentication, production database and backup strategy, object storage, email delivery, official integration requirements, security review, full browser journeys, accessibility, monitoring and pilot acceptance are verified. A local build or HTTP 200 route smoke test is insufficient.
