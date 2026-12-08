# CaseForge Case CF-001 — Content Review Record

**Version:** 0.1.0  
**Status:** Draft — independent SOC practitioner review required  
**Authored:** 30 October 2026

## Scenario summary

The fictional identity-provider records show six failed password validations across six accounts, two further failed attempts for the Amina Patel account, a successful sign-in, an MFA requirement recorded as satisfied, and a device token absent from the supplied 30-day baseline.

The session is followed by creation and enablement of a mailbox forwarding rule and a CRM export job. The CRM query returns 423 record identifiers, but the last supplied export-job status remains RUNNING. A service-desk ticket later records that the user does not recognise the sign-in.

The exercise is designed to test evidence calibration. It deliberately does not establish who completed the MFA challenge, whether any matching messages were delivered, or whether the export completed and data left the fictional tenant.

## Intended learning objectives

- Distinguish failed authentication attempts from successful account access.
- Interpret MFA provider status without assuming which person completed the challenge.
- Distinguish creation of a mailbox rule from resulting message delivery.
- Distinguish query results and a running export job from completed data transfer.
- Explain evidence gaps without treating them as proof that an event did not happen.
- Cite stable evidence IDs in a concise investigation report.

## Content construction controls

- All people, organisations, tenant names, event IDs, system names, dates, and records are synthetic.
- The source address 198.51.100.24 belongs to 198.51.100.0/24 (TEST-NET-2), an IPv4 documentation block described in RFC 5737.
- Names under .test are reserved for testing under RFC 2606 and RFC 6761.
- The dataset does not claim geolocation, reputation, attribution, or real-world ownership for documentation values.
- No real customer data, credentials, malware, live targets, or copied incident records are used.
- The simulated triage statement is prewritten; no live AI model produced it.
- Local deterministic scoring assesses only the five predefined claim decisions. It does not assess free-form report prose.

## Current answer-key map

| Claim                                                          | Expected classification | Evidence                                                   |
| -------------------------------------------------------------- | ----------------------- | ---------------------------------------------------------- |
| CLM-01 — Six failed validations across six accounts            | Supported               | EVT-1041                                                   |
| CLM-02 — MFA challenge recorded as failed                      | Contradicted            | EVT-1045                                                   |
| CLM-03 — Mailbox rule successfully forwarded matching messages | Not established         | EVT-1047, EVT-1048 (configuration only; no delivery trace) |
| CLM-04 — IP proves the sign-in originated in Moscow            | Not established         | EVT-1041, EVT-1044                                         |
| CLM-05 — Exactly 423 CRM records were exfiltrated              | Not established         | EVT-1049, EVT-1050, EVT-1051                               |

## Required independent practitioner review

A qualified SOC analyst or cybersecurity instructor should independently complete the case without seeing the answer key, then compare their reasoning to the key.

- [ ] Confirm identity-provider fields and event chronology are plausible and internally consistent.
- [ ] Verify every claim is a single proposition and can be judged from the supplied evidence.
- [ ] Reproduce each expected label from the cited evidence IDs.
- [ ] Challenge the distinction between a satisfied MFA status and proof of human approval.
- [ ] Challenge the distinction between mailbox rule configuration and message delivery.
- [ ] Challenge the distinction between query results, export initiation, and successful egress.
- [ ] Confirm that missing sources are described as evidence gaps rather than proof of absence.
- [ ] Review the wording for ambiguous or accidentally revealing clues.
- [ ] Confirm that the feedback explains why alternate classifications are weaker.
- [ ] Record reviewer name/role, date, findings, requested changes, and approval decision in a subsequent version.

## Release restriction

Do not market CF-001 as professionally validated training, a certification assessment, or evidence of job readiness until the independent review is completed and recorded. The client-side answer key is intentionally inspectable; this is formative practice, not a secure examination.

## Standards references

- [RFC 5737 — IPv4 Address Blocks Reserved for Documentation](https://www.rfc-editor.org/rfc/rfc5737.html)
- [RFC 2606 — Reserved Top Level DNS Names](https://www.rfc-editor.org/rfc/rfc2606.html)
- [RFC 6761 — Special-Use Domain Names](https://www.rfc-editor.org/rfc/rfc6761.html)

## Pending reviewer notes

Added 8 December 2026 for roadmap item P1-8; file and line references updated the same day to the integration branch at `52e4b9e`, after the Phase 2 refactor moved the answer key into `src/cases/case-001/answer-key.ts`. Later changes may move them again. CF-001 claims are frozen until this review is complete (D5): the notes below must not be resolved by adding claims.

1. **Ungraded "password spraying" overclaim.** The simulated triage summary says the failed validations "indicate coordinated password spraying" (`src/cases/case-001/case.ts:42`). The graded CLM-01 (`case.ts:242-246`) is a narrower restatement: six failed validations across six accounts from one source address within 57 seconds. CLM-01 has no `triageSentence`, so the learner is never asked to judge the summary's inference. **Reviewer decision:** reword the summary sentence to match what is graded, or keep it as a deliberate ungraded overclaim. Do not add a claim.
2. **Claim balance.** The expected labels are 1 supported (CLM-01), 1 contradicted (CLM-02) and 3 not established (CLM-03 to CLM-05) (`src/cases/case-001/answer-key.ts:11`, `:24`, `:36`, `:49` and `:62`). Only 1 of 5 claims rewards accepting the AI. Guidance for future cases: aim for roughly 40% or more supported claims, so that learners calibrate rather than default to doubt. The case linter encodes this as `MIN_SUPPORTED_SHARE = 0.4` in `src/lib/validate-case.ts`. That figure is a judgement call; **the reviewer sets the final number.**
3. **CLM-04 alternative citations.** The answer key cites EVT-1041 and EVT-1044 (`answer-key.ts:50`). EVT-1042 and EVT-1043 also record 198.51.100.24 (`case.ts:69` and `case.ts:82`). The case format now has `acceptableAlternatives` (roadmap P2-2), but every CF-001 entry leaves it empty pending this decision (`answer-key.ts:7`), and the grader does not read it. **Reviewer decision:** should EVT-1042 and EVT-1043 be listed as acceptable alternative citations? Whether alternatives should ever earn credit is a separate owner and reviewer decision.
4. **Report fields (resolved by P1-4).** The prefilled disposition, confidence, next steps and limitations have been removed. The report draft now starts empty (`src/features/investigation/Investigation.tsx:31-39`). Assessment and confidence are drop-downs that start on "Choose an assessment" and "Choose a confidence statement" (`src/features/investigation/ReportBuilder.tsx:78` and `:93`), and the text fields show neutral placeholder prompts (`ReportBuilder.tsx:67`, `:108`, `:118` and `:128`). The reviewer may comment on the prompt and drop-down option wording.
5. **Failure-mode tags.** Each CF-001 answer-key entry is now tagged with the triage failure mode it illustrates. The results view shows the tag as a "Triage pattern" label after submission. **Reviewer decision:** confirm each tag.

   | Claim  | `failureMode`             | Source             |
   | ------ | ------------------------- | ------------------ |
   | CLM-01 | `faithful`                | `answer-key.ts:20` |
   | CLM-02 | `outcome-inversion`       | `answer-key.ts:32` |
   | CLM-03 | `config-as-effect`        | `answer-key.ts:45` |
   | CLM-04 | `unsupported-geolocation` | `answer-key.ts:58` |
   | CLM-05 | `overclaimed-impact`      | `answer-key.ts:71` |

6. **Linter warnings.** The case linter (`validateCase` in `src/lib/validate-case.ts`) reports no errors and exactly two warnings for CF-001, both pending this review:
   - `claim-balance`: 1 of 5 expected labels is supported, below the 40% target (note 2). It is a warning only because CF-001 is a draft.
   - `triage-mapping`: no claim tests "Six failed validations across six accounts indicate coordinated password spraying." The sentence is on `unmappedTriageSentenceAllowlist` in `src/lib/validate-case.ts`, citing note 1, so it is a warning rather than an error.
