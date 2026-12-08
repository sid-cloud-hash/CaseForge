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

## Case schema in code

The authoritative schema is `src/cases/types.ts`. Each case is a folder under `src/cases/` with learner-facing content in `case.ts` (a `CasePackage`), the instructor answer key in `answer-key.ts` (an `AnswerKey`), and an `index.ts` that re-exports both for the registry in `src/cases/index.ts`. The answer key is bundled with the app and is inspectable by design; the separate file keeps review of learner-facing and instructor content apart, not secret.

Fields added for multi-case authoring:

- **`status`:** `'draft' | 'reviewed' | 'released'`. Every case starts as `draft` and stays there until its content and answer key have been independently reviewed.
- **`review`:** `authoredOn` (date), `reviewers` (each with `name`, `role`, `reviewedOn` and `decision`: `'approved' | 'changes-requested'`) and `changeHistory` (each with `version`, `date` and `summary`). This is where the technical reviewer, review date and change history above are recorded.
- **`triageSentence`** (optional, on a claim): the exact sentence of `triageSummary.text` that the claim tests. It must match a sentence character for character. The landing page quotes the `triageSentence` of the registry entry's `previewClaimId`.
- **`acceptableAlternatives`** (on each answer-key entry): reviewer-approved answers other than the expected one, each with a `decision`, the `evidenceIds` that support it and the `condition` under which it is acceptable. **The grader ignores them today:** `src/lib/grading/grade.ts` compares only the expected decision. Whether alternatives earn credit, and how, is a product-owner and reviewer decision; do not rely on them for scoring until that decision is recorded. Their evidence IDs must still resolve.
- **`failureMode`** (optional, on each answer-key entry): how the simulated triage statement relates to the evidence. One of `faithful`, `outcome-inversion`, `config-as-effect`, `unsupported-geolocation`, `overclaimed-impact`, `inference-as-fact`, `hallucinated-artifact`, `timeline-reorder`, `actor-misattribution` or `count-drift`. The results view shows it as a "Triage pattern" label only after submission. Use `faithful` for a claim the evidence supports as written.

## Evidence record minimum fields

Use a versioned schema. Each record should include, where applicable (`EvidenceRecord` in `src/cases/types.ts` names these `id`, `timestampUtc`, `sourceSystem`, `eventType`, `actor`, `target`, `action`, `outcome`, `details` and `limitation`; the case version is the package `version`):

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

## Case linter

`validateCase(casePackage, answerKey)` in `src/lib/validate-case.ts` lints a case and returns a list of problems, each an `error` or a `warning` with a rule name. `src/cases/registry.test.ts` runs it over every registered case and fails on any error.

**New cases must pass `validateCase` with zero errors.** Warnings are allowed only where this section says so, and each must be explained in the case's review record.

Rules (errors unless noted):

- **`id-pattern`, `id-unique`:** case IDs match `CF-NNN`, evidence IDs `EVT-N`, claim IDs `CLM-NN`; evidence and claim IDs are unique.
- **`utc-format`, `utc-order`:** every timestamp is `YYYY-MM-DDTHH:MM:SSZ`, and each record is strictly later than the one before it.
- **`answer-key-coverage`:** exactly one answer-key entry per claim, and no entry without a claim.
- **`answer-text`:** the expected decision is one of the three labels; `rationale`, `limitation` and `whyAlternativesAreWeaker` are each longer than 20 characters.
- **`evidence-reference`:** every entry cites at least one evidence ID, and every cited ID, including those in `acceptableAlternatives`, exists in the evidence pack.
- **`evidence-mention`:** every `EVT-N` mentioned anywhere in the case or answer-key prose exists.
- **`reserved-address`:** every IPv4 address in the prose is in an RFC 5737 documentation range (`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`).
- **`reserved-domain`:** every domain name in the prose ends in `.test`, `.example` or `.invalid`, or is `example.com`, `example.net` or `example.org` or a subdomain of them. The local part of an email address is not treated as a domain. `provenance.reservedAddressReferences` (citations of the RFCs themselves) is not scanned for addresses or domains.
- **`simulated-triage`:** the triage summary must not read as live model output: no "live AI" or "live model", no "generated by", "produced by" or "written by", and no model or product names such as ChatGPT, GPT-n, Claude, Gemini, Copilot or Llama.
- **`synthetic-notice`:** `syntheticNotice` says "fictional" and `provenance.construction` says "synthetic".
- **`evidence-gaps`:** `coverage.notProvided` lists at least one missing source, and `coverage.interpretationWarning` says a gap is "not proof" of absence.
- **`review-metadata`:** a `reviewed` or `released` case has at least one reviewer and one change-history entry; a `released` case has at least one reviewer whose decision is `approved`.
- **`claim-balance`:** at least `MIN_SUPPORTED_SHARE` of expected labels should be `supported`, so learners calibrate rather than default to doubt. `MIN_SUPPORTED_SHARE = 0.4` is a judgement call **owned by the case reviewer** (see [CASE_001_REVIEW.md](CASE_001_REVIEW.md#pending-reviewer-notes), note 2). It is a **warning for `draft` cases** and an error otherwise.
- **`triage-mapping`:** every claim's `triageSentence` is an exact sentence of the triage summary, and **every summary sentence is quoted by at least one claim**. Sentences are split after `.`, `!` or `?` followed by whitespace. An unmapped sentence is an error unless it is on the allowlist.

**Allowlist.** `unmappedTriageSentenceAllowlist` in `src/lib/validate-case.ts` lists triage sentences that are known not to map to a claim, by case ID and exact sentence. Each entry must cite the review note that explains it. An allowlisted sentence is reported as a warning, not an error, until the reviewer decides. Add an entry only with a matching review note; remove it once the note is resolved. The only entry today is CF-001's "password spraying" sentence (CASE_001_REVIEW.md, pending reviewer note 1).

## Reasoning and scoring

- Reward correct evidence appraisal, citation, uncertainty calibration, and proportionate next steps.
- Do not reward keyword matching when the conclusion is unsupported.
- Explain the scoring formula before or after submission.
- Do not equate an exercise score with real-world analyst competence.
- If partial credit is used, define it in the rubric and test it.

## Release review

A case requires:

1. Technical consistency review of logs and timestamps.
2. Independent review of every expected claim label.
3. Reproduction of the answer key by a second reviewer.
4. Review for ambiguity, accidental clues, and answer leakage.
5. Accessibility and learner comprehension review.
6. Versioned approval record.
