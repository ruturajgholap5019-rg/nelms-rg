# Phase 7.0 — Learning Delivery & Attendance Design Proposal

**Status:** Phase 7 implementation complete through the 7.6 delivery scope. Live Supabase and Playwright remain production verification gates.
**Scope:** Activity Bank, sessions, QR attendance, student activity, reviewer assignment, provider/student/evaluator delivery surfaces, and scoped reports.

## Phase 7.1 implementation record

- Implemented the versioned Activity Bank and mapping to the existing `LearningOutcome` model; no duplicate outcome model was added.
- Submitted and reviewed versions are immutable. Only one version per activity may be active; changes and outcome mapping operations are serialized with row locks and audited in their transactions.
- Course-linked activities require an approved course version available through a published offering at the active institution. Outcome mappings must target outcomes from that same course version.
- `eligibleForLaterAcademicReview` defaults to false. Setting it true requires a recorded institutional policy citation and an authorized reviewer approval. NCLMS stores the citation but does not verify an external policy source or award credits.
- PostgreSQL migrations were applied to the disposable loopback `nclms_dev` database only. Verification covered authenticated API permissions, cross-tenant denial, lifecycle/version rules, outcome mapping integrity, rejection/suspension/archive reasons, and audit writes. No browser E2E or portal UI was included in 7.1.

## Repository findings

- The current Prisma schema has `LearningOutcome`, `CourseOffering`, `Batch`, `CourseEnrolment`, institution memberships, role permissions, and append-only `AuditLog`.
- It has no Activity Bank, learning session, attendance, student activity log, or general approval models. Existing course-version approval is domain-specific; there is no reusable approval engine.
- `Batch` has optional trainer and evaluator user IDs, but existing guards resolve institution roles and permissions only. They do not prove assignment to a batch.
- The student portal shell exists, but there is no authenticated student self-service API. `StudentEnrolment` is the student-to-institution academic context; `CourseEnrolment` is the course/batch eligibility context.
- A student's merged identity retains the source `Student` and transfers its enrolments. New delivery records should reference the preserved enrolment/course-enrolment context so the existing merge model preserves history without moving attendance rows.
- The API is a NestJS modular monolith with Prisma; shared request schemas belong in `packages/validation`. No extra queue or cache service is required for the attendance core.

## Proposed data model

1. **Activity catalogue:** `ActivityBankItem` is the stable catalogue identity; `ActivityBankVersion` stores versioned descriptive, applicability, participation, configured hour-range and policy metadata plus lifecycle/approval fields. Activity-to-outcome mappings point to existing `LearningOutcome` records and are unique per activity version/outcome. Approval actors and authority are resolved from existing user membership permissions; this proposal does not define which institutional role receives those permissions.
2. **Learning delivery:** `LearningSession` references an approved course offering and a batch belonging to that offering; it may reference a specific approved activity version. It stores scheduled/actual instants in UTC, IANA time-zone identifier, delivery mode/location metadata, assigned staff/provider, state, and institution attendance-policy version/reference. State transitions are enforced by the API service.
3. **Attendance:** `AttendanceChallenge` stores only a token hash, session, issue/expiry/revocation times. Server-generated opaque tokens are high entropy, session-bound, short-lived, and never logged. A token is reusable by eligible students during its window. `AttendanceRecord` references the session and `CourseEnrolment`, has a unique `(sessionId, courseEnrolmentId)` constraint, capture source/status, and check-in/out events. Corrections are append-only `AttendanceCorrection` events and matching `AuditLog` rows in the same transaction.
4. **Student activity:** `StudentActivityLog` references `StudentEnrolment`, optional course enrolment and a versioned Activity Bank item. It stores claimed hours separately from verified hours, status, narrative/evidence metadata (no public file URL or file storage), and assigned reviewer. Append-only `ActivityReviewEvent` history records decisions and hours; audit entries are written transactionally.
5. **Merge compatibility:** New student activity and attendance rows are anchored to existing enrolment records, not raw student IDs. The Phase 6.5 merge preserves enrolment IDs and therefore these records. Before adding any direct student foreign key later, extend the merge impact map and test it in the same migration/change.

No formal credits are awarded, outcomes marked achieved, or academic rules invented in Phase 7.

## Proposed API and permission boundary

All endpoints use existing authentication and canonical institution resolution. Object-level checks additionally bind resources to the authorized offering, batch, enrolment, student owner, or explicit staff assignment.

| Capability | Proposed permission/scope | Required object check |
| --- | --- | --- |
| Activity catalogue read/manage | `activity:read`, `activity:write` | owning institution/provider and permitted offering scope |
| Activity approval | `activity:approve` | activity institution and configured approval authority |
| Session schedule/manage | `session:manage` | offering/batch institution; assigned delivery staff/provider |
| Attendance roster/report | `attendance:read` | offering/batch scope; student portal sees own rows only |
| Manual attendance correction | `attendance:correct` | authorized offering/batch; required reason; immutable event |
| Student check-in | authenticated student scope | canonical student identity, active institution membership, verified current enrolment, enrolled course/batch, open session, valid token |
| Own activity submission | authenticated student scope | owner derived from principal-to-Student mapping; current enrolment and eligible activity |
| Activity review | `activity:review` plus assignment | reviewer assigned to that entry's batch/course/activity; provider limited to assigned offerings |

Permission constants are proposed names, not a role hierarchy. Existing roles receive no new permission implicitly. Student ownership and reviewer assignment must be implemented and tested server-side; URL codes/IDs are hints only. This closes the Phase 6.5 gaps that matter to Phase 7 rather than claiming those gaps already pass.

## Initial implementation sequence

- **7.1:** versioned Activity Bank and existing-outcome mapping, using explicit permission checks and tenant tests. Add PostgreSQL tests for lifecycle, version immutability, duplicate/invalid outcome mapping, and cross-tenant access. No parallel workflow engine or academic credit behavior.
- **7.2:** session scheduling and lifecycle, including only schedule-conflict checks supported by the existing schedule representation. Do not infer timetable semantics from the current free-form `scheduleSlot` string; use timestamp overlap checks for actual scheduled sessions.
- **7.3:** rotating QR attendance, unique database constraint, transactionally safe check-in/correction, and assigned student self-service authorization. Test valid same-window token reuse across eligible students, wrong/expired/revoked token, non-enrolment, tenant mismatch, closed session, duplicate/concurrent scans, rollback and audit history.
- **7.4:** student activity submission/review with assigned reviewer checks and claimed/verified hours kept distinct.
- **7.5–7.6:** portal flows, scoped reports, authenticated HTTP journeys and regression acceptance. Live Supabase and browser E2E remain separately reported until actually configured/run.

## Policy/configuration decisions required before the relevant sub-phase

- Institution-selected attendance capture and duration-verification policy. Until specified, a scan records presence/check-in only and grants zero verified instructional minutes; no default attendance percentage or hour rounding is assumed.
- Institution-approved activity hour bounds and approval authority. Values must be stored/versioned as configured data; the implementation must not invent values or approval chains.
- Session time-zone source. The session stores an IANA zone and UTC instants; confirm whether institution configuration exists or must be added as a separate setting before scheduling is implemented.
- Rate limiting for token issuance/check-in. A single-instance development guard may use PostgreSQL-backed attempt records; multi-instance production limits need a hosting-layer/shared-store decision and are not claimed here.

## Acceptance and verification plan

- Unit/service tests: lifecycle transitions, authorization decisions, token window/session binding, attendance duplicate/status handling, and claimed-versus-verified hours.
- PostgreSQL integration tests: constraints, transactions/rollback, concurrent duplicate check-in, tenant isolation, activity/outcome version integrity, merge-preserved enrolment references, and audit history.
- Authenticated API tests: controlled test-only provider, with explicit build/runtime guard preventing its registration outside test configuration; verify student self-access, staff assignment, provider scope, manipulated path/body IDs, and safe error codes.
- Browser E2E: separately required for portal workflows and UX states; not represented by service or HTTP integration tests.
- Run `corepack pnpm lint`, `typecheck`, `test`, `build`, `db:validate`, `db:generate`, and `db:integration`. Apply a reviewed migration only after the disposable loopback `nclms_dev` target is re-confirmed.
- Production readiness is outside Phase 7 acceptance and will not be claimed.

## Current blockers carried forward

- Phase 6.5 student self-service and evaluator/batch assignment enforcement are absent. Implement them as a minimal prerequisite slice or explicitly include their scoped implementation in Phase 7.3/7.4 before those journeys are considered accepted.
- Supabase authentication is unconfigured; only a test-only controlled provider can support authenticated integration tests at present.
- The PostgreSQL outbox worker is still a polling stub. It does not block the core synchronous attendance path described here.
