# ADR-004: Explicit Learning Session Scheduling

**Status:** Implemented and verification-tested
**Date:** 2026-12-15

## Decision

- A `LearningSession` belongs to a `Batch`, and its institution is derived from the batch's course offering.
- Session times are explicit `startsAt` and `endsAt` instants stored by PostgreSQL/Prisma. Clients must send ISO timestamps; the API does not infer a timezone from the legacy `scheduleSlot` text.
- Sessions with an overlapping time range in the same batch are rejected, except cancelled sessions.
- `Batch.scheduleSlot` remains descriptive legacy data and is not used for conflict detection.
- Session lifecycle changes are audited. Cancelled sessions are retained and not deleted.

## Consequences

This establishes deterministic conflict behavior for attendance work while leaving institution-specific timetable semantics outside the first session slice. Room-level, trainer-level, and cross-batch conflicts can be added later when their policy and data requirements are approved.

## Review record

Phase 7.2 implementation is complete under this ADR. Explicit timestamp overlap, cancelled-session retention, tenant scope, audit, and row-lock behavior pass unit and PostgreSQL integration verification. Time-zone configuration and additional room/trainer/cross-batch timetable rules remain deferred until their institutional policy data is approved.
