import type { CSSProperties } from 'react';
import type { AnswerKey, FailureMode, GradingResult, TriageClaim } from '../../cases/types';
import { labelText } from '../../lib/decisions';
import type { Decisions } from '../../lib/grading/grade';

const failureModeLabels: Record<FailureMode, string> = {
  faithful: 'Faithful to the evidence',
  'outcome-inversion': 'Outcome inversion',
  'config-as-effect': 'Configuration read as effect',
  'unsupported-geolocation': 'Unsupported geolocation',
  'overclaimed-impact': 'Overclaimed impact',
  'inference-as-fact': 'Inference stated as fact',
  'hallucinated-artifact': 'Invented artifact',
  'timeline-reorder': 'Timeline reordered',
  'actor-misattribution': 'Actor misattribution',
  'count-drift': 'Count drift',
};

export default function ResultsView({
  claims,
  answerKey,
  decisions,
  result,
  onOpenEvidence,
  onContinue,
  onRetry,
}: {
  claims: TriageClaim[];
  answerKey: AnswerKey;
  decisions: Decisions;
  result: GradingResult;
  onOpenEvidence: (evidenceId: string) => void;
  onContinue: () => void;
  onRetry: () => void;
}) {
  const scoreShare = (result.score ?? 0) / result.maximumScore;

  return (
    <section aria-labelledby="results-title" className="results-view">
      <div className="results-summary">
        <div
          className="score-ring"
          style={{ '--score-angle': `${scoreShare * 360}deg` } as CSSProperties}
        >
          <div>
            <strong>{result.score}</strong>
            <span> / {result.maximumScore}</span>
          </div>
        </div>
        <div className="results-copy">
          <p className="detail-kicker">Your evidence review</p>
          <h3 id="results-title">
            {result.score === result.maximumScore
              ? 'Careful work. Every label matched.'
              : result.score !== null && scoreShare >= 0.6
                ? 'Good start. Review the evidence gaps.'
                : 'Revisit the evidence before drawing conclusions.'}
          </h3>
          <p>
            You matched {result.correctCount} of {result.claimCount} expected classifications. This
            score measures decisions against this formative exercise rubric only; it does not
            measure professional competence.
          </p>
        </div>
      </div>

      <div className="feedback-list">
        {claims.map((claim) => {
          const answer = answerKey.find((entry) => entry.claimId === claim.id);
          const submitted = decisions[claim.id];
          const correct = submitted === answer?.expectedDecision;

          if (!answer) {
            return null;
          }

          return (
            <article className="feedback-card" key={claim.id}>
              <div className="feedback-card-heading">
                <span
                  className={correct ? 'feedback-status is-correct' : 'feedback-status is-review'}
                >
                  {correct ? 'Matched' : 'Review'}
                </span>
                <span className="feedback-claim-id">{claim.id}</span>
                {answer.failureMode && (
                  <span className="feedback-failure-mode">
                    Triage pattern: {failureModeLabels[answer.failureMode]}
                  </span>
                )}
              </div>
              <h4>{claim.statement}</h4>
              <p className="feedback-decision">
                Your label: <strong>{submitted ? labelText(submitted) : 'Not answered'}</strong>
                <span aria-hidden="true"> · </span>
                Expected: <strong>{labelText(answer.expectedDecision)}</strong>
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
                  <button key={evidenceId} onClick={() => onOpenEvidence(evidenceId)} type="button">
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
