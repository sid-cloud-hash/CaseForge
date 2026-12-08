import { describe, expect, it } from 'vitest';
import type { AnswerKey, TriageClaim } from '../../cases/types';
import { grade, maximumScore } from './grade';

const claims: TriageClaim[] = [
  { id: 'CLM-01', statement: 'A', context: 'a' },
  { id: 'CLM-02', statement: 'B', context: 'b' },
];
const answerKey = [
  { claimId: 'CLM-01', expectedDecision: 'supported' },
  { claimId: 'CLM-02', expectedDecision: 'not-established' },
] as AnswerKey;
const scoring = { pointsPerClaim: 7 };

describe('generic grade()', () => {
  it('derives the claim count and maximum score from the data', () => {
    const result = grade(claims, answerKey, scoring, {});

    expect(result.claimCount).toBe(2);
    expect(result.maximumScore).toBe(14);
    expect(maximumScore(claims, scoring)).toBe(14);
    expect(result.score).toBeNull();
    expect(result.results.map((entry) => entry.correct)).toEqual([null, null]);
  });

  it('scores a complete submission by exact label match only', () => {
    const result = grade(claims, answerKey, scoring, {
      'CLM-01': 'supported',
      'CLM-02': 'contradicted',
    });

    expect(result.complete).toBe(true);
    expect(result.correctCount).toBe(1);
    expect(result.score).toBe(7);
  });

  it('refuses to grade a claim that has no answer-key entry', () => {
    expect(() => grade(claims, answerKey.slice(0, 1), scoring, {})).toThrow(
      'Missing answer key for CLM-02',
    );
  });
});
