# Phase 9.0 — Credit and Recognition Engine Design Proposal

**Status:** Implemented and verification-tested; official ABC confirmation remains an external authority gate
**Scope:** Credit rules, append-only ledger, recognition requests, approvals, programme allocation, reversals, surplus credits, and gap summaries.

## Boundaries

- NCLMS does not infer academic policy or award official ABC credit.
- Course approval supplies the approved credit value, but ledger posting still requires a distinct authorized action.
- Recognition and programme application are separate operations.
- Ledger entries are append-only. Reversal creates a superseding entry and reason.
- Surplus and unallocated credits remain visible and never satisfy failed mandatory subjects automatically.
- ABC confirmation is an explicitly referenced external status only; Phase 9 may record it but must not prove it.

## Data model

- `CreditRuleVersion`: institution and optional curriculum/category scope, effective dates, minimum/maximum semester and category values, external credit limit, and policy reference.
- `CreditLedgerEntry`: immutable transaction with student, institution, source course/version/request, category, credit value, lifecycle state, and audit reference.
- `CreditRecognitionRequest`: source provider/institution and student home institution, evidence/outcome references, status and decision reason.
- `CreditRecognitionDecision`: append-only decision event for one recognition request.
- `ProgrammeCreditApplication`: maps a recognised ledger entry to an exact curriculum requirement/category and effective academic period.
- `CreditReversal`: superseding reference, reason, actor and transaction date.

## Authorization

- Recommendation: provider/evaluator or course authority with `credit:recommend`.
- Approval: institution user with `credit:approve`.
- Recognition: receiving home institution with `credit:recognise`.
- Programme application: institution user with `credit:approve` and explicit curriculum mapping.
- Provider or URL scope cannot modify another institution's credit decisions.

## Acceptance

- Duplicate ledger posting for the same source and lifecycle state is rejected.
- Recognition decisions are immutable; correction requires a new reversal/superseding request.
- Application must not exceed curriculum/category limits unless a versioned rule explicitly permits it.
- Failed core courses remain outstanding and cannot be replaced by surplus credits.
- Student summaries separate earned, approved, recognised, applied, surplus and reversed totals.
