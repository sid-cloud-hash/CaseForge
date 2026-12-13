import { describe, expect, it } from 'vitest';
import { case001 } from './case-001/case';
import { gradeCase, maximumScore } from './grading';
import { cases } from './index';
import type { EvidenceDecision } from './types';

const decisions: EvidenceDecision[] = ['supported', 'contradicted', 'not-established'];
const reservedIpv4 = /^(192\.0\.2|198\.51\.100|203\.0\.113)\.\d{1,3}$/;
const reservedDomain = /(\.test|\.example|example\.(com|org|net))$/i;

describe.each(cases.map((pkg) => [pkg.id, pkg] as const))('%s content integrity', (_id, pkg) => {
  const evidenceIds = new Set(pkg.evidence.map((record) => record.id));
  const text = JSON.stringify(pkg);

  it('has unique case, evidence and claim identifiers', () => {
    expect(cases.filter((item) => item.id === pkg.id)).toHaveLength(1);
    expect(evidenceIds.size).toBe(pkg.evidence.length);
    expect(new Set(pkg.claims.map((claim) => claim.id)).size).toBe(pkg.claims.length);
  });

  it('uses valid, strictly increasing UTC timestamps', () => {
    const timestamps = pkg.evidence.map((record) => record.timestampUtc);
    for (const timestamp of timestamps) {
      expect(timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
      expect(Number.isNaN(Date.parse(timestamp))).toBe(false);
    }
    const parsed = timestamps.map(Date.parse);
    expect(parsed).toEqual([...parsed].sort((a, b) => a - b));
    expect(new Set(parsed).size).toBe(parsed.length);
  });

  it('has exactly one answer-key entry for every claim', () => {
    const claimIds = pkg.claims.map((claim) => claim.id).sort();
    const answerIds = pkg.answerKey.map((answer) => answer.claimId).sort();
    expect(answerIds).toEqual(claimIds);
  });

  it('references only evidence records that exist', () => {
    for (const answer of pkg.answerKey) {
      expect(answer.evidenceIds.length).toBeGreaterThan(0);
      for (const evidenceId of answer.evidenceIds) expect(evidenceIds.has(evidenceId)).toBe(true);
    }
    for (const step of pkg.agentTrace ?? []) {
      for (const evidenceId of step.citedEvidenceIds)
        expect(evidenceIds.has(evidenceId)).toBe(true);
    }
  });

  it('provides a rationale, limitation and alternative analysis for every answer', () => {
    for (const answer of pkg.answerKey) {
      expect(answer.rationale.trim().length).toBeGreaterThan(20);
      expect(answer.limitation.trim().length).toBeGreaterThan(20);
      expect(answer.whyAlternativesAreWeaker.trim().length).toBeGreaterThan(20);
      expect(decisions).toContain(answer.expectedDecision);
    }
  });

  it('uses more than one expected label, including at least one supported or contradicted', () => {
    const labels = new Set(pkg.answerKey.map((answer) => answer.expectedDecision));
    expect(labels.size).toBeGreaterThan(1);
    expect(labels.has('supported') || labels.has('contradicted')).toBe(true);
  });

  it('is marked as synthetic, simulated and awaiting independent review', () => {
    expect(pkg.status).toBe('draft-pending-independent-review');
    expect(pkg.triageSummary.label).toBe('simulated-prewritten');
    expect(pkg.syntheticNotice.toLowerCase()).toContain('fictional');
    expect(pkg.provenance.construction.toLowerCase()).toContain('synthetic');
  });

  it('states evidence gaps without treating them as proof of absence', () => {
    expect(pkg.coverage.notProvided.length).toBeGreaterThan(0);
    expect(pkg.coverage.interpretationWarning.toLowerCase()).toContain('not proof');
  });

  it('uses only reserved documentation IP addresses and domains', () => {
    for (const ip of text.match(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g) ?? []) {
      expect(ip).toMatch(reservedIpv4);
    }
    for (const email of text.match(/[\w.+-]+@[\w.-]+\.[a-z]+/gi) ?? []) {
      expect(email).toMatch(reservedDomain);
    }
  });

  it('has a usable report guide with stateless, case-insensitive overclaim checks', () => {
    const guide = pkg.reportGuidance;
    for (const value of [
      guide.referenceAssessment,
      guide.referenceConfidence,
      guide.referenceNextSteps,
      guide.referenceLimitations,
    ]) {
      expect(value.trim().length).toBeGreaterThan(20);
    }
    expect(guide.overclaimChecks.length).toBeGreaterThan(0);
    for (const check of guide.overclaimChecks) {
      expect(check.pattern.flags).toBe('i');
      expect(check.message.trim().length).toBeGreaterThan(10);
    }
  });

  it('awards the maximum score for expected labels with exact citations', () => {
    const result = gradeCase(pkg, {
      decisions: Object.fromEntries(pkg.answerKey.map((a) => [a.claimId, a.expectedDecision])),
      citations: Object.fromEntries(pkg.answerKey.map((a) => [a.claimId, a.evidenceIds])),
    });
    expect(result.score).toBe(maximumScore(pkg));
    expect(pkg.scoring.method).toMatch(/\d/);
  });
});

describe('deterministic grading rubric', () => {
  const expected = Object.fromEntries(
    case001.answerKey.map((answer) => [answer.claimId, answer.expectedDecision]),
  );

  it('does not publish a final score for an incomplete submission', () => {
    const result = gradeCase(case001, { decisions: { 'CLM-01': 'supported' }, citations: {} });
    expect(result.complete).toBe(false);
    expect(result.answeredCount).toBe(1);
    expect(result.score).toBeNull();
    expect(result.maximumScore).toBe(100);
  });

  it('awards label points only when no evidence is cited', () => {
    const result = gradeCase(case001, { decisions: expected, citations: {} });
    expect(result.correctCount).toBe(5);
    expect(result.score).toBe(70);
    expect(result.results.every((entry) => entry.citationCredit === 'none')).toBe(true);
  });

  it('gives full, partial and no citation credit as documented', () => {
    const result = gradeCase(case001, {
      decisions: expected,
      citations: {
        'CLM-01': ['EVT-1041'],
        'CLM-02': ['EVT-1045', 'EVT-1041'],
        'CLM-03': ['EVT-1041'],
        'CLM-05': ['EVT-1049', 'EVT-1049'],
      },
    });
    const byClaim = Object.fromEntries(result.results.map((entry) => [entry.claimId, entry]));
    expect(byClaim['CLM-01']).toMatchObject({ citationCredit: 'full', points: 20 });
    expect(byClaim['CLM-02']).toMatchObject({
      citationCredit: 'partial',
      points: 17,
      extraCitations: ['EVT-1041'],
    });
    expect(byClaim['CLM-03']).toMatchObject({ citationCredit: 'none', points: 14 });
    expect(byClaim['CLM-04']).toMatchObject({ citationCredit: 'none', points: 14 });
    expect(byClaim['CLM-05']).toMatchObject({ citationCredit: 'full', points: 20 });
    expect(result.score).toBe(85);
  });

  it('scores citations independently of a wrong label', () => {
    const result = gradeCase(case001, {
      decisions: { ...expected, 'CLM-02': 'supported' },
      citations: { 'CLM-02': ['EVT-1045'] },
    });
    const claim = result.results.find((entry) => entry.claimId === 'CLM-02');
    expect(claim).toMatchObject({ correct: false, citationCredit: 'full', points: 6 });
  });
});
