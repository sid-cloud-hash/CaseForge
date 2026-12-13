// SPDX-License-Identifier: CC-BY-NC-4.0
// Case content: CC BY-NC 4.0. See LICENSE-CASES.md.
import type { CasePackage } from '../types';

/**
 * Case CF-002 is entirely fictional. The scenario is a formative exercise,
 * not a representation of a real organisation, incident, or malware sample.
 *
 * 192.0.2.0/24 (TEST-NET-1), 198.51.100.0/24 (TEST-NET-2) and 203.0.113.0/24
 * (TEST-NET-3) are reserved for documentation (RFC 5737). Names under .test and
 * .example are reserved (RFC 2606 / RFC 6761). Hash values are placeholders.
 */
export const case002 = {
  id: 'CF-002',
  version: '0.1.0',
  title: 'Invoice lure, confident verdict',
  domain: 'Email and endpoint',
  skills: [
    'Mail gateway delivery analysis',
    'Endpoint process-tree correlation',
    'DNS and web proxy correlation',
    'Attribution restraint',
    'Incident scoping',
  ],
  difficulty: 'intermediate',
  estimatedMinutes: 25,
  status: 'draft-pending-independent-review',
  syntheticNotice:
    'All people, organisations, systems, domains, files, and events in this case are fictional. The data is constructed for training and must not be treated as real incident telemetry or real threat intelligence.',
  scenario:
    'At 08:12 UTC, the mail gateway of the fictional company Carrow Freight delivers an invoice-themed message with a macro-enabled document attachment to the 40-member finance distribution list. Around 20 minutes later, endpoint telemetry from workstation FIN-WS-014, used by accounts-payable clerk Daniel Okoro, records the attachment being opened, a document-editor process starting a script host, and a web request to an unfamiliar host. Three recipients report the message and a responder retracts it and isolates the workstation. The evidence pack includes endpoint telemetry for FIN-WS-014 only.',
  learningObjectives: [
    'Distinguish message delivery to mailboxes from evidence that recipients opened an attachment.',
    'Read a process tree to establish which process started which, without inferring what the child process achieved.',
    'Distinguish a recorded state change from proof of the specific user action that caused it.',
    'Correlate DNS and web proxy records to decide whether a download attempt succeeded.',
    'Refuse attribution and malware-family labels that the supplied records do not support.',
    'Scope an incident to what the evidence covers and name the gaps explicitly.',
  ],
  triageSummary: {
    label: 'simulated-prewritten',
    text: 'The invoice message was delivered to 40 finance mailboxes. The sender domain billing-notice.example is a known APT domain. Daniel Okoro clicked Enable Content on the attachment, and the macro made the document editor spawn a script-host process on FIN-WS-014. The script host downloaded the ransomware second stage from cdn-sync.example. All 40 recipients were compromised and the whole finance team must be treated as infected.',
  },
  evidence: [
    {
      id: 'EVT-2001',
      timestampUtc: '2026-09-15T08:12:05Z',
      sourceSystem: 'Mail gateway',
      eventType: 'Inbound message delivery',
      actor: 'accounts@billing-notice.example',
      target: 'finance-all@carrow.test (40 recipients)',
      action: 'Accept and deliver message MSG-55120',
      outcome: 'Delivered to 40 of 40 recipient mailboxes',
      details:
        'Subject: "Overdue invoice 88213 – payment hold". Connecting host 203.0.113.45. SPF result: pass for billing-notice.example. One attachment, Invoice_88213.docm (macro-enabled document format, 48 KB, hash synthetic-sha256-cf002-invoice-docm). Attachment scan verdict: no detection.',
      limitation:
        'Delivery establishes that the message reached the mailboxes. It does not establish that any recipient read it or opened the attachment. An SPF pass shows the domain authorised the sending host, not that the sender is legitimate; a "no detection" scan verdict is not proof the attachment is benign.',
    },
    {
      id: 'EVT-2002',
      timestampUtc: '2026-09-15T08:12:06Z',
      sourceSystem: 'Mail gateway',
      eventType: 'Sender history lookup',
      actor: 'Mail gateway',
      target: 'Domain billing-notice.example',
      action: 'Compare sender domain against 90-day tenant message history',
      outcome: 'First seen',
      details:
        'No inbound or outbound messages involving billing-notice.example appear in the fictional tenant’s 90-day message history. The exported record contains no threat-intelligence match, reputation, registration, or attribution fields.',
      limitation:
        'First-seen status is an anomaly relative to this tenant’s history only. It does not establish who operates the domain, its reputation elsewhere, or any link to a threat group.',
    },
    {
      id: 'EVT-2003',
      timestampUtc: '2026-09-15T08:29:44Z',
      sourceSystem: 'SaaS mailbox audit',
      eventType: 'Message read',
      actor: 'daniel.okoro@carrow.test',
      target: 'Message MSG-55120',
      action: 'Mark message as read',
      outcome: 'Read flag set',
      details:
        'The mailbox audit records that MSG-55120 in Daniel Okoro’s mailbox was marked as read from the desktop mail client on FIN-WS-014.',
      limitation:
        'A read flag can be set by opening or previewing a message. It does not establish that the attachment was opened.',
    },
    {
      id: 'EVT-2004',
      timestampUtc: '2026-09-15T08:31:40Z',
      sourceSystem: 'Endpoint telemetry (FIN-WS-014)',
      eventType: 'File creation',
      actor: 'mailclient.exe (PID 4410, user CARROW\\daniel.okoro)',
      target:
        'C:\\Users\\daniel.okoro\\AppData\\Local\\MailClient\\AttachCache\\Invoice_88213.docm',
      action: 'Write attachment to local cache',
      outcome: 'Created',
      details:
        'The mail client wrote Invoice_88213.docm to its attachment cache. The recorded file hash, synthetic-sha256-cf002-invoice-docm, matches the attachment in EVT-2001.',
      limitation:
        'Writing the attachment to disk does not establish that it was opened or that any embedded content ran.',
    },
    {
      id: 'EVT-2005',
      timestampUtc: '2026-09-15T08:31:52Z',
      sourceSystem: 'Endpoint telemetry (FIN-WS-014)',
      eventType: 'Process start',
      actor: 'mailclient.exe (PID 4410)',
      target: 'docedit.exe (PID 6120)',
      action: 'Start document editor',
      outcome: 'Started',
      details:
        'Command line: docedit.exe /open "C:\\Users\\daniel.okoro\\AppData\\Local\\MailClient\\AttachCache\\Invoice_88213.docm". User context: CARROW\\daniel.okoro.',
      limitation:
        'The process start establishes that the document editor was launched to open the attachment. It does not establish that active content in the document ran.',
    },
    {
      id: 'EVT-2006',
      timestampUtc: '2026-09-15T08:31:54Z',
      sourceSystem: 'Document editor security log (via endpoint telemetry)',
      eventType: 'Active content state',
      actor: 'docedit.exe (PID 6120)',
      target: 'Invoice_88213.docm',
      action: 'Open document in restricted view',
      outcome: 'Active content disabled',
      details:
        'The editor opened the document in restricted view with active content disabled, pending a decision. The record shows the editor’s policy permits active content to be enabled for this document type.',
      limitation:
        'The record shows the initial state only. It does not record any later decision or who would make it.',
    },
    {
      id: 'EVT-2007',
      timestampUtc: '2026-09-15T08:32:31Z',
      sourceSystem: 'Document editor security log (via endpoint telemetry)',
      eventType: 'Active content state',
      actor: 'docedit.exe (PID 6120)',
      target: 'Invoice_88213.docm',
      action: 'Change active content state',
      outcome: 'Active content enabled',
      details:
        'Active content for Invoice_88213.docm changed from disabled to enabled. The trigger field (for example, message-bar action, trusted-location rule, or policy override) is not populated in this export.',
      limitation:
        'The record establishes the state change, not the mechanism. It does not show whether a person clicked a prompt or which person did so.',
    },
    {
      id: 'EVT-2008',
      timestampUtc: '2026-09-15T08:32:32Z',
      sourceSystem: 'Endpoint telemetry (FIN-WS-014)',
      eventType: 'File creation',
      actor: 'docedit.exe (PID 6120)',
      target: 'C:\\Users\\daniel.okoro\\AppData\\Local\\Temp\\inv-88213.js',
      action: 'Write script file',
      outcome: 'Created',
      details:
        'The document editor wrote a 3 KB script file, inv-88213.js (hash synthetic-sha256-cf002-script-js). The script content is not included in the evidence pack.',
      limitation:
        'The record establishes that the file was written. Without the script content, its purpose and behaviour cannot be determined from this record.',
    },
    {
      id: 'EVT-2009',
      timestampUtc: '2026-09-15T08:32:33Z',
      sourceSystem: 'Endpoint telemetry (FIN-WS-014)',
      eventType: 'Process start',
      actor: 'docedit.exe (PID 6120)',
      target: 'scripthost.exe (PID 7344)',
      action: 'Start script host',
      outcome: 'Started',
      details:
        'Parent process: docedit.exe (PID 6120). Command line: scripthost.exe /run "C:\\Users\\daniel.okoro\\AppData\\Local\\Temp\\inv-88213.js". User context: CARROW\\daniel.okoro.',
      limitation:
        'The record establishes the parent–child relationship and command line. It does not establish what the script did after starting or whether it succeeded.',
    },
    {
      id: 'EVT-2010',
      timestampUtc: '2026-09-15T08:32:35Z',
      sourceSystem: 'Internal DNS resolver',
      eventType: 'DNS query',
      actor: 'FIN-WS-014 (192.0.2.114)',
      target: 'cdn-sync.example',
      action: 'Resolve A record',
      outcome: 'NOERROR; 198.51.100.77',
      details:
        'The workstation queried cdn-sync.example and received the answer 198.51.100.77. The resolver log does not record which process made the query.',
      limitation:
        'A successful name resolution does not establish that a connection was made or that any content was transferred.',
    },
    {
      id: 'EVT-2011',
      timestampUtc: '2026-09-15T08:32:36Z',
      sourceSystem: 'Web proxy',
      eventType: 'HTTP request',
      actor: 'FIN-WS-014 (192.0.2.114), user agent "ScriptHost/2.1"',
      target: 'http://cdn-sync.example/inv/stage2.bin',
      action: 'GET request',
      outcome: 'Blocked by policy; HTTP 403 returned by proxy',
      details:
        'Policy rule: "Block uncategorised newly observed hosts". No connection was made to the origin. Bytes received from origin: 0. Bytes sent to client: 1,204 (proxy block page).',
      limitation:
        'The proxy record covers traffic that passed through the proxy. It does not establish whether the workstation attempted any other network path, and it does not describe what stage2.bin would have contained.',
    },
    {
      id: 'EVT-2012',
      timestampUtc: '2026-09-15T08:32:39Z',
      sourceSystem: 'Endpoint telemetry (FIN-WS-014)',
      eventType: 'Process end',
      actor: 'scripthost.exe (PID 7344)',
      target: 'scripthost.exe (PID 7344)',
      action: 'Process exit',
      outcome: 'Exited with code 1',
      details:
        'The script host exited six seconds after starting. Between start and exit, the endpoint telemetry records no file creations and no child processes for PID 7344.',
      limitation:
        'The meaning of exit code 1 is not documented in the record. The statement about file and process activity is limited to what the endpoint sensor recorded for this process.',
    },
    {
      id: 'EVT-2013',
      timestampUtc: '2026-09-15T08:41:10Z',
      sourceSystem: 'Mail gateway',
      eventType: 'User-reported message',
      actor: 'Three recipients of finance-all@carrow.test',
      target: 'Message MSG-55120',
      action: 'Report message as suspicious',
      outcome: 'Three reports recorded',
      details:
        'Three recipients (not including Daniel Okoro) used the report button to flag MSG-55120 as suspicious between 08:36Z and 08:41Z.',
      limitation:
        'Reporting a message shows those recipients noticed it. It does not establish whether they, or any other recipient, opened the attachment before or after reporting.',
    },
    {
      id: 'EVT-2014',
      timestampUtc: '2026-09-15T08:58:20Z',
      sourceSystem: 'Mail gateway',
      eventType: 'Post-delivery retraction',
      actor: 'SOC responder RESP-04',
      target: 'Message MSG-55120',
      action: 'Remove message from recipient mailboxes',
      outcome: 'Removed from 40 of 40 mailboxes',
      details:
        'The gateway reports that MSG-55120 was found and removed in all 40 recipient mailboxes. The retraction record contains no per-recipient read, open, or attachment-access status.',
      limitation:
        'Retraction prevents further access from the mailbox. It does not establish which recipients opened the message or attachment before removal.',
    },
    {
      id: 'EVT-2015',
      timestampUtc: '2026-09-15T09:04:05Z',
      sourceSystem: 'Response audit',
      eventType: 'Host isolation',
      actor: 'SOC responder RESP-04',
      target: 'FIN-WS-014',
      action: 'Isolate workstation from the network',
      outcome: 'Success',
      details:
        'The endpoint console records that FIN-WS-014 was isolated, with management connectivity retained, and incident INC-3107 was opened.',
      limitation:
        'Isolation is a containment action. It does not establish what happened on the workstation before isolation or whether other hosts are affected.',
    },
  ],
  claims: [
    {
      id: 'CLM-01',
      statement: 'Message MSG-55120 was delivered to 40 recipient mailboxes.',
      context:
        'Assess what the mail gateway records about delivery. Do not extend the conclusion to opening.',
    },
    {
      id: 'CLM-02',
      statement: 'The sender domain billing-notice.example is a known APT domain.',
      context:
        'Check whether any supplied record contains threat-intelligence, reputation, or attribution information about the domain.',
    },
    {
      id: 'CLM-03',
      statement: 'Daniel Okoro clicked Enable Content on Invoice_88213.docm.',
      context:
        'Distinguish a recorded change in active-content state from proof of the specific action, and the specific person, that caused it.',
    },
    {
      id: 'CLM-04',
      statement:
        'The document-editor process that opened Invoice_88213.docm on FIN-WS-014 started a script-host child process.',
      context: 'Use the endpoint process records to check the parent–child relationship.',
    },
    {
      id: 'CLM-05',
      statement:
        'The script host retrieved the second-stage file stage2.bin from cdn-sync.example.',
      context:
        'Correlate the DNS, proxy, and endpoint records to decide whether content was actually returned to the workstation.',
    },
    {
      id: 'CLM-06',
      statement: 'All 40 recipients of MSG-55120 were compromised.',
      context:
        'Compare the scope of the claim with the scope of the supplied evidence, including which hosts have endpoint telemetry in this pack.',
    },
  ],
  answerKey: [
    {
      claimId: 'CLM-01',
      expectedDecision: 'supported',
      evidenceIds: ['EVT-2001', 'EVT-2014'],
      rationale:
        'EVT-2001 records MSG-55120 as delivered to 40 of 40 recipient mailboxes. EVT-2014 independently records the same message being found and removed in all 40 mailboxes, which is consistent with 40 deliveries.',
      limitation:
        'Delivery is not opening. Neither record establishes that any recipient read the message or opened the attachment.',
      whyAlternativesAreWeaker:
        '“Contradicted” conflicts with the explicit delivery count. “Not established” is too cautious: the gateway directly records the outcome the claim describes.',
    },
    {
      claimId: 'CLM-02',
      expectedDecision: 'not-established',
      evidenceIds: ['EVT-2001', 'EVT-2002'],
      rationale:
        'EVT-2001 records the sender domain and EVT-2002 records it as first seen in the tenant’s 90-day history. Neither record contains threat-intelligence, reputation, or attribution data. A domain being new to this tenant is an anomaly, not evidence of who operates it.',
      limitation:
        'The domain is under .example, which is reserved for documentation; it cannot be mapped to any real operator. The pack contains no threat-intelligence source, so the claim cannot be assessed beyond that.',
      whyAlternativesAreWeaker:
        '“Supported” invents an attribution that no record contains. “Contradicted” would require evidence that the domain is not associated with such activity, which the pack also does not provide.',
    },
    {
      claimId: 'CLM-03',
      expectedDecision: 'not-established',
      evidenceIds: ['EVT-2006', 'EVT-2007'],
      rationale:
        'EVT-2006 records the document opening with active content disabled. EVT-2007 records active content becoming enabled 37 seconds later, but its trigger field is empty. The records establish that the state changed; they do not establish that a person clicked a prompt, or that the person was Daniel Okoro.',
      limitation:
        'A user click is a plausible inference, but a trusted-location rule, policy override, or other mechanism would produce the same state change in this export. Interviewing the user and reviewing editor trust settings could resolve it.',
      whyAlternativesAreWeaker:
        '“Supported” treats a likely inference as a recorded fact. “Contradicted” is wrong because active content was in fact enabled; nothing in the pack shows that a click did not happen.',
    },
    {
      claimId: 'CLM-04',
      expectedDecision: 'supported',
      evidenceIds: ['EVT-2005', 'EVT-2008', 'EVT-2009'],
      rationale:
        'EVT-2005 records docedit.exe (PID 6120) starting with Invoice_88213.docm on its command line. EVT-2009 records scripthost.exe (PID 7344) starting with parent PID 6120. EVT-2008 shows the same editor process writing the script file the child process runs.',
      limitation:
        'The process tree shows that a child process started. It does not establish what the script did, and the script content is not in the pack.',
      whyAlternativesAreWeaker:
        '“Contradicted” conflicts with the recorded parent–child relationship. “Not established” is too cautious: the parent process ID and command lines directly establish the claim as written.',
    },
    {
      claimId: 'CLM-05',
      expectedDecision: 'contradicted',
      evidenceIds: ['EVT-2011', 'EVT-2012'],
      rationale:
        'EVT-2011 records the request for http://cdn-sync.example/inv/stage2.bin as blocked by the proxy, with no origin connection and 0 bytes received from the origin; the client received only the proxy block page. EVT-2012 records the script host exiting three seconds later with no file creations or child processes recorded. The supplied evidence conflicts with a successful retrieval.',
      limitation:
        'The proxy only sees proxied traffic, and the pack contains no firewall or direct-egress records. Another retrieval path cannot be fully excluded, but nothing in the pack indicates one, and the recorded attempt failed.',
      whyAlternativesAreWeaker:
        '“Supported” ignores the explicit block and zero-byte origin transfer. “Not established” understates the evidence: the specific request the claim relies on is recorded as failed. The DNS answer in EVT-2010 shows only name resolution, not transfer.',
    },
    {
      claimId: 'CLM-06',
      expectedDecision: 'not-established',
      evidenceIds: ['EVT-2001', 'EVT-2013', 'EVT-2014'],
      rationale:
        'EVT-2001 and EVT-2014 establish delivery to, and removal from, 40 mailboxes, but contain no per-recipient open or attachment-access status. EVT-2013 shows three recipients reported the message, which says nothing either way about compromise. Endpoint telemetry is supplied for FIN-WS-014 only, so no record addresses the other 39 recipients’ devices.',
      limitation:
        'Missing endpoint telemetry for the other recipients is an evidence gap, not proof that their devices are clean. Even on FIN-WS-014 the supplied records do not establish a compromise beyond the execution attempt.',
      whyAlternativesAreWeaker:
        '“Supported” extends one workstation’s activity to 39 devices with no supporting records. “Contradicted” would require evidence that the other recipients were not affected, which the pack does not contain.',
    },
  ],
  coverage: {
    includedSources: [
      'Mail gateway delivery, sender-history, user-report, and retraction records.',
      'SaaS mailbox audit read event for Daniel Okoro’s mailbox.',
      'Endpoint process and file telemetry for FIN-WS-014 only, including forwarded document-editor security log entries.',
      'Internal DNS resolver and web proxy records for FIN-WS-014.',
      'Response audit for host isolation.',
    ],
    notProvided: [
      'Threat-intelligence, reputation, or domain-registration data for billing-notice.example or cdn-sync.example.',
      'Contents of Invoice_88213.docm, inv-88213.js, or stage2.bin, and any sandbox or malware analysis.',
      'The trigger or user interaction behind the active-content state change, and document-editor trust settings.',
      'Firewall or direct-egress records that would show network paths bypassing the proxy.',
      'Endpoint telemetry and mailbox audit data for the other 39 recipients.',
    ],
    interpretationWarning:
      'A source not being present in this exercise pack is an evidence gap. Missing records are not proof that the corresponding activity did not occur in a real environment.',
  },
  scoring: {
    labelPoints: 12,
    citationPoints: 4,
    method:
      'For each of the six claims: 12 points for the expected classification; 4 citation points when you cite only records relevant to that claim; 2 points (half, rounded down) if relevant and irrelevant records are mixed; zero citation points if no relevant record is cited. The maximum score is 96 (6 × 16). The exercise score does not grade free-form report prose.',
    interpretation:
      'This is a formative score for matching the case answer key. It is not a measure of professional competence, certification, or job readiness.',
  },
  reportGuidance: {
    referenceAssessment:
      'A macro-enabled invoice attachment (MSG-55120) was delivered to 40 finance mailboxes (EVT-2001). On FIN-WS-014, the attachment was opened in the document editor (EVT-2005), active content changed to enabled (EVT-2007), and the editor wrote a script file and started a script-host child process (EVT-2008, EVT-2009). That process attempted to fetch stage2.bin from cdn-sync.example; the proxy blocked the request and no content was received from the origin (EVT-2010, EVT-2011). The activity is consistent with a malicious-document execution attempt on one workstation. The supplied evidence does not establish a successful second-stage download, any malware family, attribution of the sender domain, or compromise of other recipients.',
    referenceConfidence:
      'High confidence in the recorded facts: delivery to 40 mailboxes, the process tree on FIN-WS-014, and the blocked proxy request. Low confidence in anything beyond them: how active content was enabled, what the script was intended to do, whether another network path was tried, and the state of the other 39 recipients’ devices.',
    referenceNextSteps:
      'Keep FIN-WS-014 isolated. Preserve and analyse Invoice_88213.docm and inv-88213.js in a controlled environment. Review firewall and direct-egress records for FIN-WS-014 around 08:32Z. Review document-editor trust settings and speak with Daniel Okoro to establish how active content was enabled. Check endpoint telemetry and mailbox audit data for the other 39 recipients for the attachment hash or the cdn-sync.example lookup. Block the sender and download domains pending review.',
    referenceLimitations:
      'Endpoint telemetry covers FIN-WS-014 only. The pack contains no file contents, sandbox results, threat intelligence, firewall records, or active-content trigger detail. The documentation domains and addresses cannot be mapped to any real operator or location. Absence of records for other hosts is an evidence gap, not evidence that they are unaffected.',
    /* eslint-disable security/detect-unsafe-regex -- these patterns only make single words optional; none nests an unbounded repeat, so matching stays linear, and report text is capped at 4,000 characters. */
    overclaimChecks: [
      {
        pattern:
          /(deployed|executed|ran|installed|downloaded|retrieved)\s+(the\s+|a\s+)?ransomware|ransomware\s+(was\s+|has\s+been\s+)?(deployed|executed|ran|installed|downloaded|retrieved)/i,
        message:
          'No record identifies ransomware or any malware family, and the only recorded download attempt was blocked (EVT-2011).',
      },
      {
        pattern:
          /\b(is|was)\s+(a\s+)?known\s+APT|attributed\s+to\s+(an?\s+)?(APT|threat\s+(actor|group))/i,
        message:
          'No supplied record contains threat-intelligence or attribution data. First-seen status (EVT-2002) is a tenant anomaly, not attribution.',
      },
      {
        pattern: /(clicked|selected|pressed)\s+(on\s+)?["“']?enable\s+(content|editing|macros)/i,
        message:
          'EVT-2007 records that active content was enabled but not what triggered it. If you are asserting a user click, the evidence does not establish it.',
      },
      {
        pattern:
          /(payload|second[- ]stage|stage2\.bin)\s+(was\s+|has\s+been\s+)?(successfully\s+)?(downloaded|retrieved|executed|delivered)/i,
        message:
          'The proxy blocked the request for stage2.bin and received 0 bytes from the origin (EVT-2011).',
      },
      {
        pattern:
          /all\s+(40|forty)\s+(recipients|users|mailboxes|hosts|workstations|devices)\s+(were|are|have\s+been)\s+(compromised|infected)/i,
        message:
          'Endpoint telemetry covers FIN-WS-014 only. Delivery to 40 mailboxes does not establish that 40 devices were compromised.',
      },
    ],
    /* eslint-enable security/detect-unsafe-regex */
  },
  provenance: {
    construction:
      'Authored as synthetic training data for CaseForge. All user identities, organisations, domains, host names, file names, process identifiers, hash placeholders, event identifiers, and timestamps are fictional. Process names such as docedit.exe and scripthost.exe are invented and do not represent real products.',
    reservedAddressReferences: [
      '192.0.2.0/24 (TEST-NET-1), 198.51.100.0/24 (TEST-NET-2), and 203.0.113.0/24 (TEST-NET-3) are reserved for documentation by RFC 5737: https://www.rfc-editor.org/rfc/rfc5737.html',
      'Names under .test and .example are reserved by RFC 2606 and RFC 6761: https://www.rfc-editor.org/rfc/rfc2606.html',
    ],
  },
} satisfies CasePackage;
