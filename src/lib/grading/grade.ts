import type {
  AnswerKey,
  CasePackage,
  EvidenceDecision,
  GradingResult,
  TriageClaim,
} from '../../cases/types';

export type Decisions = Partial<Record<string, EvidenceDecision>>;

export function maximumScore(
  claims: readonly TriageClaim[],
  scoring: Pick<CasePackage['scoring'], 'pointsPerClaim'>,
): number {
  return claims.length * scoring.pointsPerClaim;
}

/** Pure, deterministic exact-label grading. A score is only published for a complete submission. */
export function grade(
  claims: readonly TriageClaim[],
  answerKey: AnswerKey,
  scoring: Pick<CasePackage['scoring'], 'pointsPerClaim'>,
  decisions: Decisions,
): GradingResult {
  const expectedByClaim = new Map(
    answerKey.map((answer) => [answer.claimId, answer.expectedDecision]),
  );

  const results = claims.map((claim) => {
    const expectedDecision = expectedByClaim.get(claim.id);

    if (!expectedDecision) {
      throw new Error(`Missing answer key for ${claim.id}`);
    }

    const submittedDecision = decisions[claim.id] ?? null;

    return {
      claimId: claim.id,
      submittedDecision,
      expectedDecision,
      correct: submittedDecision === null ? null : submittedDecision === expectedDecision,
    };
  });

  const answeredCount = results.filter((result) => result.submittedDecision !== null).length;
  const correctCount = results.filter((result) => result.correct === true).length;
  const complete = answeredCount === claims.length;

  return {
    complete,
    answeredCount,
    claimCount: claims.length,
    correctCount,
    score: complete ? correctCount * scoring.pointsPerClaim : null,
    maximumScore: maximumScore(claims, scoring),
    results,
  };
}
