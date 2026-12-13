import type { CasePackage, CitationCredit, GradingResult, Submission } from './types';

export function maximumScore(pkg: CasePackage): number {
  return pkg.claims.length * (pkg.scoring.labelPoints + pkg.scoring.citationPoints);
}

export function gradeCase(pkg: CasePackage, submission: Submission): GradingResult {
  const answers = new Map(pkg.answerKey.map((answer) => [answer.claimId, answer]));

  const results = pkg.claims.map((claim) => {
    const answer = answers.get(claim.id);
    if (!answer) {
      throw new Error(`Missing answer key for ${pkg.id} ${claim.id}`);
    }

    const submittedDecision = submission.decisions[claim.id] ?? null;
    const cited = [...new Set(submission.citations[claim.id] ?? [])];
    const keyIds = new Set(answer.evidenceIds);
    const matchedCitations = cited.filter((id) => keyIds.has(id));
    const extraCitations = cited.filter((id) => !keyIds.has(id));
    const citationCredit: CitationCredit =
      matchedCitations.length === 0 ? 'none' : extraCitations.length === 0 ? 'full' : 'partial';
    const correct =
      submittedDecision === null ? null : submittedDecision === answer.expectedDecision;

    const points =
      (correct ? pkg.scoring.labelPoints : 0) +
      (citationCredit === 'full'
        ? pkg.scoring.citationPoints
        : citationCredit === 'partial'
          ? Math.floor(pkg.scoring.citationPoints / 2)
          : 0);

    return {
      claimId: claim.id,
      submittedDecision,
      expectedDecision: answer.expectedDecision,
      correct,
      matchedCitations,
      extraCitations,
      citationCredit,
      points,
    };
  });

  const answeredCount = results.filter((result) => result.submittedDecision !== null).length;
  const complete = answeredCount === pkg.claims.length;

  return {
    complete,
    answeredCount,
    claimCount: pkg.claims.length,
    correctCount: results.filter((result) => result.correct === true).length,
    score: complete ? results.reduce((sum, result) => sum + result.points, 0) : null,
    maximumScore: maximumScore(pkg),
    results,
  };
}
