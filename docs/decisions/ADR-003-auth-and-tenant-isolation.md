# ADR-003: Authentication Provider Abstraction and Multi-Tenant Isolation

**Status:** Accepted
**Date:** 2026-12-15

## Context
NCLMS serves multiple universities, autonomous/affiliated colleges, external providers, and students. Authentication (passwords, OTP, MFA) is security-critical and should not be hand-rolled, while institutional roles and scopes must remain under NCLMS control.

## Decision
- Delegate identity verification (Email/Password, Email OTP, TOTP MFA) to a managed provider (Supabase Auth as initial candidate) wrapped behind an internal `AuthProvider` interface.
- Keep all RBAC/ABAC roles, institutional memberships, and permission scopes in NCLMS PostgreSQL and enforce them on every server endpoint.
- Enforce PostgreSQL Row-Level Security (RLS) as defense-in-depth on tenant-scoped tables.
- Use path-based `/student/{collegeShortCode}` routing on the main application initially, validating active institutional membership on the server for every request.

## Consequences
- Eliminates custom credential/OTP cryptographic pitfalls while preventing vendor lock-in for authorization logic.
- URL slugs and client-supplied `institutionId` values are never trusted without server-side membership verification.
