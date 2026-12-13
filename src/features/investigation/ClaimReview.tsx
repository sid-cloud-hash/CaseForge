import type { Callback } from '../../callback';
import type { CasePackage, EvidenceDecision } from '../../cases/types';
import type { Attempt } from './attempt';
import { decisionOptions } from './investigationHelpers';

export function AgentTrace({ pkg }: { pkg: CasePackage }) {
  if (!pkg.agentTrace?.length) return null;
  return (
    <section aria-labelledby="agent-trace-title" className="agent-trace">
      <div className="simulated-triage-heading">
        <div>
          <p className="detail-kicker">Simulated agent tool use</p>
          <h3 id="agent-trace-title">Agent investigation trace</h3>
        </div>
        <span className="draft-chip">Prewritten simulation</span>
      </div>
      <p className="agent-trace-note">
        Check each step against the evidence: did the tool return what the agent says, and does each
        cited record say what the agent claims?
      </p>
      <ol>
        {pkg.agentTrace.map((step) => (
          <li key={step.id}>
            <p className="agent-trace-step">
              <span className="evidence-id">{step.id}</span> <strong>{step.tool}</strong>
            </p>
            <dl className="detail-grid">
              <div>
                <dt>Input</dt>
                <dd>{step.input}</dd>
              </div>
              <div>
                <dt>Output</dt>
                <dd>{step.output}</dd>
              </div>
              <div>
                <dt>Agent cites</dt>
                <dd>{step.citedEvidenceIds.length ? step.citedEvidenceIds.join(', ') : 'None'}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function ClaimReview({
  pkg,
  attempt,
  onDecision,
  onCitations,
}: {
  pkg: CasePackage;
  attempt: Attempt;
  onDecision: Callback<[claimId: string, decision: EvidenceDecision]>;
  onCitations: Callback<[claimId: string, evidenceIds: string[]]>;
}) {
  const { decisions, citations } = attempt;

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
        <p>{pkg.triageSummary.text}</p>
        <small>
          No live AI model produced this text. Your task is to test each statement against the
          evidence.
        </small>
      </aside>

      <AgentTrace pkg={pkg} />

      <div className="claim-review-heading">
        <div>
          <p className="detail-kicker">Human verification</p>
          <h3>Assess each statement independently</h3>
        </div>
        <span className="count-chip">
          {Object.keys(decisions).length} / {pkg.claims.length} reviewed
        </span>
      </div>

      <div className="claim-list">
        {pkg.claims.map((claim, index) => {
          const cited = citations[claim.id] ?? [];
          return (
            <fieldset className="claim-card" key={claim.id}>
              <legend>
                <span className="claim-number">{String(index + 1).padStart(2, '0')}</span>
                <span>{claim.statement}</span>
              </legend>
              <p className="claim-learning-focus">{claim.context}</p>
              <div
                aria-label={`Evidence classification for ${claim.id}`}
                className="decision-options"
                role="group"
              >
                {decisionOptions.map((option) => (
                  <button
                    aria-pressed={decisions[claim.id] === option.value}
                    className={
                      decisions[claim.id] === option.value
                        ? 'decision-button is-chosen'
                        : 'decision-button'
                    }
                    key={option.value}
                    onClick={() => {
                      onDecision(claim.id, option.value);
                    }}
                    type="button"
                  >
                    <span>{option.label}</span>
                    <small>{option.shortLabel}</small>
                  </button>
                ))}
              </div>
              <details className="citation-picker">
                <summary>
                  Cite evidence for {claim.id}{' '}
                  <span className="count-chip">{cited.length} cited</span>
                </summary>
                <div className="citation-options">
                  {pkg.evidence.map((record) => (
                    <label key={record.id}>
                      <input
                        checked={cited.includes(record.id)}
                        onChange={(event) => {
                          onCitations(
                            claim.id,
                            event.currentTarget.checked
                              ? [...cited, record.id]
                              : cited.filter((id) => id !== record.id),
                          );
                        }}
                        type="checkbox"
                      />
                      <span className="evidence-id">{record.id}</span> {record.eventType}
                    </label>
                  ))}
                </div>
              </details>
            </fieldset>
          );
        })}
      </div>
    </div>
  );
}
