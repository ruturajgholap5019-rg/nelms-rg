# Phase 10.0 — Progression and Documents Design Proposal

**Status:** Implemented and verification-tested; degree-awarding authority, PDF storage and live browser verification remain external gates
**Scope:** Backlogs, promotion/year-down, transfer/readmission, grievances, document templates, issuance, verification, reissue and revocation.

## Boundaries

- Student status changes are explicit lifecycle events, never silent text-field mutations.
- Promotion uses configured institutional policy snapshots. Credits alone do not grant promotion or replace failed mandatory courses.
- Transfer preserves historical enrolments and creates a receiving-enrolment context only after approval.
- Readmission/re-entry retrieves history and remains an explicit authorized decision.
- Documents identify issuer, template version, serial number, student context and status. Degree certificates remain authority-controlled.
- Progress statements are informational and must not be presented as degree or ABC documents.

## Data model

- `StudentLifecycleEvent`: append-only status transition with effective date, reason, actor and policy reference.
- `ProgressionRuleVersion`: institution/curriculum effective rule with policy reference and configurable promotion/year-down flags.
- `ProgressionDecision`: institution, student, enrolment, decision, outstanding conditions and policy reference.
- `TransferRequest` / `TransferDecision`: current/receiving institution, status, review reasons and approved effective date.
- `Grievance` / `GrievanceEvent`: owner, status, due date, decision and append-only history.
- `DocumentTemplate`: institution, type, version, template reference and issuing permission.
- `IssuedDocument`: unique serial, student, institution, document type/template version, snapshot, verification hash, status and issue metadata.
- `DocumentEvent`: append-only issue/reissue/revoke/verify history.

## Authorization

- Progression and transfer decisions require institution-specific delegated roles.
- Students may submit their own transfer/grievance requests, but cannot decide or approve them.
- Certificate issuance requires `certificate:issue` and an approved document policy.
- Document verification is public only for the minimum non-sensitive validation payload.
