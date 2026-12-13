// SPDX-License-Identifier: CC-BY-NC-4.0
// Case content: CC BY-NC 4.0. See LICENSE-CASES.md.
import type { CasePackage } from '../types';

/**
 * Case CF-003 is entirely fictional. The scenario is a formative exercise,
 * not a representation of a real organisation or incident.
 *
 * 192.0.2.0/24 is TEST-NET-1 and 203.0.113.0/24 is TEST-NET-3 (RFC 5737),
 * reserved for documentation. Names under .example are reserved (RFC 2606 / RFC 6761).
 * The encoded command is a described placeholder only; no working command is included.
 */
export const case003 = {
  id: 'CF-003',
  version: '0.1.0',
  title: 'Encoded command, assumed intrusion',
  domain: 'Endpoint',
  skills: [
    'Process lineage',
    'Change-record correlation',
    'Telemetry-gap reasoning',
    'Lateral-movement scoping',
  ],
  difficulty: 'intermediate',
  estimatedMinutes: 30,
  status: 'draft-pending-independent-review',
  syntheticNotice:
    'All people, organisations, systems, records, and events in this case are fictional. The encoded command is described by a harmless placeholder, not reproduced. The data is constructed for training and must not be treated as real incident telemetry.',
  scenario:
    'At 09:15 UTC, an endpoint sensor on the fictional finance workstation FIN-WS-014.corp.example records an encoded PowerShell command launched by a scheduled task, followed by an outbound connection and a file write. Shortly before, the same sensor records a new member added to the local Administrators group. An analytic flags the encoded command and a prewritten triage summary escalates the activity as an intrusion. Later, IT supplies a change record and a ticket comment that explain part of the activity. The evidence pack does not include deployment-server audit logs, the full decoded script, or memory-access telemetry for a 12-minute sensor gap.',
  learningObjectives: [
    'Use process lineage (parent process, account, and logon session) to distinguish scheduled or service-driven execution from an interactive session.',
    'Correlate endpoint activity with a change record and identify which activity the record does and does not cover.',
    'Read the source fields of authentication records before attributing lateral movement to a host.',
    'Treat a sensor telemetry gap as an unknown, not as evidence that something did or did not happen.',
    'Treat an encoded command as a reason to examine its content, not as proof of malicious intent.',
  ],
  triageSummary: {
    label: 'simulated-prewritten',
    text: 'At 09:15 UTC the Task Scheduler launched an encoded PowerShell command on FIN-WS-014. The attacker created the RptClient-Updater scheduled task outside any approved change and dumped credentials from LSASS memory. The network logons to FIN-WS-015, FIN-WS-016 and FIN-WS-017 originated from FIN-WS-014, showing lateral movement to three hosts. This is hands-on-keyboard intrusion by a human attacker. Isolate all four hosts and reset all finance credentials.',
  },
  evidence: [
    {
      id: 'EVT-3001',
      timestampUtc: '2026-09-14T09:01:47Z',
      sourceSystem: 'Endpoint sensor',
      eventType: 'Process creation',
      actor: 'CORP\\svc-swdeploy',
      target: 'FIN-WS-014.corp.example (192.0.2.54)',
      action: 'Start software-deployment agent deploy-agent.exe',
      outcome: 'Started',
      details:
        'The deployment agent deploy-agent.exe started as a service with parent services.exe, running as CORP\\svc-swdeploy. The agent reports job reference PKG-RPT-4.2.1 received from DEP-SRV-02.corp.example (192.0.2.10). The sensor records the workstation address as 192.0.2.54.',
      limitation:
        'The record shows the agent starting and the job reference it reports. It does not establish who queued the job on the deployment server or whether the package content matched what was approved.',
    },
    {
      id: 'EVT-3002',
      timestampUtc: '2026-09-14T09:02:14Z',
      sourceSystem: 'Endpoint sensor',
      eventType: 'Scheduled task registration',
      actor: 'deploy-agent.exe as CORP\\svc-swdeploy',
      target: 'Scheduled task \\Corp\\RptClient-Updater',
      action: 'Register scheduled task',
      outcome: 'Registered',
      details:
        'deploy-agent.exe registered task \\Corp\\RptClient-Updater to run as SYSTEM, first at 09:15:00Z and then daily. The task action is powershell.exe -NoProfile -NonInteractive -EncodedCommand followed by a Base64 payload (synthetic placeholder of 1,412 characters; not reproduced). The sensor stores a command-line hash, CMDH-77A1.',
      limitation:
        'Registration by the deployment agent shows which process and account created the task. It does not establish what the full payload does, or that the deployment account was used only for approved work.',
    },
    {
      id: 'EVT-3003',
      timestampUtc: '2026-09-14T09:02:40Z',
      sourceSystem: 'Endpoint sensor',
      eventType: 'Local group membership change',
      actor: 'deploy-agent.exe as CORP\\svc-swdeploy',
      target: 'Local group Administrators on FIN-WS-014',
      action: 'Add member CORP\\rv-helper',
      outcome: 'Success',
      details:
        'The domain account CORP\\rv-helper was added to the local Administrators group on FIN-WS-014. The change was made through a local group-management call from deploy-agent.exe.',
      limitation:
        'The record shows the change and the process that made it. It does not establish whether the change was authorised, who owns CORP\\rv-helper, or whether the account was later used on this host.',
    },
    {
      id: 'EVT-3004',
      timestampUtc: '2026-09-14T09:15:00Z',
      sourceSystem: 'Endpoint sensor',
      eventType: 'Process creation',
      actor: 'NT AUTHORITY\\SYSTEM',
      target: 'powershell.exe (PID 6120) on FIN-WS-014',
      action: 'Start encoded PowerShell command',
      outcome: 'Started',
      details:
        'powershell.exe started with parent svchost.exe hosting the Task Scheduler service (grandparent services.exe), in the SYSTEM logon session (session 0, non-interactive). The sensor attributes the launch to task \\Corp\\RptClient-Updater. The command-line hash is CMDH-77A1, matching the action registered in EVT-3002.',
      limitation:
        'Process lineage shows how the process was launched. It does not reveal the full script content or the intent of whoever configured the task.',
    },
    {
      id: 'EVT-3005',
      timestampUtc: '2026-09-14T09:15:02Z',
      sourceSystem: 'Host PowerShell operational log',
      eventType: 'Script block logged',
      actor: 'powershell.exe (PID 6120)',
      target: 'Script block SB-4410, fragment 1 of 3',
      action: 'Record decoded script content',
      outcome: 'Fragment 1 of 3 recorded',
      details:
        'Fragment 1 contains synthetic placeholder content: a Get-Date call and a version comparison against a value requested from https://rptclient-updates.vendor.example/version. Fragments 2 and 3 are not present in the exported log.',
      limitation:
        'Only one of three fragments is available. The content of the remaining fragments, and therefore the full behaviour of the script, is unknown.',
    },
    {
      id: 'EVT-3006',
      timestampUtc: '2026-09-14T09:15:03Z',
      sourceSystem: 'Internal DNS resolver log',
      eventType: 'DNS query',
      actor: 'FIN-WS-014 (192.0.2.54)',
      target: 'rptclient-updates.vendor.example',
      action: 'Resolve A record',
      outcome: 'Resolved to 203.0.113.40',
      details:
        'The internal resolver answered a query from 192.0.2.54 for rptclient-updates.vendor.example with 203.0.113.40.',
      limitation:
        'The resolution shows which address the name pointed to. It does not establish who operates the address or what was transferred.',
    },
    {
      id: 'EVT-3007',
      timestampUtc: '2026-09-14T09:15:04Z',
      sourceSystem: 'Endpoint sensor',
      eventType: 'Network connection',
      actor: 'powershell.exe (PID 6120)',
      target: '203.0.113.40:443',
      action: 'Outbound TCP connection',
      outcome: 'Established; closed at 09:15:45Z',
      details:
        'powershell.exe opened an outbound TLS connection from 192.0.2.54 to 203.0.113.40 on port 443. The sensor records 3.9 KB sent and 286 KB received before the connection closed 41 seconds later.',
      limitation:
        'Byte counts and endpoints do not reveal content. The record does not establish that data was exfiltrated or that a malicious payload was received.',
    },
    {
      id: 'EVT-3008',
      timestampUtc: '2026-09-14T09:15:47Z',
      sourceSystem: 'Endpoint sensor',
      eventType: 'File write',
      actor: 'powershell.exe (PID 6120)',
      target: 'C:\\ProgramData\\RptClient\\rptclient-4.2.1.msi',
      action: 'Write file',
      outcome: 'Written; 286 KB',
      details:
        'powershell.exe wrote rptclient-4.2.1.msi. The sensor records a synthetic placeholder hash, FH-RPT-0421 (not a real file hash). Signature status is not evaluated in this export.',
      limitation:
        'A file write does not establish that the file was executed, or that it matches the approved package. No installer execution event is included in the pack.',
    },
    {
      id: 'EVT-3009',
      timestampUtc: '2026-09-14T09:21:10Z',
      sourceSystem: 'Endpoint sensor health',
      eventType: 'Sensor status change',
      actor: 'Sensor on FIN-WS-014',
      target: 'Telemetry pipeline',
      action: 'Enter degraded mode',
      outcome: 'Degraded',
      details:
        'The sensor reports an event-buffer overflow and enters degraded mode. Process-access and memory-read telemetry are suspended while degraded; process-creation telemetry continues.',
      limitation:
        'During the degraded period, the absence of process-access or memory-read events is not evidence that such access did not occur.',
    },
    {
      id: 'EVT-3010',
      timestampUtc: '2026-09-14T09:33:52Z',
      sourceSystem: 'Endpoint sensor health',
      eventType: 'Sensor status change',
      actor: 'Sensor on FIN-WS-014',
      target: 'Telemetry pipeline',
      action: 'Restore full telemetry',
      outcome: 'Healthy',
      details:
        'Full telemetry is restored after 12 minutes 42 seconds. The sensor reports that no buffered process-access or memory-read events were recovered for the degraded period.',
      limitation:
        'Restoration confirms the length of the gap. It does not tell us what happened during it.',
    },
    {
      id: 'EVT-3011',
      timestampUtc: '2026-09-14T09:40:31Z',
      sourceSystem: 'Domain controller security log (DC-02.corp.example)',
      eventType: 'Network logon summary',
      actor: 'CORP\\svc-swdeploy',
      target: 'FIN-WS-015, FIN-WS-016, FIN-WS-017',
      action: 'Network logon (type 3)',
      outcome: 'Three successes',
      details:
        'Three network logons by CORP\\svc-swdeploy to FIN-WS-015, FIN-WS-016 and FIN-WS-017 were recorded between 09:40:02Z and 09:40:31Z. For all three, the recorded source workstation is DEP-SRV-02 and the source address is 192.0.2.10.',
      limitation:
        'The summary covers authentication seen by DC-02 only. It does not cover other access methods, and no endpoint telemetry from FIN-WS-015 to FIN-WS-017 is included in the pack.',
    },
    {
      id: 'EVT-3012',
      timestampUtc: '2026-09-14T09:58:05Z',
      sourceSystem: 'Workstation security log (FIN-WS-014)',
      eventType: 'Logon summary',
      actor: 'Log export job',
      target: 'FIN-WS-014, 08:00:00Z to 09:58:00Z',
      action: 'Summarise interactive and remote-interactive logons',
      outcome: 'One interactive logon; no remote-interactive logons',
      details:
        'The exported summary lists one interactive logon: CORP\\m.osei unlocking the console at 08:12:40Z. No remote-interactive logons are listed for the period. Logons by CORP\\rv-helper are not listed.',
      limitation:
        'The summary covers two logon types in the locally retained log only. Audit configuration and retention were not verified, and other access methods would not appear here.',
    },
    {
      id: 'EVT-3013',
      timestampUtc: '2026-09-14T10:41:18Z',
      sourceSystem: 'IT change management',
      eventType: 'Change record retrieval',
      actor: 'SOC analyst ANALYST-11',
      target: 'Change CHG-5521',
      action: 'Retrieve approved change record',
      outcome: 'Approved change found',
      details:
        'CHG-5521 was approved at 2026-09-10T15:05Z. Scope: deploy reporting client update 4.2.1 (PKG-RPT-4.2.1) to FIN-WS-010 to FIN-WS-020 from DEP-SRV-02 using CORP\\svc-swdeploy, in the window 09:00Z to 10:30Z on 2026-09-14. The record states that the update registers scheduled task \\Corp\\RptClient-Updater, which runs an encoded PowerShell version check against rptclient-updates.vendor.example. The record does not mention any local Administrators group change or the account CORP\\rv-helper.',
      limitation:
        'The change record establishes what was authorised and planned. It does not establish that the deployed content matched the approved package, or that the deployment account was used only for this change.',
    },
    {
      id: 'EVT-3014',
      timestampUtc: '2026-09-14T10:58:44Z',
      sourceSystem: 'IT service desk',
      eventType: 'Ticket comment',
      actor: 'IT packaging engineer PKG-ENG-03',
      target: 'Ticket SD-7730',
      action: 'Comment on SOC query',
      outcome: 'Explanation provided; retrospective change to be raised',
      details:
        'The comment states: “CORP\\rv-helper is the reporting client’s service account. Version 4.2.x needs it in local Administrators, but that step was left out of CHG-5521. We will raise a retrospective change.”',
      limitation:
        'This is an unverified statement made after the activity. It does not confirm the requirement, approve the change, or show how CORP\\rv-helper has been used.',
    },
  ],
  claims: [
    {
      id: 'CLM-01',
      statement:
        'The encoded PowerShell process on FIN-WS-014 was launched by the Task Scheduler service.',
      context:
        'Check the parent process, logon session, and task attribution recorded for the PowerShell process.',
    },
    {
      id: 'CLM-02',
      statement: 'The RptClient-Updater scheduled task was created outside any approved IT change.',
      context:
        'Compare the task registration with the change record. Consider what the change record covers and what it does not.',
    },
    {
      id: 'CLM-03',
      statement: 'Credentials were dumped from LSASS memory on FIN-WS-014.',
      context:
        'Identify which records could show credential access, and whether the sensor was able to record it throughout the period.',
    },
    {
      id: 'CLM-04',
      statement:
        'The network logons to FIN-WS-015, FIN-WS-016 and FIN-WS-017 originated from FIN-WS-014.',
      context:
        'Check the recorded source workstation and source address of the logons against the address of FIN-WS-014.',
    },
    {
      id: 'CLM-05',
      statement: 'The activity on FIN-WS-014 was hands-on-keyboard intrusion by a human attacker.',
      context:
        'Consider what the process lineage, logon records, change record, and unexplained changes do and do not establish about who was operating.',
    },
  ],
  answerKey: [
    {
      claimId: 'CLM-01',
      expectedDecision: 'supported',
      evidenceIds: ['EVT-3002', 'EVT-3004'],
      rationale:
        'EVT-3004 records powershell.exe starting with parent svchost.exe hosting the Task Scheduler service, in the non-interactive SYSTEM session, attributed to task \\Corp\\RptClient-Updater. Its command-line hash CMDH-77A1 matches the action registered for that task in EVT-3002.',
      limitation:
        'The claim concerns how the process was launched. It says nothing about whether the script was benign, which needs the full script content.',
      whyAlternativesAreWeaker:
        '“Contradicted” conflicts with the recorded parent process and task attribution. “Not established” is too cautious for a launch path the sensor records directly.',
    },
    {
      claimId: 'CLM-02',
      expectedDecision: 'contradicted',
      evidenceIds: ['EVT-3001', 'EVT-3002', 'EVT-3013'],
      rationale:
        'EVT-3013 shows that CHG-5521 was approved on 2026-09-10 and explicitly names task \\Corp\\RptClient-Updater, its encoded PowerShell version check, the deployment account, and the 09:00Z to 10:30Z window. EVT-3001 and EVT-3002 show the task was registered at 09:02:14Z by the deployment agent running as CORP\\svc-swdeploy for job PKG-RPT-4.2.1, which matches that scope.',
      limitation:
        'The change record authorises a task with this name and purpose. It does not prove the deployed payload matches what was approved or that the deployment account was not misused. The local Administrators change in EVT-3003 is not covered by CHG-5521.',
      whyAlternativesAreWeaker:
        '“Supported” ignores an approved change record that names this exact task, account, and window. “Not established” is weaker because the claim that no approved change exists is directly answered by EVT-3013.',
    },
    {
      claimId: 'CLM-03',
      expectedDecision: 'not-established',
      evidenceIds: ['EVT-3004', 'EVT-3005', 'EVT-3009', 'EVT-3010'],
      rationale:
        'No record in the pack shows access to LSASS memory or any other credential store. However, EVT-3009 and EVT-3010 show that process-access and memory-read telemetry was suspended for 12 minutes 42 seconds with no events recovered, and EVT-3005 shows only one of three script fragments, so the full behaviour of the PowerShell started in EVT-3004 is unknown.',
      limitation:
        'The telemetry gap and missing script fragments mean credential access can be neither confirmed nor ruled out from this pack.',
      whyAlternativesAreWeaker:
        '“Supported” has no record behind it. “Contradicted” would treat the absence of memory-access events as proof, even though the sensor could not record such events during the gap.',
    },
    {
      claimId: 'CLM-04',
      expectedDecision: 'contradicted',
      evidenceIds: ['EVT-3001', 'EVT-3011', 'EVT-3013'],
      rationale:
        'EVT-3011 records DEP-SRV-02 (192.0.2.10) as the source workstation and source address of all three logons. EVT-3001 records FIN-WS-014 as 192.0.2.54. The logons used CORP\\svc-swdeploy against hosts inside the CHG-5521 scope (EVT-3013), which fits the deployment server pushing the same update.',
      limitation:
        'This contradicts the claim about these three logons only. Other access from FIN-WS-014 by methods DC-02 does not log is not covered, and no telemetry from the three destination hosts is included.',
      whyAlternativesAreWeaker:
        '“Supported” ignores the recorded source fields. “Not established” is weaker because the logon records explicitly name a different source host and address.',
    },
    {
      claimId: 'CLM-05',
      expectedDecision: 'not-established',
      evidenceIds: ['EVT-3002', 'EVT-3003', 'EVT-3004', 'EVT-3009', 'EVT-3012', 'EVT-3014'],
      rationale:
        'EVT-3002 and EVT-3004 show the recorded execution came from a deployment agent and the Task Scheduler in a non-interactive SYSTEM session, and EVT-3012 lists no remote-interactive logons. That fits automation, not a person at a keyboard. However, EVT-3003 records an Administrators group change that the approved change does not cover, EVT-3014 offers only an unverified retrospective explanation, and EVT-3009 shows a telemetry gap.',
      limitation:
        'Automated execution can still be configured or misused by a person, for example through the deployment server, whose audit logs are not in the pack. The claim also presupposes an intrusion that the evidence does not establish.',
      whyAlternativesAreWeaker:
        '“Supported” has no record of interactive attacker operation. “Contradicted” would require ruling out misuse of the deployment path and explaining the rv-helper change, which the pack cannot do.',
    },
  ],
  coverage: {
    includedSources: [
      'Endpoint sensor process, scheduled-task, group-membership, network, file, and sensor-health records for FIN-WS-014.',
      'Host PowerShell operational log (partial script-block content).',
      'Internal DNS resolver log.',
      'Domain controller network-logon summary.',
      'Workstation interactive and remote-interactive logon summary for FIN-WS-014.',
      'IT change record CHG-5521 and service-desk ticket comment.',
    ],
    notProvided: [
      'Deployment-server job queue and audit logs showing who queued PKG-RPT-4.2.1.',
      'Script-block fragments 2 and 3, or a copy of the deployed package for comparison.',
      'Installer execution telemetry for rptclient-4.2.1.msi.',
      'Process-access and memory-read telemetry for 09:21:10Z to 09:33:52Z.',
      'Endpoint telemetry from FIN-WS-015, FIN-WS-016 and FIN-WS-017.',
      'Activity history and ownership records for CORP\\rv-helper.',
      'Content of the TLS connection to 203.0.113.40.',
    ],
    interpretationWarning:
      'A source not being present in this exercise pack is an evidence gap. It is not proof that the corresponding activity did or did not occur in a real environment.',
  },
  scoring: {
    labelPoints: 14,
    citationPoints: 6,
    method:
      'Each claim is worth 20 points. 14 points for the expected evidence classification. 6 points for citing only records the answer key relies on; 3 points if relevant and irrelevant records are mixed; 0 if no relevant record is cited. Maximum 100. The exercise score does not grade free-form report prose.',
    interpretation:
      'This is a formative score for matching the case answer key. It is not a measure of professional competence, certification, or job readiness.',
  },
  reportGuidance: {
    referenceAssessment:
      'Most of the recorded activity on FIN-WS-014 matches approved change CHG-5521: the deployment agent registered the scheduled task, the Task Scheduler launched the encoded PowerShell in a non-interactive SYSTEM session, and the host contacted the update name listed in the change. The addition of CORP\\rv-helper to local Administrators is outside the approved change and is explained only by an unverified ticket comment. Credential access is not established, and the three logons cited by the triage came from DEP-SRV-02, not FIN-WS-014.',
    referenceConfidence:
      'High for the recorded process lineage, task registration, and logon source fields. Moderate that the task and PowerShell activity belong to CHG-5521. Low for the full script behaviour, the purpose of the rv-helper membership, and anything during the 09:21 to 09:33 sensor gap.',
    referenceNextSteps:
      'Obtain deployment-server audit logs for PKG-RPT-4.2.1 to confirm who queued the job. Retrieve the remaining script-block fragments or compare the deployed package with the approved one. Ask the change owner to confirm or reverse the rv-helper membership through the change process, and review that account’s logon activity. Check FIN-WS-015 to FIN-WS-017 for the same deployment pattern. Base any containment on these results rather than isolating hosts or resetting credentials on the triage claims alone.',
    referenceLimitations:
      'The pack does not include deployment-server audit logs, the full decoded script, installer execution, memory-access telemetry for the sensor gap, telemetry from the three destination hosts, or verification of the IT comment. Missing records do not prove that credential access or other activity did or did not occur.',
    /* eslint-disable security/detect-unsafe-regex -- these patterns only make single words optional; none nests an unbounded repeat, so matching stays linear, and report text is capped at 4,000 characters. */
    overclaimChecks: [
      {
        pattern: /(was|is|confirm\w*) (an? )?hands[- ]on[- ]keyboard/i,
        message:
          'The recorded execution ran from the Task Scheduler in a non-interactive SYSTEM session. Interactive attacker operation is not established.',
      },
      {
        pattern:
          /credentials? (were|was|have been|had been) (dumped|stolen|harvested)|\bdumped credentials/i,
        message:
          'No record shows credential access. The 09:21 to 09:33 sensor gap means it is unknown, not confirmed.',
      },
      {
        pattern:
          /lateral movement (occurred|was confirmed|is confirmed|to (three|3))|moved laterally (from|to)/i,
        message: 'EVT-3011 records DEP-SRV-02, not FIN-WS-014, as the source of the three logons.',
      },
      {
        pattern:
          /created by (the|an) attacker|attacker[- ]created|(unauthori[sz]ed|unapproved|rogue) scheduled task/i,
        message:
          'CHG-5521 names the RptClient-Updater task, and EVT-3002 shows the deployment agent registered it.',
      },
      {
        pattern: /(is|was|confirmed|entirely|fully|completely) (benign|a false positive)/i,
        message:
          'The rv-helper Administrators change is not covered by CHG-5521 and the script content is incomplete. Calling the activity benign overstates what the IT records establish.',
      },
    ],
    /* eslint-enable security/detect-unsafe-regex */
  },
  provenance: {
    construction:
      'Authored as fictional training data for CaseForge. All accounts, hostnames, systems, change and ticket references, hashes, event identifiers, and timestamps are synthetic. The encoded command is a described placeholder and no working command is included.',
    reservedAddressReferences: [
      '192.0.2.0/24 is TEST-NET-1 and 203.0.113.0/24 is TEST-NET-3, reserved for documentation by RFC 5737: https://www.rfc-editor.org/rfc/rfc5737.html',
      'Names under .example are reserved for documentation by RFC 2606 and RFC 6761: https://www.rfc-editor.org/rfc/rfc2606.html',
    ],
  },
} satisfies CasePackage;
