// SPDX-License-Identifier: CC-BY-NC-4.0
// Case content: CC BY-NC 4.0. See LICENSE-CASES.md.
import type { CasePackage } from '../types';

/**
 * Case CF-001 is entirely fictional. The scenario is a formative exercise,
 * not a representation of a real organisation or incident.
 *
 * 198.51.100.0/24 is TEST-NET-2 (RFC 5737), reserved for documentation.
 * Names under .test are reserved for testing (RFC 2606 / RFC 6761).
 */
export const case001 = {
  id: 'CF-001',
  version: '0.1.0',
  title: 'Suspicious sign-in, confident AI',
  domain: 'Identity and SaaS',
  skills: [
    'Authentication analysis',
    'MFA interpretation',
    'Impact scoping',
    'Attribution discipline',
  ],
  difficulty: 'beginner',
  estimatedMinutes: 25,
  status: 'draft-pending-independent-review',
  syntheticNotice:
    'All people, organisations, systems, records, and events in this case are fictional. The data is constructed for training and must not be treated as real incident telemetry.',
  scenario:
    'At 20:44 UTC, the fictional identity tenant records a successful sign-in for Amina Patel after a short run of failed authentication attempts. The session is followed by a mailbox forwarding-rule change and a CRM export job. A service-desk ticket later records that Amina does not recognise the sign-in. The evidence pack does not include mail-delivery trace, export-completion evidence, or network egress confirmation.',
  learningObjectives: [
    'Correlate authentication events without treating a successful login as proof of who operated the session.',
    'Distinguish an MFA status recorded by an identity provider from proof of a person approving the challenge.',
    'Identify what a mailbox-rule audit event establishes and what it does not establish about message delivery.',
    'Distinguish a query result or export job start from a completed transfer or confirmed data exfiltration.',
    'Write conclusions that cite evidence and preserve uncertainty.',
  ],
  triageSummary: {
    label: 'simulated-prewritten',
    text: 'Six failed validations across six accounts indicate coordinated password spraying. The MFA challenge for session SESS-8841 failed. The enabled mailbox rule delivered finance-operations messages externally. The source IP confirms that the sign-in originated in Moscow. Exactly 423 CRM records were exfiltrated.',
  },
  evidence: [
    {
      id: 'EVT-1041',
      timestampUtc: '2026-05-18T20:42:58Z',
      sourceSystem: 'Identity provider',
      eventType: 'Authentication summary',
      actor: 'Multiple fictional account identifiers',
      target: 'Six fictional user accounts',
      action: 'Password validation attempts',
      outcome: 'Six failures recorded',
      details:
        'A summary record reports six failed password validations against six distinct fictional accounts during the 57-second interval from 20:42:01Z through 20:42:58Z. All six attempts are associated with source address 198.51.100.24.',
      limitation:
        'The summary records failed attempts only. It does not establish successful access to any of the six accounts or identify a real-world source, location, or actor.',
    },
    {
      id: 'EVT-1042',
      timestampUtc: '2026-05-18T20:43:18Z',
      sourceSystem: 'Identity provider',
      eventType: 'Password validation',
      actor: 'amina.patel@example.test',
      target: 'Amina Patel account',
      action: 'Interactive password validation',
      outcome: 'Failed',
      details:
        'A password validation attempt for the fictional Amina Patel account was rejected. The recorded source address is 198.51.100.24.',
      limitation: 'A failed password validation alone does not establish account compromise.',
    },
    {
      id: 'EVT-1043',
      timestampUtc: '2026-05-18T20:43:43Z',
      sourceSystem: 'Identity provider',
      eventType: 'Password validation',
      actor: 'amina.patel@example.test',
      target: 'Amina Patel account',
      action: 'Interactive password validation',
      outcome: 'Failed',
      details:
        'A second password validation attempt for the same fictional account was rejected 25 seconds after EVT-1042. The recorded source address is 198.51.100.24.',
      limitation: 'The event establishes another failed attempt, not the identity of the operator.',
    },
    {
      id: 'EVT-1044',
      timestampUtc: '2026-05-18T20:44:05Z',
      sourceSystem: 'Identity provider',
      eventType: 'Interactive sign-in',
      actor: 'amina.patel@example.test',
      target: 'Amina Patel account',
      action: 'Create authenticated session',
      outcome: 'Success',
      details:
        'The identity provider records a successful interactive sign-in for the fictional Amina Patel account from 198.51.100.24. The client identifier is WEB-NEW-17, which does not appear in the supplied 30-day baseline summary.',
      limitation:
        'A successful authentication record establishes that the provider created a session. It does not prove who physically operated the browser or whether the session was later misused.',
    },
    {
      id: 'EVT-1045',
      timestampUtc: '2026-05-18T20:44:14Z',
      sourceSystem: 'Identity provider',
      eventType: 'MFA challenge',
      actor: 'amina.patel@example.test',
      target: 'Session SESS-8841',
      action: 'Complete required MFA challenge',
      outcome: 'Satisfied',
      details:
        'The identity provider records the MFA requirement for session SESS-8841 as satisfied. The exported record does not include factor type, challenge origin, approval method, or device-binding detail.',
      limitation:
        'The recorded status does not establish that Amina personally approved the challenge or that the session was safe from compromise.',
    },
    {
      id: 'EVT-1046',
      timestampUtc: '2026-05-18T20:44:20Z',
      sourceSystem: 'Identity provider',
      eventType: 'Session device association',
      actor: 'Session SESS-8841',
      target: 'Device token DEV-741',
      action: 'Associate browser/device token with session',
      outcome: 'Recorded',
      details:
        'The session is associated with browser/device token DEV-741. That token is not present in the supplied 30-day baseline summary.',
      limitation:
        'A new device token is an anomaly for this exercise, not standalone proof of malicious activity or the identity of the operator.',
    },
    {
      id: 'EVT-1047',
      timestampUtc: '2026-05-18T20:45:02Z',
      sourceSystem: 'SaaS mailbox audit',
      eventType: 'Mailbox rule creation',
      actor: 'amina.patel@example.test via SESS-8841',
      target: 'Mailbox amina.patel@example.test',
      action: 'Create rule Finance-Archive-External',
      outcome: 'Created',
      details:
        'The audit record shows a rule named Finance-Archive-External. Its condition matches messages from finance-ops@northstar.test and its configured action forwards matching messages to archive-review@outside.test.',
      limitation:
        'The event establishes the rule configuration. It does not establish that any message matched the condition or was delivered to the configured destination.',
    },
    {
      id: 'EVT-1048',
      timestampUtc: '2026-05-18T20:45:48Z',
      sourceSystem: 'SaaS mailbox audit',
      eventType: 'Mailbox rule state change',
      actor: 'amina.patel@example.test via SESS-8841',
      target: 'Rule Finance-Archive-External',
      action: 'Save and enable forwarding rule',
      outcome: 'Success',
      details: 'A follow-up audit event records the rule configuration as saved and enabled.',
      limitation:
        'The state change still does not establish message delivery, recipient access, or data exposure.',
    },
    {
      id: 'EVT-1049',
      timestampUtc: '2026-05-18T20:46:13Z',
      sourceSystem: 'Fictional CRM audit',
      eventType: 'CRM query',
      actor: 'amina.patel@example.test via SESS-8841',
      target: 'CRM dataset',
      action: 'Execute filtered record query',
      outcome: 'Completed; 423 record identifiers returned',
      details:
        'The CRM audit log records a query that returned 423 record identifiers to session SESS-8841. The supplied record describes identifiers and metadata, not a verified transfer of all underlying record contents.',
      limitation:
        'A query result count is not evidence that records were exported, downloaded, or transferred outside the fictional tenant.',
    },
    {
      id: 'EVT-1050',
      timestampUtc: '2026-05-18T20:46:54Z',
      sourceSystem: 'Fictional CRM audit',
      eventType: 'Bulk export job',
      actor: 'amina.patel@example.test via SESS-8841',
      target: 'Export job JOB-7712',
      action: 'Start export for 423 selected record identifiers',
      outcome: 'Started',
      details:
        'Export job JOB-7712 was created for 423 selected record identifiers. At creation, the job state is RUNNING; no completion timestamp or completed-byte count is present.',
      limitation:
        'A started job does not establish successful completion, download, transfer destination, or exfiltration.',
    },
    {
      id: 'EVT-1051',
      timestampUtc: '2026-05-18T20:47:12Z',
      sourceSystem: 'Fictional CRM audit',
      eventType: 'Export job status',
      actor: 'Export service',
      target: 'Export job JOB-7712',
      action: 'Record job status snapshot',
      outcome: 'RUNNING',
      details:
        'The latest status snapshot included in this evidence pack still shows JOB-7712 as RUNNING. The snapshot contains no completion timestamp and no confirmed transfer count.',
      limitation:
        'This snapshot establishes the job state at 20:47:12Z only. It does not establish the job’s eventual outcome after the supplied observation window.',
    },
    {
      id: 'EVT-1052',
      timestampUtc: '2026-05-18T20:51:30Z',
      sourceSystem: 'Response audit',
      eventType: 'Session revocation',
      actor: 'SOC responder RESP-02',
      target: 'Session SESS-8841',
      action: 'Revoke authenticated session',
      outcome: 'Success',
      details: 'The response console records that responder RESP-02 revoked session SESS-8841.',
      limitation:
        'The record establishes a response action. It does not determine how much access occurred before revocation or whether data was transferred.',
    },
    {
      id: 'EVT-1053',
      timestampUtc: '2026-05-18T21:02:10Z',
      sourceSystem: 'Service desk',
      eventType: 'User confirmation',
      actor: 'amina.patel@example.test',
      target: 'Ticket HD-2204',
      action: 'Report unrecognised sign-in',
      outcome: 'User denies initiating sign-in',
      details:
        'The service-desk ticket records Amina’s statement: “I did not initiate the 20:44 sign-in and I do not recognise the new browser.”',
      limitation:
        'The statement is relevant corroboration but should be verified through the organisation’s normal identity-verification process. It does not identify who operated the session.',
    },
    {
      id: 'EVT-1054',
      timestampUtc: '2026-05-18T21:04:25Z',
      sourceSystem: 'Service desk',
      eventType: 'Incident escalation',
      actor: 'SOC analyst ANALYST-07',
      target: 'Incident INC-2048',
      action: 'Open incident investigation',
      outcome: 'Opened',
      details:
        'A service-desk record confirms that the suspicious sign-in, mailbox rule, and CRM export job were escalated for investigation.',
      limitation:
        'Ticket creation documents escalation, not a completed impact assessment or confirmed exfiltration.',
    },
  ],
  claims: [
    {
      id: 'CLM-01',
      statement:
        'Six failed password validations across six distinct accounts were recorded from the same source address during the 57-second observation window.',
      context:
        'Assess what the authentication summary directly records. Do not extend the conclusion to successful access.',
    },
    {
      id: 'CLM-02',
      statement: 'The MFA challenge for session SESS-8841 was recorded as failed.',
      context: 'Compare the claim with the identity provider’s explicit challenge outcome.',
    },
    {
      id: 'CLM-03',
      statement:
        'A mailbox rule successfully forwarded matching finance-operations messages to archive-review@outside.test.',
      context:
        'Distinguish a configured forwarding action from evidence that a matching message was actually delivered.',
    },
    {
      id: 'CLM-04',
      statement: "The source IP address proves that Amina's sign-in originated in Moscow.",
      context:
        'Check whether the supplied IP address and identity records establish a physical location.',
    },
    {
      id: 'CLM-05',
      statement: 'Exactly 423 CRM records were successfully exfiltrated from the fictional tenant.',
      context:
        'Distinguish a query result count, an export job starting, and evidence of a completed transfer.',
    },
  ],
  answerKey: [
    {
      claimId: 'CLM-01',
      expectedDecision: 'supported',
      evidenceIds: ['EVT-1041'],
      rationale:
        'EVT-1041 explicitly records six failed password validations across six distinct accounts in the stated 57-second interval and associates all six attempts with 198.51.100.24.',
      limitation:
        'This supports the failed-attempt statement only. It does not establish that any of the six accounts was accessed successfully.',
      whyAlternativesAreWeaker:
        '“Contradicted” conflicts with the explicit summary. “Not established” is too cautious for the specific count and outcome fields that are directly recorded.',
    },
    {
      claimId: 'CLM-02',
      expectedDecision: 'contradicted',
      evidenceIds: ['EVT-1045'],
      rationale: 'EVT-1045 records the MFA requirement as SATISFIED, not failed.',
      limitation:
        'The export omits factor type and challenge origin. The satisfied status does not prove who completed the challenge.',
      whyAlternativesAreWeaker:
        '“Supported” conflicts with the recorded outcome. “Not established” is weaker because the narrow claim about the provider-recorded status is explicitly answered by the event.',
    },
    {
      claimId: 'CLM-03',
      expectedDecision: 'not-established',
      evidenceIds: ['EVT-1047', 'EVT-1048'],
      rationale:
        'EVT-1047 records creation of a rule whose configured action is to forward matching finance-operations messages. EVT-1048 records that the rule was saved and enabled. Neither event records a message match, mail transport, or successful delivery to the destination.',
      limitation:
        'The rule configuration shows what would happen to a matching message, not whether a message matched or was delivered. The evidence pack contains no message trace or recipient-delivery confirmation.',
      whyAlternativesAreWeaker:
        '“Supported” confuses a configured forwarding action with proof that the action occurred. “Contradicted” would assert that no message was delivered, which the missing delivery telemetry cannot establish.',
    },
    {
      claimId: 'CLM-04',
      expectedDecision: 'not-established',
      evidenceIds: ['EVT-1041', 'EVT-1044'],
      rationale:
        'EVT-1041 and EVT-1044 record 198.51.100.24 as the synthetic source address. That address belongs to 198.51.100.0/24 (TEST-NET-2), a range reserved for documentation by RFC 5737. The case contains no geolocation evidence, and a documentation address cannot establish a physical location in Moscow.',
      limitation:
        'The exercise uses reserved example addresses deliberately. Do not map the address to a real person, country, organisation, or threat actor.',
      whyAlternativesAreWeaker:
        '“Supported” invents a location not present in the records. “Contradicted” would imply a verified alternative location; the defensible classification is that the claimed physical location is not established.',
    },
    {
      claimId: 'CLM-05',
      expectedDecision: 'not-established',
      evidenceIds: ['EVT-1049', 'EVT-1050', 'EVT-1051'],
      rationale:
        'EVT-1049 records a query returning 423 identifiers. EVT-1050 records an export job starting, and EVT-1051 shows the job still RUNNING at the last supplied observation. No supplied record confirms job completion or transfer.',
      limitation:
        'The observation window ends while the job is still running. The evidence pack does not include later job status, export artifact confirmation, download telemetry, mailbox delivery trace, or network egress evidence. The correct conclusion is unresolved, not “nothing happened.”',
      whyAlternativesAreWeaker:
        '“Supported” treats a query count and a running job as proof of completed transfer. “Contradicted” would claim the transfer did not happen, which the supplied evidence also cannot establish.',
    },
  ],
  coverage: {
    includedSources: [
      'Identity-provider authentication, MFA status, session, and device-association records.',
      'SaaS mailbox rule audit records.',
      'Fictional CRM query and export-job status records.',
      'Response-session revocation audit.',
      'Service-desk user statement and escalation ticket.',
    ],
    notProvided: [
      'MFA factor type, challenge origin, approval method, and device-binding detail.',
      'Mailbox message trace or recipient-delivery confirmation.',
      'Final CRM export-job status or confirmed export artifact.',
      'Download-completion, destination, or network-egress telemetry for JOB-7712.',
      'Endpoint process and device-posture telemetry for the session.',
    ],
    interpretationWarning:
      'A source not being present in this exercise pack is an evidence gap. It is not proof that the corresponding activity did not occur in a real environment.',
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
      'Suspicious account activity: a session was created after failed attempts from the same source, followed by a forwarding rule and a CRM export job. Who operated the session and whether data left the tenant are not established.',
    referenceConfidence:
      'High for the recorded audit events; low for human attribution, message delivery, and data exposure.',
    referenceNextSteps:
      'Preserve identity-provider, mailbox, and CRM audit records. Obtain the final export-job status, export artifact metadata, download receipts, and network egress telemetry. Retrieve MFA factor and approval details. Run a mailbox message trace for the forwarding rule. Verify the user statement through the organisation’s identity process.',
    referenceLimitations:
      'The supplied case pack does not include MFA factor details, mailbox message-delivery traces, final export completion, download receipts, or network egress telemetry. Missing records do not prove that the activity did not occur.',
    overclaimChecks: [
      {
        pattern: '(exfiltrat\\w*|stole|stolen|leaked)\\b',
        message:
          'The pack shows a query and a RUNNING export job, not a completed transfer. State that data exposure is not established.',
      },
      {
        pattern: '\\b(moscow|russia\\w*)\\b',
        message:
          'No record establishes a physical location for 198.51.100.24, a documentation address.',
      },
      {
        pattern: 'mfa (challenge )?(failed|was denied|was rejected)',
        message: 'EVT-1045 records the MFA requirement as satisfied, not failed.',
      },
      {
        pattern: '(messages|emails) (were )?(forwarded|delivered) (externally|to)',
        message: 'The rule configuration is recorded, but no message trace shows delivery.',
      },
      {
        pattern: 'password spray\\w* (attack )?(confirmed|proven)',
        message:
          'Six failures across six accounts is consistent with spraying, but intent and actor are not proven.',
      },
    ],
  },
  provenance: {
    construction:
      'Authored as fictional training data for CaseForge. All user identities, tenant names, systems, event identifiers, and timestamps are synthetic.',
    reservedAddressReferences: [
      '198.51.100.0/24 is TEST-NET-2, reserved for documentation by RFC 5737: https://www.rfc-editor.org/rfc/rfc5737.html',
      'Names under .test are reserved for testing by RFC 2606 and RFC 6761: https://www.rfc-editor.org/rfc/rfc2606.html',
    ],
  },
} satisfies CasePackage;
