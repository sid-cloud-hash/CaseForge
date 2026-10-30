import { case001 } from './case';
import type { EvidenceDecision, GradingResult } from './types';

const expectedByClaim = new Map(
  case001.answerKey.map((answer) => [answer.claimId, answer.expectedDecision]),
);

export function gradeCase001(
  submissions: Partial<Record<string, EvidenceDecision>>,
): GradingResult {
  const results = case001.claims.map((claim) => {
    const expectedDecision = expectedByClaim.get(claim.id);

    if (!expectedDecision) {
      throw new Error(`Missing answer key for ${claim.id}`);
    }

    const submittedDecision = submissions[claim.id] ?? null;

    return {
      claimId: claim.id,
      submittedDecision,
      expectedDecision,
      correct:
        submittedDecision === null ? null : submittedDecision === expectedDecision,
    };
  });

  const answeredCount = results.filter((result) => result.submittedDecision !== null).length;
  const correctCount = results.filter((result) => result.correct === true).length;
  const complete = answeredCount === case001.claims.length;

  return {
    complete,
    answeredCount,
    claimCount: case001.claims.length,
    correctCount,
    score: complete ? correctCount * case001.scoring.pointsPerClaim : null,
    maximumScore: case001.scoring.maximumScore,
    results,
  };
}
