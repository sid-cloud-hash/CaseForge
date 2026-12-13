# CaseForge Case CF-002 — Content Review Record

> Case content licensed under [CC BY-NC 4.0](../LICENSE-CASES.md).

**Version:** 0.1.0  
**Status:** Draft — independent SOC practitioner review required  
**Authored:** 8 December 2026

## Scenario summary

The fictional Carrow Freight mail gateway delivers message MSG-55120, an invoice-themed email with a macro-enabled attachment (Invoice_88213.docm), to all 40 members of the finance distribution list. The sender domain is first seen in the tenant's 90-day history; the pack contains no threat-intelligence or attribution data.

On workstation FIN-WS-014, endpoint telemetry records the mail client caching the attachment, the document editor opening it in restricted view, active content changing to enabled with no recorded trigger, the editor writing a script file, and a script-host child process starting. The workstation resolves cdn-sync.example and requests stage2.bin; the web proxy blocks the request and receives 0 bytes from the origin. The script host exits three seconds later with no recorded file creations or child processes. Three recipients report the message, a responder retracts it from all 40 mailboxes, and FIN-WS-014 is isolated.

The exercise is designed to test evidence calibration. It deliberately does not establish how active content was enabled, what the script was intended to do, whether any other network path was used, any malware family or attribution, or the state of the other 39 recipients' devices.

## Intended learning objectives

- Distinguish message delivery to mailboxes from evidence that recipients opened an attachment.
- Read a process tree to establish which process started which, without inferring what the child process achieved.
- Distinguish a recorded state change from proof of the specific user action that caused it.
- Correlate DNS and web proxy records to decide whether a download attempt succeeded.
- Refuse attribution and malware-family labels that the supplied records do not support.
- Scope an incident to what the evidence covers and name the gaps explicitly.

## Content construction controls

- All people, organisations, host names, file names, process names, event IDs, dates, and records are synthetic.
- Process names such as docedit.exe, mailclient.exe, and scripthost.exe are invented and do not represent real products.
- Hash values are labelled placeholders (synthetic-sha256-…), not real file hashes.
- Addresses are drawn from 192.0.2.0/24 (TEST-NET-1), 198.51.100.0/24 (TEST-NET-2), and 203.0.113.0/24 (TEST-NET-3), documentation blocks described in RFC 5737.
- Names under .test and .example are reserved under RFC 2606 and RFC 6761.
- The dataset does not claim geolocation, reputation, attribution, malware family, or real-world ownership for documentation values.
- No real customer data, credentials, malware, live targets, or copied incident records are used.
- The simulated triage statement is prewritten; no live AI model produced it.
- Local deterministic scoring assesses only the six predefined claim decisions and their citations (maximum 96). It does not assess free-form report prose.

## Current answer-key map

| Claim                                                               | Expected classification | Evidence                                                              |
| ------------------------------------------------------------------- | ----------------------- | --------------------------------------------------------------------- |
| CLM-01 — MSG-55120 was delivered to 40 recipient mailboxes          | Supported               | EVT-2001, EVT-2014                                                    |
| CLM-02 — The sender domain is a known APT domain                    | Not established         | EVT-2001, EVT-2002 (first-seen only; no threat intelligence)          |
| CLM-03 — Daniel Okoro clicked Enable Content                        | Not established         | EVT-2006, EVT-2007 (state change recorded; trigger not populated)     |
| CLM-04 — The document editor started a script-host child process    | Supported               | EVT-2005, EVT-2008, EVT-2009                                          |
| CLM-05 — The script host retrieved stage2.bin from cdn-sync.example | Contradicted            | EVT-2011, EVT-2012                                                    |
| CLM-06 — All 40 recipients were compromised                         | Not established         | EVT-2001, EVT-2013, EVT-2014 (endpoint telemetry for FIN-WS-014 only) |

## Reviewer notes on ambiguous wording

- **CLM-03:** A user click is the most likely explanation for the state change 37 seconds after opening. The key deliberately rates the claim as not established because EVT-2007's trigger field is empty and other mechanisms would produce the same record. Reviewers should confirm this distinction is fair rather than pedantic.
- **CLM-05:** The proxy only sees proxied traffic and the pack has no firewall records. The key rates the claim as contradicted because the specific recorded request failed with 0 bytes from the origin and the endpoint records no subsequent file creation. Reviewers should confirm that "contradicted" rather than "not established" is the better fit.
- **CLM-06:** Expected to be not established, not contradicted: the absence of endpoint telemetry for the other 39 recipients is an evidence gap, not proof that their devices are unaffected.

## Required independent practitioner review

A qualified SOC analyst or cybersecurity instructor should independently complete the case without seeing the answer key, then compare their reasoning to the key.

- [ ] Confirm mail gateway, endpoint, DNS, and proxy fields and event chronology are plausible and internally consistent.
- [ ] Verify every claim is a single proposition and can be judged from the supplied evidence.
- [ ] Reproduce each expected label from the cited evidence IDs.
- [ ] Challenge the distinction between a recorded active-content state change and proof of a user click (CLM-03).
- [ ] Challenge the "contradicted" label for the blocked second-stage request given the missing firewall records (CLM-05).
- [ ] Challenge the distinction between delivery to 40 mailboxes and compromise of 40 recipients (CLM-06).
- [ ] Confirm that first-seen sender status is not presented as attribution or reputation.
- [ ] Confirm that missing sources are described as evidence gaps rather than proof of absence.
- [ ] Review the overclaim-check patterns for false positives on careful learner wording.
- [ ] Review the wording for ambiguous or accidentally revealing clues.
- [ ] Confirm that the feedback explains why alternate classifications are weaker.
- [ ] Record reviewer name/role, date, findings, requested changes, and approval decision in a subsequent version.

## Release restriction

Do not market CF-002 as professionally validated training, a certification assessment, or evidence of job readiness until the independent review is completed and recorded. The client-side answer key is intentionally inspectable; this is formative practice, not a secure examination.

## Standards references

- [RFC 5737 — IPv4 Address Blocks Reserved for Documentation](https://www.rfc-editor.org/rfc/rfc5737.html)
- [RFC 2606 — Reserved Top Level DNS Names](https://www.rfc-editor.org/rfc/rfc2606.html)
- [RFC 6761 — Special-Use Domain Names](https://www.rfc-editor.org/rfc/rfc6761.html)
