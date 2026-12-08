import type { AnswerKey } from '../types';

/**
 * Instructor answer key for CF-001. Kept apart from the learner-facing case
 * content, but bundled with the app: it is inspectable by design, not secret.
 */
// acceptableAlternatives stay empty until the independent reviewer decides (CASE_001_REVIEW.md note 3).
export const case001AnswerKey = [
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
    acceptableAlternatives: [],
    failureMode: 'faithful',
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
    acceptableAlternatives: [],
    failureMode: 'outcome-inversion',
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
    acceptableAlternatives: [],
    failureMode: 'config-as-effect',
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
    acceptableAlternatives: [],
    failureMode: 'unsupported-geolocation',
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
    acceptableAlternatives: [],
    failureMode: 'overclaimed-impact',
  },
] satisfies AnswerKey;
