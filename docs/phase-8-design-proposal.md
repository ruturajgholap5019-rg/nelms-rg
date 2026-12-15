# Phase 8.0 — Assessment and Evidence Design Proposal

**Status:** Implemented and verification-tested; external object-storage provider selection remains a deployment gate
**Scope:** Learning journals, evidence metadata, rubrics and criteria, student submissions, evaluator scoring, moderation, and append-only history.

## Boundaries

- Assessment records belong to an institution and are anchored to a preserved `CourseEnrolment`.
- A rubric belongs to an institution and an exact `CourseVersion`.
- Rubric definitions are immutable after activation; corrections create a superseding rubric version.
- Evidence object bytes are not stored in PostgreSQL. The database stores private storage metadata and an opaque storage key.
- A provider-specific object-storage adapter may be added later. Until configured, evidence creation records metadata and access remains denied.
- No credit, course completion, or programme promotion is awarded by Phase 8.
- NCLMS stores assessment outcomes only after configured evaluation/moderation rules are satisfied.

## Data model

- `AssessmentRubric`: institution, course version, title, maximum/maximum pass marks, status, effective dates.
- `RubricCriterion`: criterion code/title/maximum marks under an immutable rubric.
- `LearningJournalEntry`: student/course enrolment-owned journal entry linked optionally to a learning session.
- `EvidenceSubmission`: institution, course enrolment, optional journal entry, storage key, file metadata, hash, lifecycle status.
- `EvidenceReviewEvent`: append-only evidence decision history.
- `AssessmentSubmission`: course-enrolment rubric submission with evaluator, total score, feedback, lifecycle status.
- `CriterionScore`: immutable submitted criterion score for an assessment submission.
- `AssessmentEvent`: append-only evaluator/moderation history.

## Authorization

- Students may create/update only their own draft journal and evidence records and submit only enrolled course records.
- Evaluators may evaluate only batches assigned through `Batch.evaluatorUserId` or `Batch.trainerUserId`.
- A college moderator with `assessment:evaluate` may moderate submitted assessments within institution scope.
- Evidence and assessment reads remain institution-scoped and are never exposed from the URL slug alone.

## Acceptance

- Rubrics validate that pass marks do not exceed maximum marks and that criterion marks sum to the rubric maximum.
- Submitted or moderated records are immutable; corrections create an explicit event or superseding record.
- Evidence status transitions require reason and audit history.
- Criterion scores cannot exceed criterion maximum or be submitted outside assigned batch scope.
- Unit, PostgreSQL, tenant-isolation, and authenticated HTTP tests cover student/evaluator/moderator paths.
