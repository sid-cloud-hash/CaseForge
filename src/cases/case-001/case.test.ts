import { describe, expect, it } from 'vitest';
import { grade } from '../../lib/grading/grade';
import type { EvidenceDecision } from '../types';
import { case001AnswerKey } from './answer-key';
import { case001 } from './case';

const gradeCase001 = (decisions: Partial<Record<string, EvidenceDecision>>) =>
  grade(case001.claims, case001AnswerKey, case001.scoring, decisions);

const decisions: EvidenceDecision[] = ['supported', 'contradicted', 'not-established'];

describe('Case 001 content integrity', () => {
  it('has unique evidence and claim identifiers', () => {
    const evidenceIds = case001.evidence.map((record) => record.id);
    const claimIds = case001.claims.map((claim) => claim.id);

    expect(new Set(evidenceIds).size).toBe(evidenceIds.length);
    expect(new Set(claimIds).size).toBe(claimIds.length);
  });

  it('uses valid, strictly increasing UTC timestamps', () => {
    const timestamps = case001.evidence.map((record) => record.timestampUtc);

    for (const timestamp of timestamps) {
      expect(timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
      expect(Number.isNaN(Date.parse(timestamp))).toBe(false);
    }

    const parsed = timestamps.map(Date.parse);
    expect(parsed).toEqual([...parsed].sort((a, b) => a - b));
    expect(new Set(parsed).size).toBe(parsed.length);
  });

  it('has exactly one answer-key entry for every claim', () => {
    const claimIds = case001.claims.map((claim) => claim.id);
    const answerIds = case001AnswerKey.map((answer) => answer.claimId);

    expect(answerIds).toHaveLength(claimIds.length);
    expect(new Set(answerIds).size).toBe(answerIds.length);
    expect([...answerIds].sort()).toEqual([...claimIds].sort());
  });

  it('references only evidence records that exist', () => {
    const evidenceIds = new Set(case001.evidence.map((record) => record.id));

    for (const answer of case001AnswerKey) {
      expect(answer.evidenceIds.length).toBeGreaterThan(0);
      for (const evidenceId of answer.evidenceIds) {
        expect(evidenceIds.has(evidenceId)).toBe(true);
      }
    }
  });

  it('provides a rationale and limitation for every expected answer', () => {
    for (const answer of case001AnswerKey) {
      expect(answer.rationale.trim().length).toBeGreaterThan(20);
      expect(answer.limitation.trim().length).toBeGreaterThan(20);
      expect(answer.whyAlternativesAreWeaker.trim().length).toBeGreaterThan(20);
      expect(decisions).toContain(answer.expectedDecision);
    }
  });

  it('marks the scenario as synthetic and awaiting independent review', () => {
    expect(case001.status).toBe('draft-pending-independent-review');
    expect(case001.syntheticNotice.toLowerCase()).toContain('fictional');
    expect(case001.provenance.construction.toLowerCase()).toContain('synthetic');
  });

  it('states evidence gaps without treating them as proof of absence', () => {
    expect(case001.coverage.notProvided.length).toBeGreaterThan(0);
    expect(case001.coverage.interpretationWarning.toLowerCase()).toContain('not proof');
  });

  it('keeps the scoring total consistent with the number of claims', () => {
    const result = gradeCase001({});
    expect(result.claimCount).toBe(case001.claims.length);
    expect(case001.scoring.pointsPerClaim * case001.claims.length).toBe(result.maximumScore);
  });
});

describe('Case 001 deterministic grading', () => {
  it('does not publish a final score for an incomplete submission', () => {
    const result = gradeCase001({ 'CLM-01': 'supported' });

    expect(result.complete).toBe(false);
    expect(result.answeredCount).toBe(1);
    expect(result.score).toBeNull();
    expect(result.maximumScore).toBe(100);
  });

  it('awards the full score for all expected decisions', () => {
    const result = gradeCase001({
      'CLM-01': 'supported',
      'CLM-02': 'contradicted',
      'CLM-03': 'not-established',
      'CLM-04': 'not-established',
      'CLM-05': 'not-established',
    });

    expect(result.complete).toBe(true);
    expect(result.correctCount).toBe(5);
    expect(result.score).toBe(100);
  });

  it('scores a complete mixed submission deterministically', () => {
    const result = gradeCase001({
      'CLM-01': 'supported',
      'CLM-02': 'supported',
      'CLM-03': 'supported',
      'CLM-04': 'not-established',
      'CLM-05': 'contradicted',
    });

    expect(result.complete).toBe(true);
    expect(result.correctCount).toBe(2);
    expect(result.score).toBe(40);
    expect(result.results.find((entry) => entry.claimId === 'CLM-02')?.correct).toBe(false);
  });
});
