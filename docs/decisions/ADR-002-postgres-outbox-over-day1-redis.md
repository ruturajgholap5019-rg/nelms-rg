# ADR-002: PostgreSQL Transactional Outbox Over Day-1 Redis/BullMQ

**Status:** Accepted
**Date:** 2026-12-15

## Context
NCLMS needs reliable asynchronous processing for bulk student imports, transactional email delivery, certificate PDF generation, and heavy reports.

## Decision
Do **not** introduce Redis or BullMQ on Day 1. Instead, persist background jobs and domain events in PostgreSQL using a **transactional outbox** table processed by an independent `apps/worker` process.

## Consequences
- Zero additional cache/queue infrastructure to host, secure, monitor, or pay for during early phases and pilot.
- Atomic consistency: business state changes and queued notifications/jobs commit in the same PostgreSQL transaction.
- Redis + BullMQ can be introduced later behind the same worker abstraction if measured throughput or multi-instance rate limiting requires it.
