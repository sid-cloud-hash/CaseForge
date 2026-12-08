import { describe, expect, it } from 'vitest';
import type { AnswerKey, CasePackage } from '../cases/types';
import { validateCase } from './validate-case';

const longText = 'Synthetic fixture text that is long enough to pass.';

function fixture(): { pkg: CasePackage; key: AnswerKey } {
  return structuredClone({
    pkg: {
      id: 'CF-900',
      version: '0.0.1',
      title: 'Linter fixture',
      difficulty: 'beginner',
      estimatedMinutes: 5,
      status: 'draft',
      review: {
        authoredOn: '2026-01-01',
        reviewers: [],
        changeHistory: [{ version: '0.0.1', date: '2026-01-01', summary: 'Fixture.' }],
      },
      syntheticNotice: 'Fictional fixture.',
      scenario: 'A fixture scenario.',
      learningObjectives: [],
      triageSummary: {
        label: 'simulated-prewritten',
        text: 'User a.b@example.test signed in from 192.0.2.10. The session was revoked.',
      },
      evidence: [
        {
          id: 'EVT-1',
          timestampUtc: '2026-01-01T00:00:00Z',
          sourceSystem: 'Identity provider',
          eventType: 'Sign-in',
          actor: 'a.b@example.test',
          target: 'portal.example.com',
          action: 'Sign in',
          outcome: 'Success',
          details: 'Source 198.51.100.7.',
          limitation: 'Does not identify the operator.',
        },
        {
          id: 'EVT-2',
          timestampUtc: '2026-01-01T00:01:00Z',
          sourceSystem: 'Response audit',
          eventType: 'Session revocation',
          actor: 'Responder',
          target: 'Session',
          action: 'Revoke',
          outcome: 'Success',
          details: 'Revoked.',
          limitation: 'Response action only.',
        },
      ],
      claims: [
        {
          id: 'CLM-01',
          statement: 'A',
          context: 'a',
          triageSentence: 'User a.b@example.test signed in from 192.0.2.10.',
        },
        { id: 'CLM-02', statement: 'B', context: 'b', triageSentence: 'The session was revoked.' },
      ],
      coverage: {
        includedSources: ['Identity provider'],
        notProvided: ['Endpoint telemetry'],
        interpretationWarning: 'A gap is not proof that nothing happened.',
      },
      scoring: { pointsPerClaim: 50, method: 'Exact match.', interpretation: 'Formative.' },
      provenance: {
        construction: 'Synthetic fixture.',
        reservedAddressReferences: ['RFC 5737: https://www.rfc-editor.org/rfc/rfc5737.html'],
      },
    },
    key: ['CLM-01', 'CLM-02'].map((claimId, index) => ({
      claimId,
      expectedDecision: 'supported',
      evidenceIds: [`EVT-${index + 1}`],
      rationale: `${longText} See EVT-1.`,
      limitation: longText,
      whyAlternativesAreWeaker: longText,
      acceptableAlternatives: [],
    })),
  } satisfies { pkg: CasePackage; key: AnswerKey });
}

type Fixture = ReturnType<typeof fixture>;

const violations: [string, string, (f: Fixture) => void][] = [
  ['id-pattern', 'a malformed case ID', (f) => void (f.pkg.id = 'CASE-1')],
  ['id-pattern', 'a malformed evidence ID', (f) => void (f.pkg.evidence[1]!.id = 'E-2')],
  ['id-pattern', 'a malformed claim ID', (f) => void (f.pkg.claims[1]!.id = 'CLAIM-2')],
  ['id-unique', 'a duplicate evidence ID', (f) => void (f.pkg.evidence[1]!.id = 'EVT-1')],
  [
    'utc-format',
    'a timestamp without Z',
    (f) => void (f.pkg.evidence[1]!.timestampUtc = '2026-01-01T00:01:00'),
  ],
  [
    'utc-order',
    'out-of-order timestamps',
    (f) => void (f.pkg.evidence[1]!.timestampUtc = '2025-12-31T23:59:59Z'),
  ],
  ['answer-key-coverage', 'a claim with no answer', (f) => void f.key.pop()],
  ['answer-key-coverage', 'a claim answered twice', (f) => void f.key.push({ ...f.key[0]! })],
  [
    'answer-key-coverage',
    'an answer for an unknown claim',
    (f) => void (f.key[1]!.claimId = 'CLM-09'),
  ],
  ['answer-text', 'a missing rationale', (f) => void (f.key[0]!.rationale = 'Too short.')],
  ['evidence-reference', 'an answer citing no evidence', (f) => void (f.key[0]!.evidenceIds = [])],
  ['evidence-reference', 'an unknown citation', (f) => void (f.key[0]!.evidenceIds = ['EVT-404'])],
  [
    'evidence-reference',
    'an unknown alternative citation',
    (f) =>
      void f.key[0]!.acceptableAlternatives.push({
        decision: 'not-established',
        evidenceIds: ['EVT-405'],
        condition: 'Fixture.',
      }),
  ],
  [
    'evidence-mention',
    'an unknown EVT ID in a limitation',
    (f) => void (f.key[0]!.limitation = `${longText} EVT-77`),
  ],
  [
    'reserved-address',
    'a non-documentation IPv4 address',
    (f) => void (f.pkg.evidence[0]!.details = 'Source 8.8.8.8.'),
  ],
  [
    'reserved-domain',
    'a real-looking domain',
    (f) => void (f.pkg.evidence[0]!.target = 'portal.contoso.com'),
  ],
  [
    'reserved-domain',
    'a real-looking email domain',
    (f) => void (f.pkg.evidence[0]!.actor = 'a.b@corp.io'),
  ],
  [
    'simulated-triage',
    'triage text claiming a real model wrote it',
    (f) => void (f.pkg.triageSummary.text += ' Generated by ChatGPT.'),
  ],
  [
    'synthetic-notice',
    'a missing synthetic notice',
    (f) => void (f.pkg.syntheticNotice = 'Training data.'),
  ],
  [
    'evidence-gaps',
    'no evidence-gap warning',
    (f) => void (f.pkg.coverage.interpretationWarning = 'Gaps.'),
  ],
  ['review-metadata', 'a released case with no reviewer', (f) => void (f.pkg.status = 'released')],
  [
    'review-metadata',
    'a released case with no approval',
    (f) => {
      f.pkg.status = 'released';
      f.pkg.review.reviewers.push({
        name: 'Fixture reviewer',
        role: 'SOC instructor',
        reviewedOn: '2026-02-01',
        decision: 'changes-requested',
      });
    },
  ],
  [
    'triage-mapping',
    'a claim quoting a sentence not in the summary',
    (f) => void (f.pkg.claims[0]!.triageSentence = 'Invented.'),
  ],
  [
    'triage-mapping',
    'a triage sentence no claim tests',
    (f) => void delete f.pkg.claims[1]!.triageSentence,
  ],
];

describe('validateCase', () => {
  it('accepts a clean synthetic fixture', () => {
    const { pkg, key } = fixture();
    expect(validateCase(pkg, key)).toEqual([]);
  });

  it.each(violations)('reports %s for %s', (rule, _description, mutate) => {
    const f = fixture();
    mutate(f);
    expect(validateCase(f.pkg, f.key)).toContainEqual(
      expect.objectContaining({ rule, severity: 'error' }),
    );
  });

  it('treats claim imbalance as a warning for drafts and an error otherwise', () => {
    const f = fixture();
    f.key.forEach((answer) => (answer.expectedDecision = 'not-established'));
    expect(validateCase(f.pkg, f.key)).toEqual([
      expect.objectContaining({ rule: 'claim-balance', severity: 'warning' }),
    ]);

    f.pkg.status = 'reviewed';
    f.pkg.review.reviewers.push({
      name: 'Fixture reviewer',
      role: 'SOC instructor',
      reviewedOn: '2026-02-01',
      decision: 'approved',
    });
    expect(validateCase(f.pkg, f.key)).toEqual([
      expect.objectContaining({ rule: 'claim-balance', severity: 'error' }),
    ]);
  });
});
