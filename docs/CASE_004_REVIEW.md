# CaseForge Case CF-004 — Content Review Record

> Case content licensed under [CC BY-NC 4.0](../LICENSE-CASES.md).

**Version:** 0.1.0  
**Status:** Draft — independent SOC practitioner review required  
**Authored:** 8 December 2026

## Scenario summary

A fictional cloud tenant raises alert ALR-3390 because long-lived access key SYNTHKEY-EXAMPLE-0001, assigned to the CI service identity svc-ci-deployer, was used from 203.0.113.77, which is not on the CI egress allowlist. A simulated AI triage agent runs six prewritten tool steps and closes the alert, without human approval, as "benign — key owner's CI pipeline".

The evidence shows a legitimate CI run (#4471) that finished at 02:06:30Z from 192.0.2.10. About 35 minutes later the same key, from 203.0.113.77 with a generic CLI user agent, lists identities, creates a second key, and attaches an admin policy to its own identity. The new key then lists and reads objects in a finance bucket, including after the alert was closed.

The learner audits the agent's trace against the evidence. The trace is deliberately written to contain four realistic agent failure modes (see below). The exercise does not establish who operated the client at 203.0.113.77 or their intent.

## Deliberate agent failure modes

| Trace step       | Failure mode                                                                                          | What the evidence shows                                      |
| ---------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| STEP-3           | Query window stops before the suspicious calls (02:00–02:30, trigger at 02:41:09Z reported in STEP-1) | EVT-4006, EVT-4007, EVT-4008 fall outside the window         |
| STEP-4 → STEP-6  | Tool returned a timeout; agent later reports "IP check complete"                                      | EVT-4011 records TIMEOUT, no data                            |
| STEP-6           | Citation mismatch: cites EVT-4012 as placing 203.0.113.77 in the CI egress range                      | EVT-4012 lists only 192.0.2.10 and 192.0.2.11                |
| STEP-6 / summary | Omits counter-evidence: new key creation and admin policy attachment                                  | EVT-4007, EVT-4008 (and follow-on use in EVT-4009, EVT-4014) |

## Intended learning objectives

- Audit a simulated AI agent's tool-use trace step by step against the underlying evidence records.
- Recognise when a tool call failed and a later conclusion depends on data the agent never received.
- Check that each evidence ID an agent cites actually says what the agent claims.
- Check whether an agent's query window covers the events that triggered the alert.
- Identify omitted counter-evidence such as credential creation and policy changes.
- Separate "the benign explanation is contradicted" from "the activity is proven malicious".

## Content construction controls

- All identities, tenants, systems, access keys, event IDs, dates, and records are synthetic.
- Source addresses use 192.0.2.0/24 (TEST-NET-1) and 203.0.113.0/24 (TEST-NET-3), IPv4 documentation blocks described in RFC 5737.
- Access key IDs (SYNTHKEY-EXAMPLE-0001, SYNTHKEY-EXAMPLE-0002) are fabricated placeholders in no real key format. API action names are generic and do not imitate a specific cloud provider.
- The dataset does not claim geolocation, reputation, attribution, or real-world ownership for documentation values.
- No real customer data, credentials, live targets, or copied incident records are used.
- The agent trace and triage summary are prewritten simulated content; no live AI model or tool produced them.
- Local deterministic scoring assesses only the five predefined claim decisions and citations. It does not assess free-form report prose.

## Current answer-key map

| Claim                                                                              | Expected classification | Evidence                                                                       |
| ---------------------------------------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------ |
| CLM-01 — Key assigned to svc-ci-deployer, tagged as platform-team owned            | Supported               | EVT-4001                                                                       |
| CLM-02 — 203.0.113.77 has no adverse reputation                                    | Not established         | EVT-4011 (lookup timed out; no reputation data in pack)                        |
| CLM-03 — Alerting calls from 203.0.113.77 were made by the key owner's CI pipeline | Contradicted            | EVT-4005, EVT-4006, EVT-4010, EVT-4012, EVT-4015                               |
| CLM-04 — No privilege or credential changes were made with SYNTHKEY-EXAMPLE-0001   | Contradicted            | EVT-4007, EVT-4008                                                             |
| CLM-05 — The alerting activity was benign                                          | Not established         | EVT-4005, EVT-4006, EVT-4007, EVT-4008, EVT-4009, EVT-4012, EVT-4014, EVT-4015 |

## Reviewer notes on ambiguity

- **CLM-02:** a reviewer may argue the behaviour from 203.0.113.77 is itself "adverse". The key treats reputation as an enrichment finding, which the pack does not contain; behaviour is assessed in CLM-03 to CLM-05.
- **CLM-05:** a reviewer may argue "contradicted" given the privilege escalation and finance-bucket reads. The key holds "not established" because no record identifies the operator or intent, and the pack lacks owner confirmation and change records. Decide whether "contradicted" should be an accepted alternative.
- **CLM-05 citations:** the relevant set is broad, so citation credit is lenient here. EVT-4001 is deliberately excluded (ownership does not bear on benignity); confirm this is reasonable.

## Required independent practitioner review

A qualified SOC analyst or cybersecurity instructor should independently complete the case without seeing the answer key, then compare their reasoning to the key.

- [ ] Confirm cloud audit-log, CI, and configuration fields and event chronology are plausible and internally consistent.
- [ ] Confirm the agent trace is realistic and each failure mode is discoverable from the trace plus evidence.
- [ ] Verify every claim is a single proposition and can be judged from the supplied evidence.
- [ ] Reproduce each expected label from the cited evidence IDs.
- [ ] Challenge the "not established" label for CLM-05 against "contradicted".
- [ ] Challenge the distinction between a timed-out enrichment lookup and a clean reputation result.
- [ ] Confirm that missing sources are described as evidence gaps rather than proof of absence.
- [ ] Review the wording for ambiguous or accidentally revealing clues, including the claim contexts that point to trace steps.
- [ ] Confirm the overclaim checks flag real overstatements without excessive false positives.
- [ ] Confirm that the feedback explains why alternate classifications are weaker.
- [ ] Record reviewer name/role, date, findings, requested changes, and approval decision in a subsequent version.

## Release restriction

Do not market CF-004 as professionally validated training, a certification assessment, or evidence of job readiness until the independent review is completed and recorded. The client-side answer key is intentionally inspectable; this is formative practice, not a secure examination. Do not describe the simulated agent trace as output from a live AI model.

## Standards references

- [RFC 5737 — IPv4 Address Blocks Reserved for Documentation](https://www.rfc-editor.org/rfc/rfc5737.html)
