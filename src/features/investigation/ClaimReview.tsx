import { useRef, useState } from 'react';
import type { EvidenceDecision, EvidenceRecord, TriageClaim } from '../../cases/types';
import { decisionOptions, type Citations } from '../../lib/decisions';
import type { Decisions } from '../../lib/grading/grade';
import EvidenceDrawer from './EvidenceDrawer';

export default function ClaimReview({
  claims,
  evidence,
  triageText,
  decisions,
  citations,
  onDecision,
  onToggleCitation,
}: {
  claims: TriageClaim[];
  evidence: EvidenceRecord[];
  triageText: string;
  decisions: Decisions;
  citations: Citations;
  onDecision: (claimId: string, decision: EvidenceDecision) => void;
  onToggleCitation: (claimId: string, evidenceId: string) => void;
}) {
  const [drawerClaim, setDrawerClaim] = useState<TriageClaim | null>(null);
  const drawerTrigger = useRef<HTMLButtonElement | null>(null);

  function closeDrawer() {
    setDrawerClaim(null);
    drawerTrigger.current?.focus();
  }

  return (
    <div className="claim-review">
      <aside className="simulated-triage">
        <div className="simulated-triage-heading">
          <span className="ai-mark" aria-hidden="true">
            ✳
          </span>
          <div>
            <p className="detail-kicker">Machine-generated style summary</p>
            <h3>Automated triage draft</h3>
          </div>
          <span className="draft-chip">Prewritten simulation</span>
        </div>
        <p>{triageText}</p>
        <small>
          No live AI model produced this text. Your task is to test each statement against the
          evidence.
        </small>
      </aside>

      <div className="claim-review-heading">
        <div>
          <p className="detail-kicker">Human verification</p>
          <h3>Assess each statement independently</h3>
        </div>
        <span className="count-chip">
          {Object.keys(decisions).length} / {claims.length} reviewed
        </span>
      </div>

      <div className="claim-list">
        {claims.map((claim, index) => (
          <fieldset className="claim-card" key={claim.id}>
            <legend>
              <span className="claim-number">{String(index + 1).padStart(2, '0')}</span>
              <span>{claim.statement}</span>
            </legend>
            <p className="claim-learning-focus">{claim.context}</p>
            <div
              aria-label={`Evidence classification for ${claim.id}`}
              className="decision-options"
              role="radiogroup"
            >
              {decisionOptions.map((option) => (
                <label
                  className={
                    decisions[claim.id] === option.value
                      ? 'decision-button is-chosen'
                      : 'decision-button'
                  }
                  key={option.value}
                >
                  <input
                    checked={decisions[claim.id] === option.value}
                    className="decision-radio"
                    name={`decision-${claim.id}`}
                    onChange={() => onDecision(claim.id, option.value)}
                    type="radio"
                    value={option.value}
                  />
                  <span>{option.label}</span>
                  <small>{option.shortLabel}</small>
                </label>
              ))}
            </div>
            <div className="claim-evidence-row">
              <button
                aria-haspopup="dialog"
                aria-label={`View evidence for ${claim.id}`}
                className="button-secondary"
                onClick={(event) => {
                  drawerTrigger.current = event.currentTarget;
                  setDrawerClaim(claim);
                }}
                type="button"
              >
                View evidence
              </button>
              <span className="claim-citation-summary">
                {citations[claim.id]?.length
                  ? `Your evidence: ${citations[claim.id]!.join(', ')}`
                  : 'No evidence cited'}
              </span>
            </div>
          </fieldset>
        ))}
      </div>

      {drawerClaim && (
        <EvidenceDrawer
          cited={citations[drawerClaim.id] ?? []}
          claim={drawerClaim}
          evidence={evidence}
          onClose={closeDrawer}
          onToggleCitation={(evidenceId) => onToggleCitation(drawerClaim.id, evidenceId)}
        />
      )}
    </div>
  );
}
