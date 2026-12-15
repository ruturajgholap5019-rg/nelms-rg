# Phase 12 — Hardening and Pilot Readiness

## Scope

Phase 12 hardens the repository and establishes repeatable operational checks.
It does not certify production security or approve a real pilot.

- Validate API startup configuration and fail closed for production database,
  authentication, and browser-origin settings.
- Keep Swagger disabled in production and apply safe API response headers.
- Run PostgreSQL migrations and database-backed integration suites in CI against
  an ephemeral PostgreSQL service.
- Document backup/restore operations and a pilot readiness checklist.
- Provide a bounded, loopback-only API health load smoke for local measurements.

No new runtime infrastructure or dependencies are introduced. Academic and
institutional policies remain outside this phase unless approved and supplied
by the relevant authority.

## Acceptance Gates

- Production API configuration rejects missing database/auth settings,
  non-HTTPS/loopback CORS origins, wildcard origins, invalid ports, and invalid
  API prefixes.
- Unit tests cover configuration defaults and production rejections; the
  authenticated PostgreSQL HTTP suite verifies response security headers.
- CI provisions a fresh disposable PostgreSQL database, deploys all migrations,
  and runs `pnpm db:integration` in addition to the existing quality gates.
- A custom-format backup can be listed and restored into a newly created
  disposable database; restored migration and table state are checked.
- The health load smoke accepts loopback destinations only, caps request count
  and concurrency, and reports measurements without inventing performance SLAs.
- Runbooks distinguish verified local checks from external operational gates.

## External Gates

- Production security review/penetration testing, hosting configuration,
  managed PostgreSQL backup retention, encryption, and restore-time objectives
  require an approved deployment environment and accountable operators.
- A pilot requires an authorized institution, agreed users and data handling,
  live identity configuration, support/incident ownership, and an explicit
  acceptance decision. None are configured by repository changes.
- Production email delivery, official ABC/APAAR connectivity, live browser
  journeys, and full accessibility verification remain external.
