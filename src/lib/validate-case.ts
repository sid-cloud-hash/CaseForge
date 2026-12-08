import type { AnswerKey, CasePackage } from '../cases/types';

export interface CaseProblem {
  severity: 'error' | 'warning';
  rule: string;
  message: string;
}

/**
 * Target minimum share of claims whose expected label is 'supported', so learners calibrate
 * rather than default to doubt. A judgement call owned by the case reviewer
 * (docs/CASE_001_REVIEW.md, pending reviewer note 2). Soft warning for draft cases only.
 */
export const MIN_SUPPORTED_SHARE = 0.4;

/**
 * Triage sentences known not to map to a claim, reported as warnings rather than errors
 * until the reviewer decides. Each entry must cite its review note.
 */
export const unmappedTriageSentenceAllowlist: { caseId: string; sentence: string; note: string }[] =
  [
    {
      caseId: 'CF-001',
      sentence:
        'Six failed validations across six accounts indicate coordinated password spraying.',
      note: 'docs/CASE_001_REVIEW.md, pending reviewer note 1 (a): ungraded "password spraying" overclaim; reviewer decides whether to reword it or keep it.',
    },
  ];

const decisions = ['supported', 'contradicted', 'not-established'];
const rfc5737Prefixes = ['192.0.2.', '198.51.100.', '203.0.113.'];
const reservedDomain = /(?:\.(?:test|example|invalid)|(?:^|\.)example\.(?:com|net|org))$/i;
const liveAiWording = [
  /\blive (?:ai|model)\b/i,
  /\b(?:generated|produced|written) by\b/i,
  /\b(?:chatgpt|gpt-?\d|claude|gemini|copilot|llama)\b/i,
];

export function triageSentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+/).filter(Boolean);
}

function duplicates(values: string[]): string[] {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))];
}

/** Lints a case package and its answer key. An empty list means the case passes. */
export function validateCase(pkg: CasePackage, key: AnswerKey): CaseProblem[] {
  const problems: CaseProblem[] = [];
  const report = (rule: string, message: string, severity: CaseProblem['severity'] = 'error') =>
    problems.push({ severity, rule, message });

  // IDs: patterns and uniqueness.
  const evidenceIds = pkg.evidence.map((record) => record.id);
  const claimIds = pkg.claims.map((claim) => claim.id);
  if (!/^CF-\d{3}$/.test(pkg.id)) report('id-pattern', `Case ID ${pkg.id} must match CF-NNN.`);
  for (const id of evidenceIds.filter((id) => !/^EVT-\d+$/.test(id))) {
    report('id-pattern', `Evidence ID ${id} must match EVT-N.`);
  }
  for (const id of claimIds.filter((id) => !/^CLM-\d{2}$/.test(id))) {
    report('id-pattern', `Claim ID ${id} must match CLM-NN.`);
  }
  for (const id of [...duplicates(evidenceIds), ...duplicates(claimIds)]) {
    report('id-unique', `${id} is used more than once.`);
  }

  // Timestamps: explicit UTC and strictly increasing.
  let previous = -Infinity;
  for (const record of pkg.evidence) {
    const time = Date.parse(record.timestampUtc);
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(record.timestampUtc) || Number.isNaN(time)) {
      report(
        'utc-format',
        `${record.id} timestamp ${record.timestampUtc} is not YYYY-MM-DDTHH:MM:SSZ.`,
      );
      continue;
    }
    if (time <= previous)
      report('utc-order', `${record.id} is not strictly after the record before it.`);
    previous = time;
  }

  // Answer key: exactly one entry per claim, complete text, resolvable citations.
  for (const claimId of claimIds) {
    const count = key.filter((answer) => answer.claimId === claimId).length;
    if (count !== 1)
      report('answer-key-coverage', `${claimId} has ${count} answer-key entries; expected 1.`);
  }
  const knownEvidence = new Set(evidenceIds);
  for (const answer of key) {
    if (!claimIds.includes(answer.claimId)) {
      report('answer-key-coverage', `Answer-key entry ${answer.claimId} has no matching claim.`);
    }
    if (!decisions.includes(answer.expectedDecision)) {
      report('answer-text', `${answer.claimId} has an unknown expected decision.`);
    }
    for (const field of ['rationale', 'limitation', 'whyAlternativesAreWeaker'] as const) {
      if (answer[field].trim().length <= 20)
        report('answer-text', `${answer.claimId} ${field} is missing or too short.`);
    }
    if (answer.evidenceIds.length === 0)
      report('evidence-reference', `${answer.claimId} cites no evidence.`);
    const cited = [
      ...answer.evidenceIds,
      ...answer.acceptableAlternatives.flatMap((alternative) => alternative.evidenceIds),
    ];
    for (const id of cited.filter((id) => !knownEvidence.has(id))) {
      report(
        'evidence-reference',
        `${answer.claimId} cites ${id}, which is not in the evidence pack.`,
      );
    }
  }

  // Prose: evidence IDs, addresses and domains anywhere in the case. The provenance
  // references are citations of the RFCs themselves, so they are not scanned for hosts.
  const prose = JSON.stringify([{ ...pkg, provenance: pkg.provenance.construction }, key]);
  for (const id of new Set(prose.match(/\bEVT-\d+\b/g))) {
    if (!knownEvidence.has(id))
      report('evidence-mention', `${id} is mentioned but is not in the evidence pack.`);
  }
  for (const address of new Set(prose.match(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g))) {
    if (!rfc5737Prefixes.some((prefix) => address.startsWith(prefix))) {
      report('reserved-address', `${address} is outside the RFC 5737 documentation ranges.`);
    }
  }
  // (?!@) skips the local part of an email address such as amina.patel@example.test.
  for (const domain of new Set(prose.match(/\b(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*[a-z]\b(?!@)/gi))) {
    if (!reservedDomain.test(domain)) {
      report(
        'reserved-domain',
        `${domain} is not under .test, .example, .invalid or example.com/net/org.`,
      );
    }
  }

  // Simulated triage must never present itself as live or real-model output.
  for (const pattern of liveAiWording.filter((pattern) => pattern.test(pkg.triageSummary.text))) {
    report(
      'simulated-triage',
      `Triage summary wording matches ${pattern}; it must read as prewritten.`,
    );
  }

  // Training boundary: synthetic notice and evidence gaps stated, not implied.
  if (
    !pkg.syntheticNotice.toLowerCase().includes('fictional') ||
    !pkg.provenance.construction.toLowerCase().includes('synthetic')
  ) {
    report('synthetic-notice', 'The case must state that it is fictional and synthetic.');
  }
  if (
    pkg.coverage.notProvided.length === 0 ||
    !pkg.coverage.interpretationWarning.toLowerCase().includes('not proof')
  ) {
    report(
      'evidence-gaps',
      'The case must list missing sources and say that a gap is not proof of absence.',
    );
  }

  // Review: a non-draft case needs a recorded review; a released one needs an approval.
  if (
    pkg.status !== 'draft' &&
    (pkg.review.reviewers.length === 0 || pkg.review.changeHistory.length === 0)
  ) {
    report(
      'review-metadata',
      `A ${pkg.status} case needs at least one reviewer and a change-history entry.`,
    );
  }
  if (
    pkg.status === 'released' &&
    !pkg.review.reviewers.some((reviewer) => reviewer.decision === 'approved')
  ) {
    report('review-metadata', 'A released case needs an approving reviewer.');
  }

  // Claim balance: soft for drafts, so frozen draft content can still be reviewed.
  const supported = key.filter((answer) => answer.expectedDecision === 'supported').length;
  if (key.length > 0 && supported / key.length < MIN_SUPPORTED_SHARE) {
    report(
      'claim-balance',
      `${supported} of ${key.length} expected labels are 'supported'; the target is at least ${MIN_SUPPORTED_SHARE * 100}%.`,
      pkg.status === 'draft' ? 'warning' : 'error',
    );
  }

  // Every triage sentence is tested by a claim, and every claim quotes a real sentence.
  const sentences = triageSentences(pkg.triageSummary.text);
  for (const claim of pkg.claims) {
    if (claim.triageSentence !== undefined && !sentences.includes(claim.triageSentence)) {
      report('triage-mapping', `${claim.id} quotes a sentence that is not in the triage summary.`);
    }
  }
  for (const sentence of sentences) {
    if (!pkg.claims.some((claim) => claim.triageSentence === sentence)) {
      const allowed = unmappedTriageSentenceAllowlist.some(
        (entry) => entry.caseId === pkg.id && entry.sentence === sentence,
      );
      report(
        'triage-mapping',
        `No claim tests the triage sentence "${sentence}"`,
        allowed ? 'warning' : 'error',
      );
    }
  }

  return problems;
}
