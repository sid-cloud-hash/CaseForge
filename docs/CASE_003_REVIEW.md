# CaseForge Case CF-003 — Content Review Record

> Case content licensed under [CC BY-NC 4.0](../LICENSE-CASES.md).

**Version:** 0.1.0  
**Status:** Draft — independent SOC practitioner review required  
**Authored:** 8 December 2026

## Scenario summary

An endpoint sensor on the fictional finance workstation FIN-WS-014 records a software-deployment agent starting under `CORP\svc-swdeploy`. The agent registers scheduled task `\Corp\RptClient-Updater` and adds the domain account `CORP\rv-helper` to the local Administrators group. At 09:15 UTC the Task Scheduler launches an encoded PowerShell command in a non-interactive SYSTEM session. The host resolves an update name, connects to 203.0.113.40, and writes an installer file.

The sensor then reports a 12-minute 42-second gap in process-access and memory-read telemetry. A domain controller records three network logons to FIN-WS-015, FIN-WS-016 and FIN-WS-017, all sourced from the deployment server DEP-SRV-02. Later, IT supplies change record CHG-5521, which names the scheduled task, and a ticket comment that offers an unverified retrospective explanation for the Administrators change.

The exercise tests whether learners use process lineage, change records, and authentication source fields before accepting an intrusion narrative. It deliberately does not establish the full script content, whether credentials were accessed during the sensor gap, who queued the deployment job, or whether the `rv-helper` change was legitimate.

## Intended learning objectives

- Use process lineage to distinguish scheduled or service-driven execution from an interactive session.
- Correlate endpoint activity with a change record and identify what the record does and does not cover.
- Read the source fields of authentication records before attributing lateral movement to a host.
- Treat a sensor telemetry gap as an unknown, not as evidence either way.
- Treat an encoded command as a reason to examine content, not as proof of malicious intent.

## Content construction controls

- All people, organisations, hostnames, accounts, change and ticket references, hashes, event IDs, and records are synthetic.
- Addresses 192.0.2.10 and 192.0.2.54 belong to 192.0.2.0/24 (TEST-NET-1), and 203.0.113.40 belongs to 203.0.113.0/24 (TEST-NET-3), both IPv4 documentation blocks described in RFC 5737.
- Names under .example are reserved under RFC 2606 and RFC 6761.
- The encoded command is described by a harmless placeholder. No working command, real payload, or real file hash is included.
- No real company, product, malware family, threat actor, or security product is named.
- The simulated triage statement is prewritten; no live AI model produced it.
- Local deterministic scoring assesses only the five predefined claim decisions and their citations. It does not assess free-form report prose.

## Current answer-key map

| Claim                                                                   | Expected classification | Evidence                                                            |
| ----------------------------------------------------------------------- | ----------------------- | ------------------------------------------------------------------- |
| CLM-01 — Encoded PowerShell was launched by the Task Scheduler service  | Supported               | EVT-3002, EVT-3004                                                  |
| CLM-02 — RptClient-Updater task was created outside any approved change | Contradicted            | EVT-3001, EVT-3002, EVT-3013                                        |
| CLM-03 — Credentials were dumped from LSASS memory                      | Not established         | EVT-3004, EVT-3005, EVT-3009, EVT-3010 (sensor gap; partial script) |
| CLM-04 — Logons to FIN-WS-015 to FIN-WS-017 originated from FIN-WS-014  | Contradicted            | EVT-3001, EVT-3011, EVT-3013                                        |
| CLM-05 — Activity was hands-on-keyboard intrusion by a human attacker   | Not established         | EVT-3002, EVT-3003, EVT-3004, EVT-3009, EVT-3012, EVT-3014          |

## Reviewer notes on ambiguity

- CLM-02: CHG-5521 names the task, account, and window, so "outside any approved change" is contradicted. A reviewer could argue for "not established" if the deployment account itself were suspected of misuse. The key treats that as a limitation, not a change of label, because the claim is about approval status.
- CLM-04: The label applies to the three named logons only. Other access from FIN-WS-014 that DC-02 would not log is outside the claim.
- CLM-05: Lineage favours automation, but the uncovered `rv-helper` change, the unverified ticket comment, and the missing deployment-server audit prevent "contradicted".

## Required independent practitioner review

A qualified SOC analyst or cybersecurity instructor should independently complete the case without seeing the answer key, then compare their reasoning to the key.

- [ ] Confirm endpoint, DNS, domain controller, and change-record fields and event chronology are plausible and internally consistent.
- [ ] Verify every claim is a single proposition and can be judged from the supplied evidence.
- [ ] Reproduce each expected label from the cited evidence IDs.
- [ ] Challenge the use of process lineage to support CLM-01 and to stop CLM-05 being supported.
- [ ] Challenge whether CHG-5521 is strong enough to contradict CLM-02.
- [ ] Challenge whether the logon source fields are strong enough to contradict CLM-04.
- [ ] Confirm the sensor gap is treated as an unknown rather than proof of absence for CLM-03.
- [ ] Confirm the encoded command placeholder is harmless and no working command is present.
- [ ] Review the wording for ambiguous or accidentally revealing clues.
- [ ] Confirm that the feedback explains why alternate classifications are weaker.
- [ ] Confirm the report overclaim checks flag overstatement without flagging careful wording.
- [ ] Record reviewer name/role, date, findings, requested changes, and approval decision in a subsequent version.

## Release restriction

Do not market CF-003 as professionally validated training, a certification assessment, or evidence of job readiness until the independent review is completed and recorded. The client-side answer key is intentionally inspectable; this is formative practice, not a secure examination.

## Standards references

- [RFC 5737 — IPv4 Address Blocks Reserved for Documentation](https://www.rfc-editor.org/rfc/rfc5737.html)
- [RFC 2606 — Reserved Top Level DNS Names](https://www.rfc-editor.org/rfc/rfc2606.html)
- [RFC 6761 — Special-Use Domain Names](https://www.rfc-editor.org/rfc/rfc6761.html)
