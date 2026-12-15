# Pilot Readiness Checklist

This checklist is a gate, not evidence that a pilot has been approved. Record
an owner and evidence for each applicable item before scheduling real users or
real academic data.

## Repository and operational checks

- [ ] Required CI checks pass, including PostgreSQL migrations and integration.
- [ ] Production environment settings are reviewed; live Supabase auth and
      explicit HTTPS CORS origins are configured without exposing credentials.
- [ ] Database backup, archive inspection, restore drill, retention, access,
      and recovery objectives are approved by the operator.
- [ ] Incident contact, support hours, escalation, rollback, and maintenance
      ownership are documented.
- [ ] Production security and privacy review is completed by authorized
      reviewers; no repository-level test substitutes for that review.
- [ ] Browser user journeys, accessibility, and monitoring are verified for
      the agreed pilot scope.

## Institution and data approvals

- [ ] A participating institution and accountable decision-maker are named.
- [ ] Pilot users, roles, tenant boundaries, training, and support are agreed.
- [ ] Data protection, consent/notice, retention, access, and incident handling
      are approved for the selected data and jurisdiction.
- [ ] Academic policies, approval authority, and any external integrations are
      supplied and approved by the institution/authority; no policy is inferred
      from application defaults.
- [ ] Pilot scope, success criteria, stop conditions, and acceptance decision
      are documented by the institution.

## Current repository position

Local unit/build/migration/integration checks and a disposable-database restore
drill can be verified in this repository. No institution, live auth credentials,
production environment, pilot data approval, operator, or acceptance decision
is provisioned here. Therefore pilot approval and production readiness remain
unclaimed.
