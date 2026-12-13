# CaseForge — Case Content Standard

**Status:** Mandatory authoring standard; cases are not publishable until reviewed.

## Required case package
Each case must include:
- Unique case ID, version, title, difficulty, estimated duration, and learning objectives.
- Fictional scenario context and explicit synthetic-data notice.
- Student-facing evidence dataset.
- Instructor-only answer key stored separately from student-facing assets.
- Claim set, expected decisions, rationales, exact evidence references, and limitations.
- Scoring rubric and accepted alternative reasoning where appropriate.
- Source/provenance notes explaining how synthetic records were constructed.
- Technical reviewer, review date, and change history before release.

## Evidence record minimum fields
Use a versioned schema. Each record should include, where applicable:
- `evidence_id`: stable unique identifier.
- `timestamp_utc`: ISO-8601 timestamp with explicit UTC marker/offset.
- `source_system`: fictional source such as identity provider or SaaS audit log.
- `event_type`: normalised event name.
- `actor` and `target`: fictional principal/entity identifiers.
- `action`, `outcome`, and relevant status.
- `raw_or_normalised_detail`: factual event content.
- `limitations`: what the record does not establish.
- `case_version`: version of the case package.

Do not include real credentials, personal data, public IP reputation claims, or real organisation identifiers. Use reserved documentation domains and IP ranges where examples require them; document that they are illustrative.

## Claim adjudication
Every claim must be classified using one of:
- **Supported:** the supplied records directly establish the statement as written.
- **Contradicted:** supplied evidence materially conflicts with the statement as written.
- **Not established:** the evidence is insufficient to affirm or refute the statement.

Avoid ambiguous statements that combine multiple independently adjudicable propositions. Split compound claims into smaller claims or explicitly define partial-credit rules.

## Answer-key requirements
For each claim record:
- Expected label.
- Exact evidence IDs.
- Step-by-step rationale.
- Strongest limitation or competing explanation.
- Why the other labels are not the best fit.
- Any acceptable alternative answer and its conditions.
- Reviewer notes for ambiguous wording.

## Reasoning and scoring
- Reward correct evidence appraisal, citation, uncertainty calibration, and proportionate next steps.
- Do not reward keyword matching when the conclusion is unsupported.
- Explain the scoring formula before or after submission.
- Do not equate an exercise score with real-world analyst competence.
- If partial credit is used, define it in the rubric and test it.
- Implement the package as `src/cases/case-NNN/case.ts` satisfying `CasePackage`, register it in `src/cases/index.ts`, and add a `docs/CASE_NNN_REVIEW.md` record. The shared integrity tests then cover it automatically.
- Provide `reportGuidance`: a reference report and case-specific `overclaimChecks` (case-insensitive regular expression literals with only the `i` flag) for the learner report checks.

## Release review
A case requires:
1. Technical consistency review of logs and timestamps.
2. Independent review of every expected claim label.
3. Reproduction of the answer key by a second reviewer.
4. Review for ambiguity, accidental clues, and answer leakage.
5. Accessibility and learner comprehension review.
6. Versioned approval record.
