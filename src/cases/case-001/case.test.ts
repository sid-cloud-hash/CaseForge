import { describe, expect, it } from 'vitest';
import { grade } from '../../lib/grading/grade';
import { validateCase } from '../../lib/validate-case';
import type { EvidenceDecision } from '../types';
import { case001AnswerKey } from './answer-key';
import { case001 } from './case';

const gradeCase001 = (decisions: Partial<Record<string, EvidenceDecision>>) =>
  grade(case001.claims, case001AnswerKey, case001.scoring, decisions);

// Generic content-integrity rules run for every registered case in src/cases/registry.test.ts.
describe('Case 001 review state', () => {
  it('is a draft awaiting independent review with only its documented linter warnings', () => {
    expect(case001.status).toBe('draft');
    expect(case001.review.reviewers).toEqual([]);
    expect(validateCase(case001, case001AnswerKey)).toEqual([
      expect.objectContaining({ rule: 'claim-balance', severity: 'warning' }),
      expect.objectContaining({
        rule: 'triage-mapping',
        severity: 'warning',
        message: expect.stringContaining('password spraying'),
      }),
    ]);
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
