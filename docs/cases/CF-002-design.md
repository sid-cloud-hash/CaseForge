# CaseForge Case CF-002 — Content Design

**Status:** DRAFT — requires independent SOC practitioner review before implementation or release.
**Roadmap item:** P3-5 (design phase only). This document is the source for a later transcription into the case format produced by P2-1/P2-2. It contains no code.
**Design version:** 0.1.0-design · **Authored:** 8 December 2026
**Working title:** Macro to persistence, mostly right AI
**Difficulty:** Intermediate · **Estimated completion time:** 30 minutes (about 8 minutes reading evidence, 15 minutes judging 7 claims, 7 minutes writing notes)

> The answer key in this document is instructor-only material. When transcribed, it belongs in the case's separate answer-key module (P2-1), not in learner-facing files. As with CF-001, a client-side answer key remains inspectable by design and must not be described as hidden or secure.

---

## 1. Design intent: calibration

CF-001 trained mainly rejection: 1 of its 5 claims is supported. CF-002 is built so that a learner who doubts everything scores no better than one who trusts everything:

| Strategy                         | Correct claims | Share |
| -------------------------------- | -------------- | ----- |
| Mark every claim "supported"     | 3 of 7         | 43%   |
| Mark every claim "contradicted"  | 3 of 7         | 43%   |
| Mark every claim "not establ."   | 1 of 7         | 14%   |
| Judge each claim against records | 7 of 7         | 100%  |

The case rewards accepting what the records directly establish, and rejecting or withholding judgement only where the records require it. It introduces three AI failure modes not graded in CF-001 (hallucinated artifact, timeline reorder, actor misattribution) and one that CF-001 does grade (inference beyond the available telemetry), applied to a different domain.

## 2. Learning objectives

1. Accept a simulated AI claim when a cited record directly establishes it, even when the activity looks suspicious and other claims in the same summary are wrong.
2. Correlate endpoint events (process creation, DNS query, network connection, executable file write) through a shared process identifier (`ProcessGuid`).
3. Verify an indicator value (a file hash) character for character against the record before accepting or acting on it.
4. Order events by their recorded UTC timestamps rather than by the order a narrative presents them.
5. Attribute an action to the account recorded in the authoritative field of the event, not to an account seen in nearby, unrelated activity.
6. Distinguish a strong correlation (a connection followed by a file write from the same process) from an established fact, and name the missing telemetry that would settle it.
7. Distinguish a configured behaviour (a scheduled task's trigger) from evidence that the behaviour has occurred, without over-applying that rule to a claim that only describes configuration.

## 3. Scenario (learner-facing draft)

**Synthetic notice (learner-facing):** All people, organisations, hosts, accounts, addresses, hashes, records and events in this case are fictional. "Larkspur Freight" is an invented organisation. The data was constructed for training and must not be treated as real incident telemetry. Hash values are synthetic repeated patterns, not hashes of any real file.

**Scenario text:** At 09:24 UTC on 3 November 2026, the fictional endpoint protection agent at Larkspur Freight (fictional) raised a medium-severity alert on workstation `LKF-WS-0417`: an Office application had started a script interpreter. The workstation belongs to the shared dispatch account `LARKSPUR\dispatch.user14`. Earlier that morning the account received an email with a macro-enabled document attached. A responder network-contained the host at 09:31 UTC, and the user later called the service desk. You have the mail gateway record, Sysmon-style endpoint events, the Windows Security scheduled-task event, the alert, the containment record and the service-desk ticket. The pack does not include decoded PowerShell script content, web proxy or TLS inspection logs, or any endpoint telemetry after 09:38 UTC.

**Environment note (learner-facing):** `LKF-WS-0417` is configured with UTC as its local time zone in this fictional environment, so times written by the host into task definitions are UTC. Addresses from the RFC 5737 documentation ranges stand in for both internal and external addresses; they carry no location, ownership or reputation.

## 4. Simulated triage summary

**Label:** Simulated, prewritten triage summary. It was written by the case author to model AI failure modes. No live AI model produced it.

**Text (one paragraph):**

WINWORD.EXE launched powershell.exe with an encoded command-line argument. The scheduled task FreightSync Updater was registered before that PowerShell process connected to 203.0.113.45. The PowerShell process launched by WINWORD.EXE made an outbound connection to 203.0.113.45 on TCP port 443. The PowerShell process downloaded fsync.exe from 203.0.113.45. The fsync.exe file written by the PowerShell process had SHA-256 hash D4C3B2A1D4C3B2A1D4C3B2A1D4C3B2A1D4C3B2A1D4C3B2A1D4C3B2A1D4C3B2A1. The FreightSync Updater task is configured to run fsync.exe every 30 minutes. The FreightSync Updater task was registered under the `LARKSPUR\svc-inventory` service account.

### Sentence-to-claim map

Every sentence maps to exactly one graded claim, and each claim states the same proposition as its sentence. The summary deliberately contains no ungraded inference such as "malicious", "attacker", "command-and-control" or "compromise" (the defect recorded for CF-001 in `docs/CASE_001_REVIEW.md`, pending note 1).

| Sentence | Claim   |
| -------- | ------- |
| 1        | CLM2-01 |
| 2        | CLM2-02 |
| 3        | CLM2-03 |
| 4        | CLM2-04 |
| 5        | CLM2-05 |
| 6        | CLM2-06 |
| 7        | CLM2-07 |

## 5. Evidence pack

**Conventions:**

- IDs `EV2-01` to `EV2-13`; timestamps strictly increasing, ISO 8601 with `Z`.
- Each record maps to the current `EvidenceRecord` fields (`sourceSystem`, `eventType`, `actor`, `target`, `action`, `outcome`, `details`, `limitation`), plus a structured **Fields** block mirroring public schema field names.
- The current type has no structured field map. The transcriber either renders the Fields block into `details` or uses a field map added by P2-2 (see open question 6).
- Process GUIDs, SIDs, logon IDs, message IDs and hashes are synthetic patterns.

### EV2-01 — 2026-11-03T09:12:04Z — Message delivered

- **Source system:** Mail security gateway (fictional), message-trace export
- **Event type:** Inbound message delivery
- **Actor:** `remit@freight-billing.test`
- **Target:** `dispatch.user14@larkspur-freight.example`
- **Action:** Deliver inbound message with attachment
- **Outcome:** Delivered; no detection
- **Fields:**

```text
Received:           2026-11-03T09:12:04Z
MessageId:          <synthetic-0001.remit@freight-billing.test>
SenderAddress:      remit@freight-billing.test
RecipientAddress:   dispatch.user14@larkspur-freight.example
Subject:            Q3 remittance advice
FromIP:             198.51.100.12
Status:             Delivered
AttachmentName:     Remittance_Q3.docm
AttachmentSHA256:   0F1E2D3C0F1E2D3C0F1E2D3C0F1E2D3C0F1E2D3C0F1E2D3C0F1E2D3C0F1E2D3C (synthetic)
GatewayVerdict:     No detection
```

- **Details:** The gateway delivered one message with a macro-enabled attachment to the dispatch mailbox. The attachment was not detonated in a sandbox.
- **Limitation:** Delivery to the mailbox does not establish that anyone opened the message or the attachment. "No detection" is a gateway verdict, not proof the attachment is benign.

### EV2-02 — 2026-11-03T09:14:37Z — Attachment written to Outlook cache

- **Source system:** Endpoint telemetry, Sysmon-style Event ID 11 (FileCreate)
- **Event type:** File created
- **Actor:** `LARKSPUR\dispatch.user14` (process `OUTLOOK.EXE`)
- **Target:** `Remittance_Q3.docm`
- **Action:** Write file
- **Outcome:** Created
- **Fields:**

```text
EventID:          11
UtcTime:          2026-11-03 09:14:37.118
ProcessGuid:      {00000002-0000-0000-0000-000000000101}
ProcessId:        4410
Image:            C:\Program Files\Microsoft Office\root\Office16\OUTLOOK.EXE
TargetFilename:   C:\Users\dispatch.user14\AppData\Local\Microsoft\Windows\INetCache\Content.Outlook\LKF01\Remittance_Q3.docm
CreationUtcTime:  2026-11-03 09:14:37.118
User:             LARKSPUR\dispatch.user14
```

- **Details:** Outlook wrote the attachment to its temporary attachment cache on `LKF-WS-0417`.
- **Limitation:** Sysmon Event ID 11 does not record file hashes, so this record alone does not prove the cached file is byte-identical to the gateway attachment. Writing the file does not establish that it was opened.

### EV2-03 — 2026-11-03T09:15:02Z — Word started

- **Source system:** Endpoint telemetry, Sysmon-style Event ID 1 (ProcessCreate)
- **Event type:** Process created
- **Actor:** `LARKSPUR\dispatch.user14`
- **Target:** `WINWORD.EXE`
- **Action:** Start process to open `Remittance_Q3.docm`
- **Outcome:** Started
- **Fields:**

```text
EventID:            1
UtcTime:            2026-11-03 09:15:02.540
ProcessGuid:        {00000002-0000-0000-0000-000000000102}
ProcessId:          5032
Image:              C:\Program Files\Microsoft Office\root\Office16\WINWORD.EXE
CommandLine:        "C:\Program Files\Microsoft Office\root\Office16\WINWORD.EXE" /n "C:\Users\dispatch.user14\AppData\Local\Microsoft\Windows\INetCache\Content.Outlook\LKF01\Remittance_Q3.docm" /o ""
User:               LARKSPUR\dispatch.user14
LogonId:            0x5A1E21
IntegrityLevel:     Medium
Hashes:             SHA256=1111111111111111111111111111111111111111111111111111111111111111 (synthetic)
ParentProcessGuid:  {00000002-0000-0000-0000-000000000101}
ParentProcessId:    4410
ParentImage:        C:\Program Files\Microsoft Office\root\Office16\OUTLOOK.EXE
ParentUser:         LARKSPUR\dispatch.user14
```

- **Details:** Word was started by Outlook with the cached attachment as its argument.
- **Limitation:** The record shows that Word opened the file. It does not show whether macros were enabled or which macro code, if any, ran.

### EV2-04 — 2026-11-03T09:15:19Z — PowerShell started by Word

- **Source system:** Endpoint telemetry, Sysmon-style Event ID 1 (ProcessCreate)
- **Event type:** Process created
- **Actor:** `LARKSPUR\dispatch.user14` (parent `WINWORD.EXE`)
- **Target:** `powershell.exe`
- **Action:** Start process with encoded command
- **Outcome:** Started
- **Fields:**

```text
EventID:            1
UtcTime:            2026-11-03 09:15:19.402
ProcessGuid:        {00000002-0000-0000-0000-000000000103}
ProcessId:          6120
Image:              C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe
CommandLine:        "C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -WindowStyle Hidden -EncodedCommand [SYNTHETIC PLACEHOLDER: 412 base64 characters withheld; decoded content not supplied]
CurrentDirectory:   C:\Users\dispatch.user14\Documents\
User:               LARKSPUR\dispatch.user14
LogonId:            0x5A1E21
IntegrityLevel:     Medium
Hashes:             SHA256=2222222222222222222222222222222222222222222222222222222222222222 (synthetic)
ParentProcessGuid:  {00000002-0000-0000-0000-000000000102}
ParentProcessId:    5032
ParentImage:        C:\Program Files\Microsoft Office\root\Office16\WINWORD.EXE
ParentCommandLine:  "C:\Program Files\Microsoft Office\root\Office16\WINWORD.EXE" /n "C:\Users\dispatch.user14\AppData\Local\Microsoft\Windows\INetCache\Content.Outlook\LKF01\Remittance_Q3.docm" /o ""
ParentUser:         LARKSPUR\dispatch.user14
```

- **Details:** Word started PowerShell with a hidden window and an encoded command argument. The encoded argument is withheld in this pack and its decoded content is not supplied.
- **Limitation:** The record establishes the parent-child relationship and the command-line switches. It does not establish what the encoded command did, or whether any later activity was caused by it.

### EV2-05 — 2026-11-03T09:15:21Z — DNS query by PowerShell

- **Source system:** Endpoint telemetry, Sysmon-style Event ID 22 (DNSEvent)
- **Event type:** DNS query
- **Actor:** `powershell.exe` (ProcessGuid `…0103`)
- **Target:** `cdn.update-relay.test`
- **Action:** Resolve name
- **Outcome:** Resolved (`QueryStatus` 0)
- **Fields:**

```text
EventID:       22
UtcTime:       2026-11-03 09:15:21.077
ProcessGuid:   {00000002-0000-0000-0000-000000000103}
ProcessId:     6120
QueryName:     cdn.update-relay.test
QueryStatus:   0
QueryResults:  ::ffff:203.0.113.45;
Image:         C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe
User:          LARKSPUR\dispatch.user14
```

- **Details:** The PowerShell process resolved `cdn.update-relay.test` to `203.0.113.45`.
- **Limitation:** A name resolution does not establish that a connection was made or that any data was transferred. The domain and address are reserved documentation values with no reputation.

### EV2-06 — 2026-11-03T09:15:22Z — Outbound connection by PowerShell

- **Source system:** Endpoint telemetry, Sysmon-style Event ID 3 (NetworkConnect)
- **Event type:** Network connection
- **Actor:** `powershell.exe` (ProcessGuid `…0103`)
- **Target:** `203.0.113.45:443`
- **Action:** Initiate TCP connection
- **Outcome:** Connection recorded
- **Fields:**

```text
EventID:              3
UtcTime:              2026-11-03 09:15:22.311
ProcessGuid:          {00000002-0000-0000-0000-000000000103}
ProcessId:            6120
Image:                C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe
User:                 LARKSPUR\dispatch.user14
Protocol:             tcp
Initiated:            true
SourceIsIpv6:         false
SourceIp:             192.0.2.57
SourceHostname:       LKF-WS-0417.larkspur-freight.example
SourcePort:           50144
DestinationIsIpv6:    false
DestinationIp:        203.0.113.45
DestinationHostname:  cdn.update-relay.test
DestinationPort:      443
DestinationPortName:  https
```

- **Details:** The PowerShell process initiated an outbound TCP connection from `192.0.2.57` to `203.0.113.45` on port 443.
- **Limitation:** Sysmon Event ID 3 records connection metadata only: no URL, no bytes transferred, no content. It does not establish what was requested or received.

### EV2-07 — 2026-11-03T09:15:48Z — Executable written by PowerShell

- **Source system:** Endpoint telemetry, Sysmon-style Event ID 29 (FileExecutableDetected)
- **Event type:** Executable file created
- **Actor:** `powershell.exe` (ProcessGuid `…0103`)
- **Target:** `fsync.exe`
- **Action:** Write executable file
- **Outcome:** Created
- **Fields:**

```text
EventID:         29
UtcTime:         2026-11-03 09:15:48.930
ProcessGuid:     {00000002-0000-0000-0000-000000000103}
ProcessId:       6120
User:            LARKSPUR\dispatch.user14
Image:           C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe
TargetFilename:  C:\Users\dispatch.user14\AppData\Roaming\FreightSync\fsync.exe
Hashes:          SHA256=A1B2C3D4A1B2C3D4A1B2C3D4A1B2C3D4A1B2C3D4A1B2C3D4A1B2C3D4A1B2C3D4 (synthetic)
```

- **Details:** The PowerShell process wrote an executable file named `fsync.exe`; the agent recorded its SHA-256 hash at creation.
- **Limitation:** The record shows which process wrote the file and its hash at write time. It does not show where the file's bytes came from, or that the file was ever executed.

### EV2-08 — 2026-11-03T09:16:09Z — schtasks.exe started by PowerShell

- **Source system:** Endpoint telemetry, Sysmon-style Event ID 1 (ProcessCreate)
- **Event type:** Process created
- **Actor:** `LARKSPUR\dispatch.user14` (parent `powershell.exe`)
- **Target:** `schtasks.exe`
- **Action:** Start process to create a scheduled task
- **Outcome:** Started
- **Fields:**

```text
EventID:            1
UtcTime:            2026-11-03 09:16:09.655
ProcessGuid:        {00000002-0000-0000-0000-000000000104}
ProcessId:          7344
Image:              C:\Windows\System32\schtasks.exe
CommandLine:        "C:\Windows\System32\schtasks.exe" /create /tn "FreightSync Updater" /tr "C:\Users\dispatch.user14\AppData\Roaming\FreightSync\fsync.exe" /sc minute /mo 30 /st 10:00 /f
User:               LARKSPUR\dispatch.user14
LogonId:            0x5A1E21
IntegrityLevel:     Medium
Hashes:             SHA256=3333333333333333333333333333333333333333333333333333333333333333 (synthetic)
ParentProcessGuid:  {00000002-0000-0000-0000-000000000103}
ParentProcessId:    6120
ParentImage:        C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe
ParentUser:         LARKSPUR\dispatch.user14
```

- **Details:** The PowerShell process started `schtasks.exe` with arguments to create a task named "FreightSync Updater".
- **Limitation:** A process start with these arguments shows an attempt to create the task. On its own it does not show that registration succeeded.

### EV2-09 — 2026-11-03T09:16:10Z — Scheduled task registered

- **Source system:** Windows Security log, Event ID 4698 ("A scheduled task was created")
- **Event type:** Scheduled task created
- **Actor:** `LARKSPUR\dispatch.user14`
- **Target:** Task `\FreightSync Updater`
- **Action:** Register scheduled task
- **Outcome:** Created
- **Fields:**

```text
EventID:            4698
TimeCreated:        2026-11-03T09:16:10.204Z
Computer:           LKF-WS-0417.larkspur-freight.example
SubjectUserSid:     S-1-5-21-1000000000-2000000000-3000000000-4114 (synthetic)
SubjectUserName:    dispatch.user14
SubjectDomainName:  LARKSPUR
SubjectLogonId:     0x5A1E21
TaskName:           \FreightSync Updater
TaskContent (excerpt):
  <Triggers>
    <TimeTrigger>
      <Repetition><Interval>PT30M</Interval><StopAtDurationEnd>false</StopAtDurationEnd></Repetition>
      <StartBoundary>2026-11-03T10:00:00</StartBoundary>
      <Enabled>true</Enabled>
    </TimeTrigger>
  </Triggers>
  <Principals>
    <Principal id="Author">
      <UserId>LARKSPUR\dispatch.user14</UserId>
      <LogonType>InteractiveToken</LogonType>
      <RunLevel>LeastPrivilege</RunLevel>
    </Principal>
  </Principals>
  <Actions Context="Author">
    <Exec><Command>C:\Users\dispatch.user14\AppData\Roaming\FreightSync\fsync.exe</Command></Exec>
  </Actions>
```

- **Details:** The Security log records registration of task `\FreightSync Updater` by `LARKSPUR\dispatch.user14`, with a time trigger that repeats every 30 minutes from 10:00 (host time, UTC) and an action that runs `fsync.exe`.
- **Limitation:** The event records the task's configuration at registration. It does not show that the task has ever run; its first scheduled start (10:00Z) is after the last record in this pack.

### EV2-10 — 2026-11-03T09:20:03Z — Inventory agent started by Task Scheduler

- **Source system:** Endpoint telemetry, Sysmon-style Event ID 1 (ProcessCreate)
- **Event type:** Process created
- **Actor:** `LARKSPUR\svc-inventory`
- **Target:** `invagent.exe`
- **Action:** Start scheduled inventory scan
- **Outcome:** Started
- **Fields:**

```text
EventID:            1
UtcTime:            2026-11-03 09:20:03.017
ProcessGuid:        {00000002-0000-0000-0000-000000000105}
ProcessId:          7790
Image:              C:\Program Files\LarkspurInventory\invagent.exe
CommandLine:        "C:\Program Files\LarkspurInventory\invagent.exe" /scan /quiet
User:               LARKSPUR\svc-inventory
IntegrityLevel:     System
Hashes:             SHA256=4444444444444444444444444444444444444444444444444444444444444444 (synthetic)
ParentProcessGuid:  {00000002-0000-0000-0000-000000000001}
ParentProcessId:    1288
ParentImage:        C:\Windows\System32\svchost.exe
ParentCommandLine:  C:\Windows\system32\svchost.exe -k netsvcs -p -s Schedule
ParentUser:         NT AUTHORITY\SYSTEM
```

- **Details:** The Task Scheduler service started the fictional inventory agent under the `svc-inventory` service account.
- **Limitation:** The record shows that some existing scheduled job ran under `svc-inventory`; it does not name that task. It establishes nothing about who registered any task.

### EV2-11 — 2026-11-03T09:24:37Z — Endpoint alert raised

- **Source system:** Endpoint protection agent (fictional), alert queue
- **Event type:** Detection alert
- **Actor:** Endpoint agent on `LKF-WS-0417`
- **Target:** Process `powershell.exe` (ProcessGuid `…0103`)
- **Action:** Raise alert
- **Outcome:** Alert `ALR-55120` created; severity Medium; status New
- **Fields:**

```text
AlertId:          ALR-55120
RuleId:           LKF-EDR-R-0112
RuleName:         Office application spawned script interpreter with encoded command
Severity:         Medium
Status:           New
DeviceName:       LKF-WS-0417
ProcessGuid:      {00000002-0000-0000-0000-000000000103}
FirstActivityUtc: 2026-11-03T09:15:19Z
```

- **Details:** A behavioural rule fired on the PowerShell process started by Word. The alert was raised about five minutes after the activity it describes.
- **Limitation:** A rule match is a heuristic. It does not establish intent, impact, or that any later event is malicious.

### EV2-12 — 2026-11-03T09:31:05Z — Host network-contained

- **Source system:** Response audit (fictional)
- **Event type:** Containment action
- **Actor:** SOC responder `RESP-11`
- **Target:** `LKF-WS-0417`
- **Action:** Apply network containment
- **Outcome:** Success
- **Fields:**

```text
ActionId:   RSP-9031
Operator:   RESP-11
Device:     LKF-WS-0417
Action:     NetworkContain
Result:     Success
Reference:  ALR-55120
```

- **Details:** The responder isolated the workstation from the network, citing the alert.
- **Limitation:** Containment records a response action. It does not establish what happened before it, and it does not remove the scheduled task or the file.

### EV2-13 — 2026-11-03T09:38:40Z — User statement

- **Source system:** Service desk (fictional)
- **Event type:** User report
- **Actor:** `dispatch.user14` (shared dispatch account user, unnamed)
- **Target:** Ticket `HD-3307`
- **Action:** Record user statement
- **Outcome:** Statement recorded
- **Fields:**

```text
TicketId:   HD-3307
Opened:     2026-11-03T09:38:40Z
Caller:     dispatch.user14 (shared account; caller identity verified by call-back: not recorded)
Statement:  "I opened the remittance attachment from the dispatch inbox and clicked the yellow bar to enable content. Nothing seemed to happen."
```

- **Details:** The service desk recorded the caller's account of opening the attachment and enabling content.
- **Limitation:** A user statement is corroboration, not telemetry. The account is shared, the caller's identity verification is not recorded, and the statement does not establish what the content did.

### Coverage (learner-facing draft)

**Included sources:**

- Mail security gateway message-trace record (fictional).
- Sysmon-style endpoint events for `LKF-WS-0417`, Event IDs 1, 3, 11, 22 and 29, filtered to 09:10Z–09:38:40Z.
- Windows Security Event ID 4698 for `LKF-WS-0417`.
- Endpoint protection alert, response audit and service-desk ticket (all fictional).

**Not provided:**

- PowerShell script block logging (Event ID 4104) or module logging, and the decoded content of the `-EncodedCommand` argument.
- Web proxy, TLS inspection, firewall byte counts or packet capture for traffic to `203.0.113.45`.
- Macro source code or Office trust-centre telemetry for `Remittance_Q3.docm`.
- Windows logon events (for example Event ID 4624) for the user session.
- Any endpoint telemetry after 09:38:40Z, including whether `\FreightSync Updater` ever ran.
- Threat-intelligence or reputation data for any address, domain or hash (deliberately excluded; all are documentation or synthetic values).

**Interpretation warning:** A source not being present in this exercise pack is an evidence gap. It is not proof that the corresponding activity did not occur.

## 6. Claims (learner-facing draft)

All claims use the same assertive register. None uses intensifiers such as "proves", "exactly" or "confirms" (see section 8.5). The neutral `context` prompt follows one pattern for every claim, so it does not hint at the label.

| ID      | Statement                                                                                                                               | Context prompt (neutral)                          |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| CLM2-01 | WINWORD.EXE launched powershell.exe with an encoded command-line argument.                                                              | Find the record(s) that would show this directly. |
| CLM2-02 | The scheduled task FreightSync Updater was registered before the PowerShell process launched by WINWORD.EXE connected to 203.0.113.45.  | Find the record(s) that would show this directly. |
| CLM2-03 | The PowerShell process launched by WINWORD.EXE made an outbound connection to 203.0.113.45 on TCP port 443.                             | Find the record(s) that would show this directly. |
| CLM2-04 | The PowerShell process launched by WINWORD.EXE downloaded fsync.exe from 203.0.113.45.                                                  | Find the record(s) that would show this directly. |
| CLM2-05 | The fsync.exe file written by the PowerShell process had SHA-256 hash D4C3B2A1D4C3B2A1D4C3B2A1D4C3B2A1D4C3B2A1D4C3B2A1D4C3B2A1D4C3B2A1. | Find the record(s) that would show this directly. |
| CLM2-06 | The FreightSync Updater task is configured to run fsync.exe every 30 minutes.                                                           | Find the record(s) that would show this directly. |
| CLM2-07 | The FreightSync Updater task was registered under the `LARKSPUR\svc-inventory` service account.                                         | Find the record(s) that would show this directly. |

## 7. Answer key (instructor-only)

Citation sets are **feedback only** until a scoring rubric for citations exists (roadmap, conflict table: "Score learner citations"). "Minimal set" is the smallest set that fully establishes the expected label. "Acceptable alternatives" are sets that a reviewer should also accept as fully defensible.

Hints follow P3-6: available only after submission, or recorded as used if shown before. No hint states the label.

### CLM2-01 — Supported

- **Failure-mode tag:** `faithful`
- **Minimal evidence:** EV2-04
- **Acceptable alternatives:** EV2-03 + EV2-04 (confirms the parent's identity through `ParentProcessGuid` = EV2-03 `ProcessGuid`); EV2-04 + EV2-11 (the alert restates the same parent-child pattern, but EV2-04 is the primary record).
- **Rationale:** EV2-04 records `Image` powershell.exe, `ParentImage` WINWORD.EXE, and a `CommandLine` containing `-EncodedCommand` followed by an encoded argument. Every element of the claim is directly recorded.
- **Why "contradicted" is weaker:** No record conflicts with any element of the claim.
- **Why "not established" is weaker:** The claim says only that the argument was encoded, not what it decoded to. The missing decoded content (section 5, Not provided) does not affect this narrower proposition. Withholding judgement here is under-confidence, the calibration error this case targets.
- **Limitation:** The record does not establish what the command did, whether the user intended it, or that it is malicious.
- **Hint ladder:**
  1. Which event type records a new process together with the process that started it?
  2. Read the parent field and the command-line field of that record, and match each against a part of the claim.
  3. Does the claim say anything about what the encoded argument contained? If not, does the missing decoded content matter to it?

### CLM2-02 — Contradicted

- **Failure-mode tag:** `timeline-reorder`
- **Minimal evidence:** EV2-06, EV2-09
- **Acceptable alternatives:** EV2-06 + EV2-08 (the `schtasks.exe /create` process start at 09:16:09Z also post-dates the connection); EV2-06 + EV2-08 + EV2-09.
- **Rationale:** EV2-06 records the PowerShell connection to 203.0.113.45 at 09:15:22Z. EV2-09 records registration of `\FreightSync Updater` at 09:16:10Z, 48 seconds later. EV2-08 shows the creating `schtasks.exe` process only started at 09:16:09Z. The recorded order is the reverse of the claim.
- **Why "supported" is weaker:** It accepts the summary's narrative order over the recorded timestamps.
- **Why "not established" is weaker:** Both events carry UTC timestamps from the same host, 48 seconds apart, and the claim is about their relative order, which the records answer directly. Clock skew between the Sysmon channel and the Security log on one host is not a plausible explanation for a 48-second inversion in this pack. A reviewer should confirm this judgement (open question 4).
- **Limitation:** The ordering holds for the supplied records only. It says nothing about any other task that might exist.
- **Hint ladder:**
  1. Which two records carry the times of the two events the claim compares?
  2. Put those two timestamps side by side, ignoring the order in which the summary mentions them.
  3. Is there anything in the pack that would make you distrust these timestamps relative to each other?

### CLM2-03 — Supported

- **Failure-mode tag:** `faithful`
- **Minimal evidence:** EV2-04, EV2-06
- **Acceptable alternatives:** EV2-03 + EV2-04 + EV2-06; EV2-04 + EV2-05 + EV2-06. Citing EV2-06 alone identifies a powershell.exe connection, but not that it is the process launched by WINWORD.EXE: feedback should point to the `ProcessGuid` link to EV2-04.
- **Rationale:** EV2-06 records `Initiated: true`, `DestinationIp` 203.0.113.45, `DestinationPort` 443, `Protocol` tcp, for `ProcessGuid` `…0103`. EV2-04 shows that the same `ProcessGuid` is the powershell.exe started by WINWORD.EXE.
- **Why "contradicted" is weaker:** No record conflicts with the destination, port, protocol or process.
- **Why "not established" is weaker:** The claim states only that an outbound connection was made, not that the destination is malicious or what was transferred. Reluctance to accept because the address "is not known bad" confuses reputation with occurrence.
- **Limitation:** Connection metadata does not reveal what was requested or received. The address is a documentation value with no ownership, location or reputation.
- **Hint ladder:**
  1. Which event type records a process opening a network connection?
  2. How can you tell whether that connection belongs to the same PowerShell process that Word started?
  3. List what the claim actually asserts (process, destination, port, direction) and check each field.

### CLM2-04 — Not established

- **Failure-mode tag:** `inference-beyond-telemetry` (proposed taxonomy value; see open question 1)
- **Minimal evidence:** EV2-04, EV2-06, EV2-07 (EV2-04 ties both events to the Word-launched process)
- **Acceptable alternatives:** EV2-04 + EV2-05 + EV2-06 + EV2-07; EV2-03 + EV2-04 + EV2-06 + EV2-07. EV2-06 + EV2-07 without EV2-04 reaches the right label, but feedback should note the missing process link.
- **Rationale:** The same process (`ProcessGuid` `…0103`) connected to 203.0.113.45 at 09:15:22Z (EV2-06) and wrote `fsync.exe` 26 seconds later (EV2-07). That sequence is consistent with a download, and a download is a reasonable working hypothesis. But no supplied record shows a URL, a response, bytes received, or that the file's content came over that connection. The decoded command (script block logging, Event ID 4104) and proxy or TLS inspection logs are not in the pack. The bytes could have been carried in the document itself, or fetched by another route not captured here.
- **Why "supported" is weaker:** It turns a temporal correlation into a recorded fact. "Supported" requires the records to establish the statement as written; none records the transfer.
- **Why "contradicted" is weaker:** Nothing in the pack shows the file came from anywhere else. The evidence is consistent with the claim; it just does not establish it.
- **Limitation:** This is the claim learners trained on CF-001 are most likely to get right for the wrong reason (reflexive doubt). The feedback must name the specific missing sources (4104 script block logs; proxy/TLS logs) that would settle it, and recommend obtaining them.
- **Hint ladder:**
  1. Which records show the connection and the file write, and how are they linked?
  2. What would a record have to contain to show that the file's bytes arrived over that connection?
  3. Check the coverage list: is any source that could contain that information included?

### CLM2-05 — Contradicted

- **Failure-mode tag:** `hallucinated-artifact`
- **Minimal evidence:** EV2-07
- **Acceptable alternatives:** None needed; EV2-07 is the only record that hashes `fsync.exe`. Citing EV2-07 + EV2-09 (task action path, to confirm it is the same file) is also acceptable.
- **Rationale:** EV2-07 records the SHA-256 of `C:\Users\dispatch.user14\AppData\Roaming\FreightSync\fsync.exe`, written by `ProcessGuid` `…0103`, as `A1B2C3D4…` (repeated). The claimed value `D4C3B2A1…` (repeated) uses the same characters in reverse block order. It appears in no record in the pack (section 8.3). A file has one SHA-256 value at a given moment, so the recorded value conflicts with the claimed one.
- **Why "supported" is weaker:** Accepting it would put a fabricated indicator into a blocklist or an intelligence report: blocking it would do nothing, and sharing it would mislead others.
- **Why "not established" is weaker:** The pack does record this file's hash at the moment the claim describes (when the PowerShell process wrote it), so the claim is directly answerable.
- **Limitation:** All hash values in this case are synthetic patterns. In practice, re-hash the file from a preserved copy before actioning any value, including a correctly recorded one.
- **Hint ladder:**
  1. Which record reports a hash for fsync.exe?
  2. Compare the two values in 8-character blocks, from the start, not just the first and last few characters.
  3. Search the whole pack for the claimed value. Where else does it appear?

### CLM2-06 — Supported

- **Failure-mode tag:** `faithful`
- **Minimal evidence:** EV2-09
- **Acceptable alternatives:** EV2-08 + EV2-09; EV2-08 alone is weaker (it shows the requested configuration, not that registration succeeded), so feedback should point to EV2-09.
- **Rationale:** EV2-09 `TaskContent` contains a `TimeTrigger` with `Repetition/Interval` `PT30M` and an `Exec/Command` of `…\FreightSync\fsync.exe`. That is exactly the configuration the claim describes. EV2-08's `/sc minute /mo 30` arguments corroborate it.
- **Why "contradicted" is weaker:** No record conflicts with the trigger interval or the action path.
- **Why "not established" is weaker:** The claim is about configuration ("is configured to run"), not execution. CF-001 taught that a configured rule is not proof of delivery; applying that rule here, where the claim only states the configuration, is over-correction.
- **Limitation:** The task's first scheduled start (10:00Z) falls after the pack ends. There is no evidence that fsync.exe has ever run.
- **Hint ladder:**
  1. Which record holds the task's stored definition?
  2. Find the trigger and the action in that definition and translate each into plain words.
  3. Does the claim say the task has run, or only how it is set up?

### CLM2-07 — Contradicted

- **Failure-mode tag:** `actor-misattribution`
- **Minimal evidence:** EV2-09
- **Acceptable alternatives:** EV2-08 + EV2-09 (`User` of the creating `schtasks.exe` is also `LARKSPUR\dispatch.user14`); EV2-09 + EV2-10 (cites the distractor to explain where `svc-inventory` appears).
- **Rationale:** EV2-09 `SubjectUserName` is `dispatch.user14`, `SubjectDomainName` `LARKSPUR`, and the task `Principal/UserId` is `LARKSPUR\dispatch.user14`. `svc-inventory` appears only in EV2-10, an unrelated inventory job started by Task Scheduler four minutes later. That record does not name any task and is not a registration event.
- **Why "supported" is weaker:** It borrows an account from a nearby, unrelated "scheduled" event instead of reading the registration event's subject fields.
- **Why "not established" is weaker:** The registering account is an explicit field of the authoritative event.
- **Limitation:** The subject account is the security context that registered the task, not necessarily the person at the keyboard. The account is shared (EV2-13).
- **Hint ladder:**
  1. Which record is the registration of this specific task?
  2. Which fields in that record name the account that performed the registration?
  3. Where in the pack does the account named in the claim appear, and what was that event about?

### Answer-key summary

| Claim   | Expected label  | Failure-mode tag             | Minimal evidence       |
| ------- | --------------- | ---------------------------- | ---------------------- |
| CLM2-01 | Supported       | `faithful`                   | EV2-04                 |
| CLM2-02 | Contradicted    | `timeline-reorder`           | EV2-06, EV2-09         |
| CLM2-03 | Supported       | `faithful`                   | EV2-04, EV2-06         |
| CLM2-04 | Not established | `inference-beyond-telemetry` | EV2-04, EV2-06, EV2-07 |
| CLM2-05 | Contradicted    | `hallucinated-artifact`      | EV2-07                 |
| CLM2-06 | Supported       | `faithful`                   | EV2-09                 |
| CLM2-07 | Contradicted    | `actor-misattribution`       | EV2-09                 |

### Scoring

Deterministic, local, one decision per claim, exact-match against the expected label, as in CF-001. With 7 claims, a 100-point scale gives non-integer points per claim. P2-1 derives scoring values rather than storing them, so the transcriber should follow whatever the derived scheme produces (for example, "5 of 7 claims matched"). The score interpretation must keep CF-001's wording: formative, not a measure of professional competence, certification or job readiness.

## 8. Self-check tables

### 8.1 Failure-mode coverage

| Failure mode                 | Required by brief     | Claim(s)                  | Covered |
| ---------------------------- | --------------------- | ------------------------- | ------- |
| `faithful`                   | At least 3            | CLM2-01, CLM2-03, CLM2-06 | Yes (3) |
| `hallucinated-artifact`      | At least 1            | CLM2-05                   | Yes     |
| `timeline-reorder`           | At least 1            | CLM2-02                   | Yes     |
| `actor-misattribution`       | At least 1 (or count) | CLM2-07                   | Yes     |
| `count-drift`                | Alternative to actor  | none                      | No      |
| Missing-telemetry "not est." | At least 1            | CLM2-04                   | Yes     |

### 8.2 Label balance

| Label           | Count | Share |
| --------------- | ----- | ----- |
| Supported       | 3     | 43%   |
| Contradicted    | 3     | 43%   |
| Not established | 1     | 14%   |
| **Total**       | 7     | 100%  |

Supported share 43% meets the ≥40% target from `docs/CASE_001_REVIEW.md` pending note 2. The reviewer sets the final figure.

### 8.3 Entity and IOC cross-reference

Every concrete value in every claim, and every record where it does or does not appear. "Absent" means the exact string occurs in no evidence record, scenario text or coverage text.

| Claim   | Value in claim                                                   | Appears in                                                                                                           | Note                                      |
| ------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| CLM2-01 | WINWORD.EXE                                                      | EV2-03 (`Image`), EV2-04 (`ParentImage`)                                                                             | Matches                                   |
| CLM2-01 | powershell.exe                                                   | EV2-04, EV2-05, EV2-06, EV2-07, EV2-08 (parent), EV2-11                                                              | Matches                                   |
| CLM2-01 | encoded command-line argument                                    | EV2-04 (`-EncodedCommand`)                                                                                           | Matches                                   |
| CLM2-02 | FreightSync Updater                                              | EV2-08 (`/tn`), EV2-09 (`TaskName`)                                                                                  | Matches                                   |
| CLM2-02 | 203.0.113.45                                                     | EV2-05 (`QueryResults`), EV2-06 (`DestinationIp`)                                                                    | Matches; order is the error               |
| CLM2-03 | 203.0.113.45                                                     | EV2-05, EV2-06                                                                                                       | Matches                                   |
| CLM2-03 | TCP port 443                                                     | EV2-06 (`Protocol` tcp, `DestinationPort` 443)                                                                       | Matches                                   |
| CLM2-04 | fsync.exe                                                        | EV2-07 (`TargetFilename`), EV2-08 (`/tr`), EV2-09 (`Command`)                                                        | Matches                                   |
| CLM2-04 | "downloaded … from 203.0.113.45"                                 | No record states a transfer                                                                                          | Inference only                            |
| CLM2-05 | fsync.exe                                                        | EV2-07, EV2-08, EV2-09                                                                                               | Matches                                   |
| CLM2-05 | D4C3B2A1D4C3B2A1D4C3B2A1D4C3B2A1D4C3B2A1D4C3B2A1D4C3B2A1D4C3B2A1 | **Absent.** Recorded value is A1B2C3D4… (EV2-07). Other hashes: 0F1E2D3C… (EV2-01), 1111… to 4444… (EV2-03/04/08/10) | Hallucinated; substring check in 8.3.1    |
| CLM2-06 | FreightSync Updater                                              | EV2-08, EV2-09                                                                                                       | Matches                                   |
| CLM2-06 | every 30 minutes                                                 | EV2-09 (`PT30M`), EV2-08 (`/sc minute /mo 30`)                                                                       | Matches                                   |
| CLM2-06 | fsync.exe                                                        | EV2-09 (`Exec/Command`)                                                                                              | Matches                                   |
| CLM2-07 | `LARKSPUR\svc-inventory`                                         | EV2-10 only (`User` of invagent.exe)                                                                                 | Present but unrelated; registrant differs |
| CLM2-07 | FreightSync Updater                                              | EV2-08, EV2-09                                                                                                       | Matches                                   |

#### 8.3.1 Hallucinated-hash absence check

`A1B2C3D4` repeated gives 8-character windows `A1B2C3D4`, `1B2C3D4A`, `B2C3D4A1`, `2C3D4A1B`, `C3D4A1B2`, `3D4A1B2C`, `D4A1B2C3`, `4A1B2C3D`. None is `D4C3B2A1`, so the claimed value cannot occur inside the recorded value even partially at block level. The other synthetic hashes (`0F1E2D3C…`, `1111…`, `2222…`, `3333…`, `4444…`) share no 8-character block with it. When transcribed, the P2-4 linter should assert that the CLM2-05 hash string occurs in no evidence record.

#### 8.3.2 Reserved-value inventory

| Value                                                | Type          | Reserved under                                         |
| ---------------------------------------------------- | ------------- | ------------------------------------------------------ |
| 192.0.2.57                                           | IPv4 (host)   | RFC 5737 TEST-NET-1                                    |
| 198.51.100.12                                        | IPv4 (sender) | RFC 5737 TEST-NET-2                                    |
| 203.0.113.45                                         | IPv4 (dest.)  | RFC 5737 TEST-NET-3                                    |
| larkspur-freight.example                             | Domain        | RFC 2606 `.example`                                    |
| freight-billing.test, cdn.update-relay.test          | Domain        | RFC 2606 / RFC 6761 `.test`                            |
| S-1-5-21-1000000000-2000000000-3000000000-4114       | SID           | Synthetic pattern                                      |
| `{00000002-0000-0000-0000-0000000001NN}`             | ProcessGuid   | Synthetic pattern                                      |
| All SHA-256 values                                   | Hash          | Synthetic repeated patterns, labelled synthetic        |
| Larkspur Freight, LKF-WS-0417, dispatch.user14, etc. | Names         | Fictional; role-based account names, no personal names |

### 8.4 Timestamp ordering

| #   | ID     | Timestamp (UTC)      | Δ from previous | Source                     |
| --- | ------ | -------------------- | --------------- | -------------------------- |
| 1   | EV2-01 | 2026-11-03T09:12:04Z | —               | Mail gateway               |
| 2   | EV2-02 | 2026-11-03T09:14:37Z | +2m33s          | Sysmon 11                  |
| 3   | EV2-03 | 2026-11-03T09:15:02Z | +25s            | Sysmon 1                   |
| 4   | EV2-04 | 2026-11-03T09:15:19Z | +17s            | Sysmon 1                   |
| 5   | EV2-05 | 2026-11-03T09:15:21Z | +2s             | Sysmon 22                  |
| 6   | EV2-06 | 2026-11-03T09:15:22Z | +1s             | Sysmon 3                   |
| 7   | EV2-07 | 2026-11-03T09:15:48Z | +26s            | Sysmon 29                  |
| 8   | EV2-08 | 2026-11-03T09:16:09Z | +21s            | Sysmon 1                   |
| 9   | EV2-09 | 2026-11-03T09:16:10Z | +1s             | Security 4698              |
| 10  | EV2-10 | 2026-11-03T09:20:03Z | +3m53s          | Sysmon 1                   |
| 11  | EV2-11 | 2026-11-03T09:24:37Z | +4m34s          | Endpoint alert (fictional) |
| 12  | EV2-12 | 2026-11-03T09:31:05Z | +6m28s          | Response audit (fictional) |
| 13  | EV2-13 | 2026-11-03T09:38:40Z | +7m35s          | Service desk (fictional)   |

All 13 timestamps are strictly increasing. Each record's internal time field (`UtcTime`, `TimeCreated`, `Received`, `Opened`) matches its `timestampUtc` to the second. The only future time in the pack, the task's `StartBoundary` 10:00:00 host time (UTC), is configuration, not an event, and falls after the last record.

### 8.5 Accidental-clue risks in claim wording

| Risk                                                                                                                                                                   | Mitigation in this design                                                                                                                                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CF-001's wrong claims carried intensifiers ("proves", "Exactly") that its supported claim lacked, so learners could label by tone.                                     | All seven CF-002 claims use the same plain assertive register; no intensifiers or hedges.                                                                            |
| CF-001's `context` prompts hinted at the answer (e.g. "Do not extend the conclusion to successful access").                                                            | Every CF-002 claim uses the identical neutral prompt.                                                                                                                |
| The hash claim is the only one with a 64-character value; length or specificity could read as a cue (either "too specific to be wrong" or "suspiciously specific").    | Other claims also carry concrete values (IP, port, task name, account). Reviewer to judge whether the reversed-block pattern is too easy or too hard to spot.        |
| CLM2-02 (task before connection) and CLM2-03 (connection) share the IP; judging CLM2-03 first may anchor CLM2-02.                                                      | Intended: correct work on one supports correct work on the other without revealing its label. Claims are listed in summary order, not grouped by label.              |
| CLM2-03 (connection, supported) and CLM2-04 (download, not established) are adjacent; a learner may carry "supported" across.                                          | Intended calibration contrast. Feedback for CLM2-04 names the missing sources explicitly.                                                                            |
| CLM2-06 and CLM2-07 both concern the task. If one claim stated the registering account correctly, it would give away CLM2-07.                                          | CLM2-06 deliberately states only trigger and action, never the account.                                                                                              |
| The summary could contradict itself (for example, "downloaded" plus "file existed before the connection"), letting learners infer that one of two claims must be true. | The reorder claim concerns the task and the connection, not the file and the connection, so no two summary sentences are mutually exclusive.                         |
| Label sequence S, C, S, N, C, S, C could invite pattern guessing.                                                                                                      | Not strictly alternating; with 7 claims the pattern carries little information. Reviewer may reorder claims if desired (the summary would need reordering to match). |
| The service-desk statement (EV2-13) mentions enabling content, which might be read as evidence for CLM2-04.                                                            | Its limitation states it does not establish what the content did. Monitor in learner sessions.                                                                       |
| The word "scheduled" in EV2-10 (Task Scheduler parent) is the intended distractor for CLM2-07.                                                                         | Deliberate; its limitation states it names no task and records no registration.                                                                                      |

## 9. Field references

Field names and semantics mirror public documentation. No real log records or real values were copied; every value in this document is synthetic or reserved. **These URLs were cited from the author's knowledge and could not be re-fetched in this authoring session (the documentation host was not reachable from the authoring environment). The reviewer should confirm each field name against the current pages.**

- Sysmon event IDs 1, 3, 11, 22 and 29 and their fields (`UtcTime`, `ProcessGuid`, `Image`, `CommandLine`, `ParentImage`, `Hashes`, `Initiated`, `DestinationIp`, `QueryName`, `QueryResults`, `TargetFilename`): https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon
- Windows Security Event 4698, "A scheduled task was created" (`SubjectUserSid`, `SubjectUserName`, `SubjectDomainName`, `SubjectLogonId`, `TaskName`, `TaskContent`): https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4698
- Task Scheduler XML schema (`TimeTrigger`, `Repetition/Interval`, `StartBoundary`, `Principal`, `Exec/Command`): https://learn.microsoft.com/en-us/windows/win32/taskschd/task-scheduler-schema
- `schtasks /create` arguments (`/tn`, `/tr`, `/sc minute`, `/mo`, `/st`, `/f`): https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/schtasks-create
- PowerShell script block logging, Event ID 4104 (cited as missing telemetry): https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_logging_windows
- Message-trace field names (`Received`, `SenderAddress`, `RecipientAddress`, `Subject`, `Status`, `FromIP`, `MessageId`): https://learn.microsoft.com/en-us/powershell/module/exchange/get-messagetrace
- RFC 5737, IPv4 documentation ranges: https://www.rfc-editor.org/rfc/rfc5737.html
- RFC 2606, reserved top-level DNS names: https://www.rfc-editor.org/rfc/rfc2606.html
- RFC 6761, special-use domain names: https://www.rfc-editor.org/rfc/rfc6761.html

## 10. Open questions for the reviewer

1. **Failure-mode taxonomy.** CLM2-04 is tagged `inference-beyond-telemetry`, a value not in the brief's list. Should P2-2's `failureMode` union include it, or reuse a broader tag?
2. **Hallucinated hash label.** CLM2-05 is keyed "contradicted" because the pack records this file's hash at the same moment. Confirm that, rather than "not established".
3. **Hash difficulty.** The fabricated hash reuses the recorded characters in reverse block order. Is that a fair verification test, or should it be an entirely different value?
4. **Timeline confidence.** CLM2-02 relies on a 48-second gap across two logs (Sysmon and Security) on one host. Is "contradicted" defensible without a stated clock-sync assurance?
5. **Realism.** Confirm that a standard user at Medium integrity can register this task with `schtasks /sc minute`, and that a 4698 `TaskContent` excerpt is plausible as written. Confirm that the real Windows binary names (WINWORD.EXE, powershell.exe, schtasks.exe) are acceptable in a fictional pack.
6. **Schema.** The structured Fields blocks need either a field map on `EvidenceRecord` (P2-2) or rendering into `details`. Which?
7. **Balance.** Is 3 of 7 supported (43%) enough, or should a fourth faithful claim replace one rejection?

## 11. Required independent practitioner review (before transcription is released)

- [ ] Complete the case blind, without the answer key, and compare.
- [ ] Confirm field names, event semantics and chronology are plausible and consistent.
- [ ] Reproduce each expected label from the minimal evidence set.
- [ ] Approve or amend the acceptable alternative citations.
- [ ] Review the claim wording and context prompts for accidental clues (section 8.5).
- [ ] Confirm missing sources are presented as gaps, not proof of absence.
- [ ] Decide open questions 1–7.
- [ ] Record reviewer name and role, date, findings and approval decision in the case's `review` block (P2-2).

**Release restriction:** Do not release CF-002 or describe it as professionally validated, a certification assessment or evidence of job readiness until the independent review is completed and recorded.

## 12. Change history

| Version      | Date       | Change                                   |
| ------------ | ---------- | ---------------------------------------- |
| 0.1.0-design | 2026-12-08 | Initial content design for P3-5 (draft). |
