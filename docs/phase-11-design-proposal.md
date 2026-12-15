# Phase 11 — Reports and Notifications Design

## Scope

Phase 11 adds institution-scoped aggregate dashboards, asynchronous CSV exports,
notification outbox visibility, and a recoverable PostgreSQL outbox worker.
Report values are derived from records belonging to the institution resolved by
the authenticated tenant guard; request payloads never select an institution.

The initial reports are:

- **Institution overview:** current enrolments, attendance records, activity
  logs, and credit-ledger entries grouped by lifecycle status.
- **ABC/APAAR data presence:** current students with an APAAR identifier or ABC
  account reference, and counts without each value. These are local data
  completeness indicators only. They do not establish official eligibility,
  registration, transfer, confirmation, or compliance with external authority
  requirements. They count recorded identifiers for current students and do
  not evaluate verification state or effective dates.

Exports contain these aggregate metrics only, not student names, identifiers,
emails, or free-text academic records. The API captures a bounded aggregate
snapshot when a request is made; the worker asynchronously renders that
snapshot to CSV. Export access is controlled by the existing `report:export`
permission and canonical institution scope. Export requests, snapshots, and
outbox events are committed atomically.

## Outbox lifecycle

The worker claims ready events with PostgreSQL row locks and `SKIP LOCKED`,
records a worker lease, and uses bounded retries with exponential delay. Expired
leases are reclaimable after process failure; exhausted or unsupported events
become visibly failed. Completion and failure updates are conditional on the
current lease owner so a stale worker cannot overwrite a newer claim.

`REPORT_EXPORT_REQUESTED` events generate aggregate CSV files and update their
tenant-owned export record. `EMAIL_NOTIFICATION_REQUESTED` events are delivered
through a generic authenticated HTTP adapter configured by
`EMAIL_DELIVERY_ENDPOINT` and `EMAIL_DELIVERY_TOKEN`. No provider is selected or
configured by this change. Missing provider configuration fails delivery
explicitly; it must never be reported as successful. The API exposes delivery
status without exposing email payloads or provider credentials. Email enqueue
is an internal transactional service, not an arbitrary-recipient public relay.
The adapter sends the outbox event ID as an idempotency key; a production
provider must honor that key because delivery is at-least-once across worker
crashes.

## Data and security boundaries

- Add a lease timestamp and owner to `OutboxEvent`; no Redis/BullMQ or external
  queue is introduced.
- Add tenant-owned `ReportExport` state and aggregate CSV output.
- Enforce tenant and permission checks in the API, independent of UI scope.
- Store only safe, bounded failure classifications in event/export status; do
  not log recipients, message content, tokens, or provider response bodies.
- Do not infer academic policy or official ABC/APAAR requirements from local
  records.

## Verification gates

- Validation and unit tests cover report request schemas, aggregation mapping,
  CSV escaping, export status access, retry/backoff, lease recovery, duplicate
  claims, and explicit email-provider failure.
- PostgreSQL integration tests exercise tenant isolation, atomic export/outbox
  creation, worker claim/completion/retry, and report data scoping.
- Authenticated HTTP tests cover report permissions and manipulated tenant URLs.
- Lint, typecheck, unit tests, database integration, production build, and
  migration status must pass before Phase 11 is marked implemented.

## External gates

Production email delivery remains unverified until an approved provider
implements the documented HTTP contract and its endpoint/token are provisioned.
Official ABC/APAAR integrations and readiness determinations remain outside
NCLMS and require authority-approved specifications and credentials.
