import { type CSSProperties } from 'react';
import type { Callback } from '../../callback';
import { gradeCase } from '../../cases/grading';
import type { CasePackage } from '../../cases/types';
import type { Attempt } from './attempt';
import { citationCreditText, submissionOf, labelText } from './investigationHelpers';

export function ResultsView({
  pkg,
  attempt,
  onOpenEvidence,
  onContinue,
  onRetry,
}: {
  pkg: CasePackage;
  attempt: Attempt;
  onOpenEvidence: Callback<[evidenceId: string]>;
  onContinue: () => void;
  onRetry: () => void;
}) {
  const result = gradeCase(pkg, submissionOf(attempt));
  const percentage = result.score === null ? 0 : (result.score / result.maximumScore) * 100;

  return (
    <section aria-labelledby="results-title" className="results-view">
      <div className="results-summary">
        <div
          className="score-ring"
          style={{ '--score-angle': `${percentage * 3.6}deg` } as CSSProperties}
        >
          <div>
            <strong>{result.score}</strong>
            <span> / {result.maximumScore}</span>
          </div>
        </div>
        <div className="results-copy">
          <p className="detail-kicker">Your evidence review</p>
          <h3 id="results-title">
            {percentage === 100
              ? 'Careful work. Every label and citation matched.'
              : percentage >= 60
                ? 'Good start. Review the evidence gaps.'
                : 'Revisit the evidence before drawing conclusions.'}
          </h3>
          <p>
            You matched {result.correctCount} of {result.claimCount} expected classifications.{' '}
            {pkg.scoring.method} This score measures this formative exercise rubric only; it does
            not measure professional competence.
          </p>
        </div>
      </div>

      <div className="feedback-list">
        {pkg.claims.map((claim) => {
          const answer = pkg.answerKey.find((entry) => entry.claimId === claim.id);
          const claimResult = result.results.find((entry) => entry.claimId === claim.id);

          if (!answer || !claimResult) {
            return null;
          }

          const submitted = claimResult.submittedDecision;

          return (
            <article className="feedback-card" key={claim.id}>
              <div className="feedback-card-heading">
                <span
                  className={
                    claimResult.correct ? 'feedback-status is-correct' : 'feedback-status is-review'
                  }
                >
                  {claimResult.correct ? 'Matched' : 'Review'}
                </span>
                <span className="feedback-claim-id">
                  {claim.id} · {claimResult.points} /{' '}
                  {pkg.scoring.labelPoints + pkg.scoring.citationPoints} points
                </span>
              </div>
              <h4>{claim.statement}</h4>
              <p className="feedback-decision">
                Your label: <strong>{submitted ? labelText(submitted) : 'Not answered'}</strong>
                <span aria-hidden="true"> · </span>
                Expected: <strong>{labelText(answer.expectedDecision)}</strong>
              </p>
              <p className="feedback-decision">
                Your citations:{' '}
                <strong>
                  {claimResult.matchedCitations.length + claimResult.extraCitations.length
                    ? [...claimResult.matchedCitations, ...claimResult.extraCitations].join(', ')
                    : 'None'}
                </strong>
                <span aria-hidden="true"> · </span>
                {citationCreditText[claimResult.citationCredit]}
                {claimResult.extraCitations.length > 0 &&
                  ` (not relied on by the answer key: ${claimResult.extraCitations.join(', ')})`}
              </p>
              <p>{answer.rationale}</p>
              <div className="feedback-limit">
                <strong>Important limitation</strong>
                <p>{answer.limitation}</p>
              </div>
              <details className="feedback-alternatives">
                <summary>Why the other labels are weaker</summary>
                <p>{answer.whyAlternativesAreWeaker}</p>
              </details>
              <div className="feedback-citations">
                <span>Evidence used</span>
                {answer.evidenceIds.map((evidenceId) => (
                  <button
                    key={evidenceId}
                    onClick={() => {
                      onOpenEvidence(evidenceId);
                    }}
                    type="button"
                  >
                    {evidenceId} ↗
                  </button>
                ))}
              </div>
            </article>
          );
        })}
      </div>

      <div className="results-actions">
        <button className="button-secondary" onClick={onRetry} type="button">
          Try the case again
        </button>
        <button className="button-primary" onClick={onContinue} type="button">
          Build your analyst report <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  );
}
