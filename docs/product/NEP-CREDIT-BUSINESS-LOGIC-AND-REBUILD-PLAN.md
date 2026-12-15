# NCLMS — NEP Credit Business Logic, Product Audit and Rebuild Plan

**Status:** Product requirements and implementation plan — proposed, based on repository inspection and the supplied NCLMS blueprint.  
**Repository:** `ruturajgholap5019-rg/nelms-rg`  
**Baseline branch:** `main`  
**Purpose:** Establish the academic rules, institution governance model, end-to-end workflows, portal responsibilities, UI rebuild sequence and acceptance criteria before further feature implementation.

---

## 1. Product definition

NCLMS is a centralized, multi-institution academic credit and learning management platform. It connects universities, autonomous and affiliated colleges, students, approved external learning providers, faculty/trainers and evaluators.

It manages the institutional process and evidence around academic learning. It is not the official ABC repository, APAAR authority, university examination system or degree-awarding authority. A local NCLMS record must never be labelled as an official ABC deposit unless an authorised integration confirms that status.

The platform is centralized at the application and data-governance level, but academic authority, rules, operations and data visibility vary by institution and relationship.

### Product outcomes

1. Correctly represent university, autonomous-college and affiliated-college governance.
2. Allow different colleges, programmes, curriculum versions and courses to coexist.
3. Configure attendance, assessment, evidence and credit requirements per approved course/activity version.
4. Maintain a student's continuous identity and complete academic history across admissions, programme changes, transfers, breaks and readmission.
5. Track proposed, verified, awarded, recognised and programme-applied credits separately.
6. Support auditable workflows between a learning provider, a student's home college and the governing university where applicable.
7. Give each role a premium, clear and genuinely functional workspace.

## 2. Non-negotiable domain principles

- One platform and central PostgreSQL source of truth; institution-scoped access at every server/API/data boundary.
- One permanent NCLMS student identity; institution admissions/enrolments are time-bounded records, not new student identities.
- Course master, course version, course offering, batch and student course enrolment are distinct records.
- Course completion, evidence verification, assessment pass, credit award, credit recognition and credit application are distinct lifecycle events.
- Approved academic records and credit ledger entries are append-only. Corrections use reversal/superseding events with actor, reason and audit trail.
- Academic rules are data-driven, versioned, effective-dated and attached to the authority that owns them.
- Attendance is not globally mandatory. It is a configurable requirement of a specific approved course/activity version.
- Assessment is not globally mandatory. Its type, threshold and evidence requirements are configured per approved course/activity version.
- A provider's completion record cannot directly alter a home college's official academic ledger.
- Never infer an academic rule from a generic NEP statement. A rule must be mapped to the applicable official regulation, university ordinance, approved curriculum or authorised institutional policy.

## 3. Institutional governance model

The current schema already distinguishes `UNIVERSITY`, `AUTONOMOUS_COLLEGE`, `AFFILIATED_COLLEGE`, `RECOGNISED_INSTITUTION` and `EXTERNAL_PROVIDER`, and records institution relationships. That is a useful foundation, but institution type alone is not enough to decide every permission. Governance must be explicit, versioned and scoped to an academic domain.

### 3.1 Affiliated / non-autonomous college

- The affiliated university is the authority for the curriculum, syllabus, credit framework and academic progression rules that it owns.
- The college operates student registry, admissions/enrolment records, local course delivery, attendance where required, assessment administration, evidence collection and permitted academic decisions.
- The college can configure local operational settings only where the university policy delegates that authority.
- The college cannot edit university-owned syllabus, credit values or programme requirements outside a documented delegation.
- University oversight and approval steps apply only where the applicable rule says they apply; do not invent a second approval stage for every action.

### 3.2 Autonomous college

- The autonomous college owns and maintains its approved curriculum, syllabus, course structure and relevant academic rules within its recognised authority and effective period.
- The parent/affiliating university relationship remains recorded for the oversight, reporting, affiliation or other obligations that actually apply.
- University users do not automatically become editors of autonomous-college curriculum. Their access is defined by the relationship, law/policy and assigned permissions.
- Autonomous-college academic authority can configure course categories, curriculum versions, credit requirements, evaluation and progression policies within its authorised scope.
- Any required university reporting, review or approval is a separate configurable workflow, not an assumption embedded in every screen.

### 3.3 Authority ownership matrix

Every policy/configuration record must carry at least: owner institution, policy domain, version, effective-from/to, status, reference/source, approval actor and audit record.

| Domain | Affiliated college | Autonomous college | University |
|---|---|---|---|
| Syllabus/curriculum | Read/operate university-approved version; propose changes if permitted | Own approved version | Owns rules for affiliated colleges; oversight only as applicable for autonomous colleges |
| Course catalogue | Use university catalogue; local offerings as permitted | Own/approve local catalogue | Own/approve university catalogue and delegated catalogues |
| Credit framework | Apply governing university version | Own authorised version | Own university framework |
| Local course delivery | Manage | Manage | Oversight/reporting where authorised |
| Attendance requirement | Inherit approved course policy; operationally record it | Configure per approved course policy | Set only where university owns that policy |
| Assessment | Apply approved course assessment policy | Configure per approved course policy | Govern where authority owns the course/policy |
| Credit award | Only authorised roles under applicable rules | Authorised autonomous-college authority | University authority for its own academic framework |
| External credit recognition | Home-college review plus any required university step | Home autonomous college review | Only where policy requires university decision |
| Student record | Own current/historical college enrolment data | Own current/historical college enrolment data | Scoped oversight, not unrestricted editing |

This matrix is a product model, not a claim about every Indian university's legal powers. Final authority mappings must be confirmed for each pilot institution.

### 3.4 Governance configuration required

Implement a governance profile per institution relationship and academic policy domain. It must answer:
- Who owns the curriculum?
- Who can create, propose, approve and publish course versions?
- Who owns semester and programme credit requirements?
- Who configures attendance and assessment policy?
- Who can award credits?
- Who recognises external credits?
- Which decisions require university review?
- Who can view institution-level reports?
- What is the effective date and source of each delegation?

Do not encode these decisions as hard-coded checks against an institution name or a single autonomous boolean.

## 4. Academic structure and course model

### 4.1 Academic hierarchy

`Institution → Academic Year → Programme → Curriculum Version → Semester/Term → Course Requirement → Course Version → Course Offering → Batch → Session → Student Course Enrolment`

The precise hierarchy may support programme structures that differ by institution. Course requirements must be linked to a curriculum version and semester/term, not inferred from a course title.

### 4.2 Separate domain concepts

- **Course Master:** Stable identity/code/title of a course.
- **Course Version:** Immutable approved definition for a period: syllabus, learning outcomes, category, credits, learning hours, assessment policy, attendance policy, evidence requirements, prerequisites and authority approval.
- **Course Offering:** A specific institution's delivery of a course version for an academic year/semester.
- **Batch:** A group of enrolled students with trainer/evaluator and schedule context.
- **Learning Session:** A scheduled delivery event; attendance policy determines whether attendance is captured and how it is counted.
- **Activity Bank Item/Version:** Institution-owned activity template/version, potentially credit-bearing or participation-only.
- **Student Course Enrolment:** A student's registration in one offering/batch, with lifecycle status.

One course master can have multiple versions and offerings at different colleges. A college may also have unique courses that do not exist in another college.

### 4.3 Course requirement profile

Each approved course/activity version must explicitly configure:

- Credit-bearing: yes/no.
- Credit value: proposed and approved values kept distinct.
- Category and programme mapping.
- Learning hours by type where relevant (theory, practical, experiential, internship, etc.).
- Attendance mode: not tracked / optional / required / threshold-based / hours-based.
- Attendance threshold and calculation method, if applicable.
- Assessment mode: none / exam / practical / project / rubric / viva / supervisor review / combination.
- Assessment pass criteria and moderation requirement, if applicable.
- Evidence: none / optional / mandatory, accepted file/evidence types and verification roles.
- Completion conditions and authorised completion sign-off.
- Credit eligibility conditions and authorised credit-awarding authority.
- Effective dates, policy reference and approval status.

A non-credit activity can still require registration, attendance, evidence and evaluation for participation verification. A credit-bearing course can have a different requirement profile. Do not infer that attendance is required just because a session exists.

### 4.4 Course delivery policy examples

| Example | Attendance | Assessment/evidence | Credit behaviour |
|---|---|---|---|
| Regular theory course where NCLMS is not the attendance system | Not tracked in NCLMS | University/college exam result imported or recorded by authorised staff | Apply approved curriculum/assessment rules |
| Co-curricular workshop | Required if approved activity policy says so | Participation evidence or practical assessment | No credit unless approved as credit-bearing |
| Internship | Hours/supervisor verification may be required | Logbook, employer feedback, project and rubric as configured | Credit only after authorised verification/approval |
| Sports participation | May require event/session attendance | Result/participation proof as configured | Category cap and credit eligibility rules apply |
| Community engagement | Hours/attendance and evidence may be required | Supervisor verification and reflection/report | Credit only under applicable approved framework |
| Online self-paced course | Session attendance may not apply | Completion evidence and assessment result | Recognition follows source/home-institution policy |

## 5. Student identity and lifecycle

### 5.1 Identity and admission

Use one permanent internal student ID. Store PRN, college ID, roll number, exam seat number, APAAR ID, ABC account reference and prior-institution identifiers as typed identifiers with issuer, validity and verification state.

An admission is a separate time-bounded `StudentEnrolment` linking the student to an institution, programme, curriculum version, academic year, admission type and status.

### 5.2 Admission and lifecycle scenarios to support

1. Fresh admission.
2. Multiple admission applications and duplicate detection.
3. Admission confirmed / cancelled / withdrawn.
4. Mid-year or lateral entry with verified prior academic history.
5. Change of programme/major within the same college.
6. Change of course basket/electives within permitted dates.
7. Change of college within same university.
8. Transfer across universities.
9. Autonomous to affiliated or affiliated to autonomous transfer.
10. Temporary break / leave of absence.
11. Discontinuation / dropout.
12. Readmission after a break.
13. Year-down and backlog progression.
14. Programme completion and alumni status.
15. Student record merge when duplicates are confirmed.
16. Admission correction after verification.
17. Change of institution identity/code or merger/closure of a college.

Every transition must be a request/decision workflow where approval is required. Preserve the old enrolment, curriculum version, marks, attendance, evidence, credit ledger and decision history. Never rewrite history to make the student appear as if they always belonged to the new college.

### 5.3 Transfer and change-of-admission workflow

- Student or authorised staff raises a request with reason and supporting documents.
- Sending institution verifies identity, current status, dues/clearance only if this product is authorised to track them, transcript and academic history.
- Receiving institution reviews programme availability, entry eligibility, course equivalence, accepted credits, missing requirements and bridge courses.
- University review is included only if required by the relevant policy.
- Decision is approved/returned/rejected with reasons and effective date.
- A new enrolment is created; the previous enrolment is closed with the correct lifecycle state.
- Credit mapping is recorded separately from the transfer decision.
- The student's permanent identity and prior history remain unchanged.
- Student sees the status and a clear explanation of accepted/rejected/mapped records.

## 6. Credit model and rules engine

### 6.1 Credit lifecycle states

Do not present one total as if every stage were interchangeable. Track at least:
1. Learning activity/course registered.
2. Delivery completed.
3. Attendance/hours verified, if required.
4. Evidence verified, if required.
5. Assessment passed, if required.
6. Credit eligible/proposed.
7. Credit awarded by an authorised awarding institution, where applicable.
8. Credit recognised by the student's home institution.
9. Credit applied to a particular programme requirement.
10. Unallocated/surplus recognised credit.
11. Rejected/reversed/expired/superseded.

ABC-confirmed status is separate and only set from verified official exchange/confirmation.

### 6.2 Rules engine dimensions

Rules are scoped by authority, institution, programme, curriculum version, academic year, semester, course category and effective period. Support:
- Semester/year/programme minimum and maximum credit loads.
- Category minimums and maximums.
- Major/core discipline requirements.
- External learning/recognition caps.
- Course prerequisites and exclusions.
- Learning-hour conversion only where the governing policy defines it.
- Assessment bands and pass thresholds.
- Attendance thresholds only where required.
- Validity/expiry rules.
- Credit equivalence and mapping.
- Multiple-entry/exit eligibility.
- Backlog, promotion and year-down rules.
- Maximum repeat attempts if policy defines them.
- Credit application, allocation and surplus rules.
- Double-counting prevention.
- Curriculum transition/bridge-course rules.

Each decision must store the exact rule version and return explainable reasons. A total credit count cannot override a missing core subject, backlog or category requirement unless the applicable rule explicitly permits it.

### 6.3 Ledger integrity

The ledger is append-only. Each entry records student, source course/activity/version, source institution, awarding authority, home institution, category, value, status, programme mapping, rule version, approval reference, effective date, actor and audit reason. Reversals create linked compensating entries. Unique constraints/idempotency prevent duplicate awards and duplicate application of the same source credit.

## 7. Cross-institution external learning workflow

1. Provider is registered and verified.
2. Provider approval and permitted scope are recorded with effective dates.
3. Provider proposes a course/activity version, outcomes, hours, assessment and evidence policy.
4. Correct academic authority reviews it (university or autonomous college, depending on the relationship and course).
5. Approved offering is published to eligible students/colleges.
6. Student applies or college nominates; home-college enrolment is verified.
7. Provider delivers batches/sessions and records attendance only when required.
8. Student submits evidence; trainer/evaluator verifies against the approved rubric.
9. Provider submits completion results and recognition package.
10. Home college reviews equivalence, eligibility, category cap, curriculum version and evidence.
11. University review is added only if policy requires it.
12. Approved credit is recognised and applied/unallocated according to the home institution's rules.
13. Official ABC process is separately initiated/confirmed where authorised.
14. Student, home college and provider see only the appropriate status and data.

Provider users can manage their own approved offerings and delivery records. They cannot change a home college's programme rules, admission status or credit ledger.

## 8. Portals and information architecture

### Public website (before login)
- Home: product purpose, who it serves, key workflows, trust/security.
- How it works: institution governance and credit lifecycle.
- For Universities.
- For Colleges (autonomous and affiliated paths explained accurately).
- For Learning Providers.
- Student experience.
- About / contact / support.
- Sign in.

Avoid fake testimonials, invented partner logos, fabricated statistics or decorative feature claims.

### Platform administration
- Overview and system health.
- University/institution registry.
- Institution relationships and governance profiles.
- Memberships, roles and permission templates.
- Support access grants and audit.
- Global configuration and integration status.

### University workspace
- Overview and governed colleges.
- Institution relationships and autonomous/affiliated profiles.
- Academic policies and policy versions.
- Programmes/curricula for university-governed institutions.
- Course catalogue and course approvals.
- Provider registry and approvals.
- Credit recognition/transfer oversight where authority applies.
- University reports, audit and settings.

### College workspace
- Overview.
- Students/admissions/identifiers/imports.
- Programmes, curriculum and semester (editable only if college owns the policy).
- Courses, course versions, offerings and batches.
- Course basket/enrolment.
- Activities and learning evidence.
- Attendance (only for applicable offerings).
- Assessment/results.
- Credit ledger and recognition decisions.
- Progression/backlogs/year-down.
- Transfer/change admission/readmission.
- Certificates/documents.
- Reports, staff, roles and settings.

The College workspace must adapt to governance mode. Affiliated colleges see university-owned syllabus/credit rules as read-only, with delegated local operations. Autonomous colleges see authorised curriculum/policy management. Never display a control that the user cannot legitimately operate.

### Student workspace
- Academic overview.
- Profile and verified identifiers.
- Current and previous admissions.
- Programme/curriculum/semester.
- Course basket and enrolment.
- Activity opportunities and journal.
- Attendance only where tracked/required.
- Assessment/results.
- Credit lifecycle: earned/recognised/applied/surplus.
- Credit gap and backlog.
- Transfer/change programme/readmission requests.
- Documents and notifications.

### Provider workspace
- Provider profile/approval and validity.
- Approved course catalogue and versions.
- Offerings, batches and rosters.
- Trainers/evaluators.
- Sessions/attendance where required.
- Evidence and assessment.
- Completion submission and recognition requests.
- Provider reports.

### Evaluator workspace
- Assigned courses/batches only.
- Roster and eligibility context.
- Evidence queue.
- Rubrics and grading.
- Attendance/hour verification only if assigned and required.
- Moderation and decision history.

## 9. Login, membership and navigation

- One authentication gateway backed by the configured auth provider.
- After authentication, resolve active NCLMS memberships server-side.
- If one authorised workspace exists, route to it; if multiple exist, present an authorised workspace selector.
- Student college short code is a routing hint, never proof of membership.
- Validate every route and API operation against current membership, institution relationship, role, permission and resource assignment.
- No client-supplied institution ID or URL slug is trusted as an access grant.
- Replace the current development-only login form before production; do not store bearer tokens in localStorage.
- Add recovery, verification, MFA and session-expiry flows according to the selected auth provider.

## 10. Current repository audit — verified observations

The current repository has a useful modular foundation: Next.js App Router, NestJS modular monolith, Prisma/PostgreSQL, shared packages and a PostgreSQL outbox worker. Existing domain modules cover identity, institutions, students, academic structure, courses, enrolment, activities, sessions, assessment, credit, progression, reports and audit.

The schema already contains institution types for autonomous and affiliated colleges, institution relationships, student lifecycle states, course categories, course versions, attendance, assessment, credit ledger, recognition, transfers, progression and documents.

Important implementation gaps/risks observed during inspection:
- The university and college home routes still render Phase 2 empty-state shells, not operational dashboards.
- Many catch-all portal routes render a generic “screen not connected” placeholder.
- The student home currently renders hard-coded zero summary values alongside a subset of delivery/assessment/credit/progression panels.
- The login page is a development placeholder: it accepts an institution slug and development access token, writes values to browser localStorage and redirects to the student path. It is not production authentication and must not be treated as secure login.
- Project status explicitly records that student self-service profile endpoint is missing.
- Project status explicitly records evaluator assignment enforcement gap in assessment APIs (session delivery has assignment checks, but that does not close all assessment access paths).
- Live Supabase auth, production object storage, production email, official ABC/APAAR confirmation and full browser E2E/accessibility checks remain external gates.
- Existing repository test/build claims in PROJECT_STATUS.md describe the earlier checked baseline; they do not prove that every later UI commit or the current main branch has been revalidated in this task.
- Shared UI shell/components were changed in prior commits without a full product audit. Review them against this plan; replace or revert only after checking imports, consumers and visual impact.

Do not claim production readiness or complete workflows from route HTTP 200 responses or a successful static build.

## 11. Design direction — premium academic enterprise

The UI must be bespoke, visually rich and professional without becoming cluttered or looking like a generic admin template.

### Visual language
- Deep ink/navy for institutional navigation and authority.
- Warm neutral/soft stone canvas for reading comfort.
- Teal as the primary action/accent, used sparingly.
- Restrained blue for navigation/links and amber only for meaningful attention states.
- Clear type scale with IBM Plex Sans or another tested accessible family; monospaced/tabular numerals for identifiers and credit values.
- Strong page composition, purposeful section hierarchy, well-designed data tables, informative charts, clear workflow timelines and contextual side panels.
- Avoid random gradients, excessive cards, huge empty whitespace, giant headings, emoji, decorative fake controls and meaningless dashboard metrics.

### Interaction quality
- Real global search only when connected to a search endpoint.
- Notifications only when backed by actual notification data.
- Workspace switcher based on authorised memberships.
- Functional filters, sorting, pagination, saved views only when implemented.
- Drawers for quick inspection; full pages for complex multi-step decisions.
- Forms with validation, unsaved-change warnings and clear review/confirm stages.
- Approval timelines with actor, date, decision and reason.
- Credit visualisations distinguish eligible, awarded, recognised, applied and surplus.
- Course requirement builder exposes attendance/assessment/evidence/credit settings as a coherent policy profile.
- Responsive desktop-first admin experience and simplified mobile student experience.
- Every screen includes loading, empty, error, permission-denied, success and partial-data states.
- Keyboard access, semantic labels, focus states and accessible contrast.

### Page design quality gate
Each page must be designed around its actual job and data, not generated from a generic template. Before implementation, record: persona, goal, source data, actions, permissions, outgoing routes, business rules, failure states and mobile behaviour.

## 12. Build sequence

### Stage 0 — Requirements and repository audit (current)
- Map every route, page component, navigation item, API endpoint, domain service and database entity.
- Map all critical workflows and authority ownership.
- Identify placeholder screens, decorative controls and missing API connections.
- Produce a route/workflow/permission matrix.
- Review prior shared UI commits for regressions.

**Gate:** product owner accepts the business logic, authority matrix and workflow map. Institution-specific rules remain configurable until confirmed.

### Stage 1 — Domain model and governance foundations
- Add/confirm governance profile and policy ownership model.
- Add policy version/effective-date/source/approval metadata where absent.
- Model attendance/assessment/evidence requirements per course/activity version.
- Model student admissions and transfers without losing persistent identity/history.
- Review credit lifecycle and programme application constraints.
- Add migration and unit/integration/tenant tests.

**Gate:** autonomous vs affiliated test fixtures prove different curriculum/credit permissions; course policy tests prove attendance and assessment can be independently required, optional or not tracked.

### Stage 2 — Authentication, membership and navigation
- Replace development login.
- Resolve active memberships and multi-workspace selection.
- Implement server-side route/API protection and resource-level assignments.
- Enforce evaluator assignment for all assessment operations.
- Implement student self-service profile/read access and safe profile updates.
- Add tenant-isolation tests.

**Gate:** student, faculty, evaluator, college and university cannot access unauthorised records by changing URLs/IDs.

### Stage 3 — Design system and public website
- Audit existing shared components and current commits.
- Establish premium design tokens, typography, responsive layout, interaction primitives.
- Rebuild public site with truthful product narrative and clear entry points.
- Implement shared authenticated shell and role-specific shells; remove decorative controls.

**Gate:** visual review at desktop/tablet/mobile and accessibility baseline; every visible control works.

### Stage 4 — University workspace
- Institution/college relationship management.
- Governance profiles and authority ownership.
- University-owned curriculum/policy configuration.
- Course/provider approvals and oversight workflows.
- Reports and audit.

**Gate:** university authority boundaries are tested for affiliated and autonomous colleges.

### Stage 5 — College workspace
- College dashboard.
- Student registry/admissions/imports.
- Governance-aware academic structure and course management.
- Course offerings, basket and enrolment.
- Configurable delivery, attendance, assessment and evidence.
- Credits, recognition, progression and lifecycle scenarios.
- Reports, documents and settings.

**Gate:** both autonomous and affiliated college journeys pass, including read-only inherited rules and delegated local settings.

### Stage 6 — Student, provider and evaluator workspaces
- Student academic journey, self-service, course basket, journal, credit and lifecycle requests.
- Provider approved delivery and recognition submission.
- Evaluator assigned evidence and grading.
- End-to-end data flow between these roles and the home college.

**Gate:** cross-institution provider journey and student-facing status/history are browser-tested.

### Stage 7 — Full scenario verification
Test at minimum:
- Fresh admission, duplicate student, admission correction and cancellation.
- Autonomous college creates/versions its curriculum and course.
- Affiliated college consumes university-owned curriculum and cannot alter it.
- Courses with no attendance, optional attendance and mandatory attendance.
- Courses with no assessment, exam, rubric/project and supervisor assessment.
- Non-credit activity with attendance/evidence but no credit.
- Credit-bearing activity with all configured checks.
- External provider course across multiple home colleges.
- Recognition approve/reject/return/reversal.
- Credit surplus, category caps, double-counting and backlog.
- Programme/major change, college transfer, inter-university transfer, readmission, dropout, year-down and lateral entry.
- Expired provider approval and curriculum version transition.
- Evaluator assignment, reassignment and revoked access.
- Tenant isolation for pages, API, exports, documents and background jobs.

### Stage 8 — Production hardening and pilot
- Live auth and private object storage.
- Transactional email and notification delivery.
- Official integration only with documented credentials/approval.
- Playwright E2E, accessibility, security and load tests.
- Backup/restore, monitoring, incident/rollback runbooks.
- Pilot with institution-approved policy fixtures and acceptance sign-off.

## 13. Definition of done

A screen is not complete because it renders. A workflow is not complete because the API returns 200. Every feature must have:
- documented requirements and authority owner;
- versioned policy where academic rules are involved;
- server-side validation, authorization and tenant scoping;
- complete loading/empty/error/success/denied states;
- audit trail for academic/administrative decisions;
- unit, service, database integration and tenant-isolation tests;
- Playwright coverage for critical user journeys;
- responsive and accessibility review;
- updated project status and changelog with exact commands/results.

## 14. Immediate next engineering tasks

1. Finish route and API inventory; inspect all route pages and every relevant controller/service.
2. Inspect complete Prisma models and validation schemas for institution governance, curriculum, course policy, admissions, transfer and credit.
3. Compare the current data model to Sections 3–7 and produce a gap list before schema changes.
4. Add governance and course-requirement acceptance tests first; do not invent sample legal credit values.
5. Replace placeholder College and University dashboards only after their API contracts and governance-aware actions are mapped.
6. Replace the development login only when the configured auth provider and environment requirements are available; keep local development auth clearly isolated.
7. Revalidate shared UI changes with lint, typecheck, tests and build before relying on them.

## 15. Explicit unresolved decisions

These require institution/product-owner evidence, not developer guesses:
- Exact autonomous-college oversight/approval obligations for each pilot university.
- Which credit framework/regulation and university ordinances apply to each programme and academic year.
- Course-category definitions and exact credit values.
- Attendance and assessment thresholds per course/activity.
- Credit validity, external credit caps, category caps and programme-specific equivalence.
- Who is authorised to award, recognise, apply, reverse and officially deposit each credit type.
- Transfer and readmission equivalence/bridge-course policy.
- Required student identifiers and verification sources.
- Data retention, consent, privacy and document issuance authority.

**Implementation rule:** When a rule is not confirmed, represent it as configurable and mark it “policy not configured”; never silently substitute a default academic decision.
