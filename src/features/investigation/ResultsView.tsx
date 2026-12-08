import type { CSSProperties } from 'react';
import type {
  AnswerKey,
  EvidenceDecision,
  FailureMode,
  GradingResult,
  TriageClaim,
} from '../../cases/types';
import { labelText, type Citations } from '../../lib/decisions';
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

// Unscored: the key lists a minimal set, and other records can also be defensible.
function CitationFeedback({ cited, keyEvidence }: { cited: string[]; keyEvidence: string[] }) {
  const alsoCited = cited.filter((id) => !keyEvidence.includes(id));
  const notCited = keyEvidence.filter((id) => !cited.includes(id));

  return (
    <div className="feedback-learner-citations">
      <p>
        You cited: <strong>{cited.length ? cited.join(', ') : 'None cited'}</strong>
      </p>
      {cited.length > 0 && notCited.length > 0 && (
        <p>The answer key also uses: {notCited.join(', ')}</p>
      )}
      {alsoCited.length > 0 && (
        <p>
          You also cited: {alsoCited.join(', ')}. These are outside the answer key&apos;s minimal
          set; check whether each one supports your decision.
        </p>
      )}
      <small>Citations are not scored.</small>
    </div>
  );
}

export default function ResultsView({
  claims,
  answerKey,
  decisions,
  citations,
  result,
  onOpenEvidence,
  onContinue,
  onRetry,
}: {
  claims: TriageClaim[];
  answerKey: AnswerKey;
  decisions: Decisions;
  citations: Citations;
  result: GradingResult;
  onOpenEvidence: (evidenceId: string) => void;
  onContinue: () => void;
  onRetry: () => void;
}) {
  const scoreShare = (result.score ?? 0) / result.maximumScore;
  // "Accepted" means Supported; Contradicted and Not established both override the triage.
  const accepted = (labels: (EvidenceDecision | undefined)[]) =>
    labels.filter((label) => label === 'supported').length;
  const learnerDecisions = claims.map((claim) => decisions[claim.id]);
  const keyDecisions = claims.map(
    (claim) => answerKey.find((entry) => entry.claimId === claim.id)?.expectedDecision,
  );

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
          <p className="ai-agreement">
            <strong>AI agreement:</strong> you accepted {accepted(learnerDecisions)} of{' '}
            {claims.length} simulated triage claims and overrode{' '}
            {claims.length - accepted(learnerDecisions)}. The answer key accepts{' '}
            {accepted(keyDecisions)} and overrides {claims.length - accepted(keyDecisions)}.
            Informational only; not scored.
          </p>
        </div>
      </div>

      <div className="feedback-list">
        {claims.map((claim) => {
          const answer = answerKey.find((entry) => entry.claimId === claim.id);
          const submitted = decisions[claim.id];
          const correct = submitted === answer?.expectedDecision;
          const cited = citations[claim.id] ?? [];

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
                <span>The answer key uses</span>
                {answer.evidenceIds.map((evidenceId) => (
                  <button key={evidenceId} onClick={() => onOpenEvidence(evidenceId)} type="button">
                    {evidenceId} ↗
                  </button>
                ))}
              </div>
              <CitationFeedback cited={cited} keyEvidence={answer.evidenceIds} />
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
