import { useMemo, useState } from 'react';
import { case001 } from '../../cases/case-001/case';
import { gradeCase001 } from '../../cases/case-001/grading';
import type { EvidenceDecision, EvidenceRecord, GradingResult } from '../../cases/case-001/types';
import {
  buildInvestigationReport,
  getDecisionLabel,
  makeSafeReportFilename,
  type ReportDraft,
} from './report';
import './investigation.css';

type WorkspaceView = 'evidence' | 'audit' | 'report';

const decisionOptions: { value: EvidenceDecision; label: string }[] = [
  { value: 'supported', label: 'Supported' },
  { value: 'contradicted', label: 'Contradicted' },
  { value: 'not-established', label: 'Not established' },
];

const initialReport: ReportDraft = {
  title: 'Suspicious sign-in — Case CF-001',
  assessment: 'Suspicious account activity; impact remains unresolved.',
  confidence: 'High confidence in the recorded events; lower confidence in impact.',
  findings: '',
  evidenceReferences: '',
  nextSteps:
    'Obtain the final export-job status, export artifact metadata, mail-delivery trace, and any available download or egress telemetry. Verify the sign-in and MFA context through the organisation’s identity process.',
  limitations:
    'The supplied evidence does not establish who completed the MFA challenge, whether any mailbox message was delivered, or whether the CRM export completed and left the tenant.',
};

function formatTimestamp(timestamp: string): string {
  return timestamp.replace('T', ' ').replace('Z', ' UTC');
}

function evidenceSearchText(record: EvidenceRecord): string {
  return [
    record.id,
    record.timestampUtc,
    record.sourceSystem,
    record.eventType,
    record.actor,
    record.target,
    record.action,
    record.outcome,
    record.details,
    record.limitation,
  ]
    .join(' ')
    .toLowerCase();
}

function downloadMarkdown(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');

  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

function EvidenceWorkspace({
  search,
  onSearchChange,
  source,
  onSourceChange,
  records,
  selectedId,
  onSelect,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  source: string;
  onSourceChange: (value: string) => void;
  records: EvidenceRecord[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const selected = case001.evidence.find((record) => record.id === selectedId) ?? records[0];
  const sources = [...new Set(case001.evidence.map((record) => record.sourceSystem))].sort();

  return (
    <section aria-labelledby="evidence-heading" className="workspace-panel">
      <div className="workspace-heading">
        <div>
          <p className="eyebrow">Evidence review</p>
          <h2 id="evidence-heading">Inspect the source records.</h2>
          <p className="section-copy">
            Select a record to read its contents and the limits of what it establishes.
          </p>
        </div>
        <span className="quiet-pill">{records.length} of {case001.evidence.length} records</span>
      </div>

      <div className="evidence-workspace">
        <div className="evidence-browser">
          <div className="filter-row">
            <div className="form-field">
              <label htmlFor="evidence-search">Search evidence</label>
              <input
                autoComplete="off"
                id="evidence-search"
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder="ID, actor, event, source…"
                type="search"
                value={search}
              />
            </div>
            <div className="form-field source-filter">
              <label htmlFor="source-filter">Source system</label>
              <select
                id="source-filter"
                onChange={(event) => onSourceChange(event.target.value)}
                value={source}
              >
                <option value="all">All sources</option>
                {sources.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>
          </div>

          {records.length > 0 ? (
            <ul aria-label="Evidence records" className="evidence-list">
              {records.map((record) => (
                <li key={record.id}>
                  <button
                    aria-pressed={selectedId === record.id}
                    className={`evidence-item ${selectedId === record.id ? 'is-selected' : ''}`}
                    onClick={() => onSelect(record.id)}
                    type="button"
                  >
                    <span className="evidence-item-top">
                      <span className="evidence-id">{record.id}</span>
                      <span className="evidence-outcome">{record.outcome}</span>
                    </span>
                    <span className="evidence-event">{record.eventType}</span>
                    <span className="evidence-time">{formatTimestamp(record.timestampUtc)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-state" role="status">
              No evidence matches that search. Clear the search or choose another source.
            </p>
          )}
        </div>

        <aside aria-label="Selected evidence detail" className="evidence-detail">
          {selected ? (
            <>
              <div className="detail-kicker">Selected record</div>
              <h3>{selected.eventType}</h3>
              <p className="detail-id">{selected.id} · {formatTimestamp(selected.timestampUtc)}</p>
              <p className="detail-description">{selected.details}</p>
              <dl className="detail-grid">
                <div><dt>Source</dt><dd>{selected.sourceSystem}</dd></div>
                <div><dt>Actor</dt><dd>{selected.actor}</dd></div>
                <div><dt>Target</dt><dd>{selected.target}</dd></div>
                <div><dt>Action</dt><dd>{selected.action}</dd></div>
                <div><dt>Outcome</dt><dd>{selected.outcome}</dd></div>
              </dl>
              <div className="evidence-limitation">
                <strong>What this record does not establish</strong>
                <p>{selected.limitation}</p>
              </div>
            </>
          ) : (
            <p className="empty-state">Select a record to inspect it.</p>
          )}
        </aside>
      </div>
    </section>
  );
}

function ClaimAudit({
  decisions,
  onDecisionChange,
  grading,
  validationMessage,
  onSubmit,
  onReset,
}: {
  decisions: Partial<Record<string, EvidenceDecision>>;
  onDecisionChange: (claimId: string, decision: EvidenceDecision) => void;
  grading: GradingResult | null;
  validationMessage: string;
  onSubmit: () => void;
  onReset: () => void;
}) {
  const reviewedCount = Object.keys(decisions).length;

  return (
    <section aria-labelledby="audit-heading" className="workspace-panel">
      <div className="workspace-heading">
        <div>
          <p className="eyebrow">Human verification</p>
          <h2 id="audit-heading">Challenge each triage claim.</h2>
          <p className="section-copy">
            Classify what the supplied records establish—not what sounds plausible.
          </p>
        </div>
        <span className="quiet-pill">{reviewedCount} of {case001.claims.length} reviewed</span>
      </div>

      <div className="claim-intro" role="note">
        <strong>Simulated AI triage draft</strong>
        <p>{case001.triageSummary.text}</p>
        <span>This is a prewritten training statement. No live AI model generated it.</span>
      </div>

      <div className="claim-list">
        {case001.claims.map((claim, index) => (
          <fieldset className="claim-card" key={claim.id}>
            <legend>
              <span className="claim-number">{String(index + 1).padStart(2, '0')}</span>
              <span>{claim.statement}</span>
            </legend>
            <p className="claim-context">{claim.context}</p>
            <div className="decision-options">
              {decisionOptions.map((option) => {
                const inputId = `${claim.id}-${option.value}`;
                return (
                  <label className="decision-option" htmlFor={inputId} key={option.value}>
                    <input
                      checked={decisions[claim.id] === option.value}
                      id={inputId}
                      name={claim.id}
                      onChange={() => onDecisionChange(claim.id, option.value)}
                      type="radio"
                      value={option.value}
                    />
                    <span>{option.label}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>

      <div className="audit-actions">
        <p className="small-muted">Each claim is worth 20 points. The score measures this exercise only.</p>
        <button className="button button-primary" onClick={onSubmit} type="button">
          Check my analysis
        </button>
      </div>

      {validationMessage ? (
        <p className="validation-message" role="alert">{validationMessage}</p>
      ) : null}

      {grading?.complete ? (
        <section aria-labelledby="feedback-heading" className="feedback-section">
          <div aria-live="polite" className="score-summary" role="status">
            <div>
              <span className="score-kicker">Your evidence score</span>
              <strong>{grading.score}<span> / {grading.maximumScore}</span></strong>
            </div>
            <p>
              {grading.score === 100
                ? 'Every decision matches the case answer key. Read the limitations before writing your report.'
                : 'Review the evidence-linked explanations. The aim is calibrated reasoning, not guessing.'}
            </p>
          </div>

          <div className="feedback-heading">
            <h3 id="feedback-heading">Review the reasoning.</h3>
            <button className="button button-secondary button-small" onClick={onReset} type="button">
              Try again
            </button>
          </div>

          <div className="feedback-list">
            {grading.results.map((result) => {
              const claim = case001.claims.find((item) => item.id === result.claimId);
              const answer = case001.answerKey.find((item) => item.claimId === result.claimId);
              if (!claim || !answer) return null;

              return (
                <article className={`feedback-card ${result.correct ? 'is-correct' : 'needs-review'}`} key={result.claimId}>
                  <div className="feedback-card-heading">
                    <h4>{result.claimId}</h4>
                    <span>{result.correct ? 'Aligned with evidence' : 'Review this decision'}</span>
                  </div>
                  <p className="feedback-claim">{claim.statement}</p>
                  <p>
                    <strong>Your decision:</strong> {getDecisionLabel(result.submittedDecision)}
                    <span className="feedback-separator">·</span>
                    <strong>Expected:</strong> {getDecisionLabel(result.expectedDecision)}
                  </p>
                  <p>{answer.rationale}</p>
                  <p className="feedback-evidence">
                    <strong>Evidence:</strong> {answer.evidenceIds.join(', ')}
                  </p>
                  <div className="feedback-limitation">
                    <strong>Limitation</strong>
                    <p>{answer.limitation}</p>
                  </div>
                  <details>
                    <summary>Why the other classifications are weaker</summary>
                    <p>{answer.whyAlternativesAreWeaker}</p>
                  </details>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}
    </section>
  );
}

function ReportBuilder({
  draft,
  onDraftChange,
  grading,
}: {
  draft: ReportDraft;
  onDraftChange: (field: keyof ReportDraft, value: string) => void;
  grading: GradingResult | null;
}) {
  const report = useMemo(
    () => buildInvestigationReport(case001, draft, grading),
    [draft, grading],
  );

  return (
    <section aria-labelledby="report-heading" className="workspace-panel">
      <div className="workspace-heading">
        <div>
          <p className="eyebrow">Analyst handoff</p>
          <h2 id="report-heading">Make your conclusion traceable.</h2>
          <p className="section-copy">
            Write what you can defend, cite the evidence, and state what remains unknown.
          </p>
        </div>
        <span className="quiet-pill">Local draft</span>
      </div>

      <div className="report-layout">
        <form className="report-form" onSubmit={(event) => event.preventDefault()}>
          <div className="form-field">
            <label htmlFor="report-title">Report title</label>
            <input
              id="report-title"
              maxLength={120}
              onChange={(event) => onDraftChange('title', event.target.value)}
              value={draft.title}
            />
          </div>
          <div className="form-field">
            <label htmlFor="report-assessment">Assessment</label>
            <select
              id="report-assessment"
              onChange={(event) => onDraftChange('assessment', event.target.value)}
              value={draft.assessment}
            >
              <option>Suspicious account activity; impact remains unresolved.</option>
              <option>Probable unauthorised access; scope remains under investigation.</option>
              <option>Insufficient evidence to confirm account compromise or data exposure.</option>
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="report-confidence">Confidence</label>
            <select
              id="report-confidence"
              onChange={(event) => onDraftChange('confidence', event.target.value)}
              value={draft.confidence}
            >
              <option>High confidence in the recorded events; lower confidence in impact.</option>
              <option>Moderate confidence; material evidence gaps remain.</option>
              <option>Low confidence; more corroboration is required.</option>
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="report-findings">Findings and rationale</label>
            <textarea
              id="report-findings"
              onChange={(event) => onDraftChange('findings', event.target.value)}
              placeholder="Separate recorded facts from inferences. Explain which claims the evidence supports."
              rows={5}
              value={draft.findings}
            />
          </div>
          <div className="form-field">
            <label htmlFor="report-evidence">Evidence references</label>
            <textarea
              id="report-evidence"
              onChange={(event) => onDraftChange('evidenceReferences', event.target.value)}
              placeholder="e.g. EVT-1044, EVT-1047, EVT-1050"
              rows={2}
              value={draft.evidenceReferences}
            />
          </div>
          <div className="form-field">
            <label htmlFor="report-next-steps">Recommended next steps</label>
            <textarea
              id="report-next-steps"
              onChange={(event) => onDraftChange('nextSteps', event.target.value)}
              rows={4}
              value={draft.nextSteps}
            />
          </div>
          <div className="form-field">
            <label htmlFor="report-limitations">Limitations and evidence gaps</label>
            <textarea
              id="report-limitations"
              onChange={(event) => onDraftChange('limitations', event.target.value)}
              rows={4}
              value={draft.limitations}
            />
          </div>
          <button
            className="button button-primary"
            onClick={() => downloadMarkdown(makeSafeReportFilename(draft.title), report)}
            type="button"
          >
            Download Markdown report
          </button>
          <p className="privacy-note">
            Your report is generated and downloaded in this browser. It is not uploaded or saved to a CaseForge account.
          </p>
        </form>

        <aside aria-label="Report preview" className="report-preview">
          <div className="report-preview-heading">
            <span className="eyebrow">Live preview</span>
            <span className="quiet-pill">Markdown</span>
          </div>
          <pre>{report}</pre>
        </aside>
      </div>
    </section>
  );
}

export default function Investigation() {
  const [activeView, setActiveView] = useState<WorkspaceView>('evidence');
  const [selectedEvidenceId, setSelectedEvidenceId] = useState('EVT-1050');
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [decisions, setDecisions] = useState<Partial<Record<string, EvidenceDecision>>>({});
  const [grading, setGrading] = useState<GradingResult | null>(null);
  const [validationMessage, setValidationMessage] = useState('');
  const [reportDraft, setReportDraft] = useState<ReportDraft>(initialReport);

  const filteredEvidence = useMemo(() => {
    const query = search.trim().toLowerCase();
    return case001.evidence.filter((record) => {
      const matchesSearch = !query || evidenceSearchText(record).includes(query);
      const matchesSource = sourceFilter === 'all' || record.sourceSystem === sourceFilter;
      return matchesSearch && matchesSource;
    });
  }, [search, sourceFilter]);

  const handleDecisionChange = (claimId: string, decision: EvidenceDecision) => {
    setDecisions((current) => ({ ...current, [claimId]: decision }));
    setGrading(null);
    setValidationMessage('');
  };

  const handleSubmit = () => {
    const result = gradeCase001(decisions);
    if (!result.complete) {
      setValidationMessage(
        `Review all ${case001.claims.length} claims before checking your analysis. ${result.answeredCount} of ${result.claimCount} decisions are selected.`,
      );
      setGrading(null);
      return;
    }
    setValidationMessage('');
    setGrading(result);
  };

  const handleReset = () => {
    setDecisions({});
    setGrading(null);
    setValidationMessage('');
  };

  const handleReportChange = (field: keyof ReportDraft, value: string) => {
    setReportDraft((current) => ({ ...current, [field]: value }));
  };

  return (
    <div className="app-shell investigation-shell" id="top">
      <a className="skip-link" href="#main-content">Skip to content</a>

      <header className="site-header investigation-header">
        <a aria-label="CaseForge home" className="brand" href="#top">
          <span aria-hidden="true" className="brand-mark"><span /><span /><span /></span>
          <span className="brand-name">CaseForge</span>
        </a>
        <nav aria-label="Case workspace" className="workspace-nav">
          <button aria-pressed={activeView === 'evidence'} className={activeView === 'evidence' ? 'is-active' : ''} onClick={() => setActiveView('evidence')} type="button">Evidence</button>
          <button aria-pressed={activeView === 'audit'} className={activeView === 'audit' ? 'is-active' : ''} onClick={() => setActiveView('audit')} type="button">Claim audit</button>
          <button aria-pressed={activeView === 'report'} className={activeView === 'report' ? 'is-active' : ''} onClick={() => setActiveView('report')} type="button">Report builder</button>
        </nav>
        <span className="header-status"><span aria-hidden="true" className="status-dot" />Synthetic case · draft</span>
      </header>

      <main id="main-content">
        <section className="case-hero" aria-labelledby="case-title">
          <div>
            <p className="eyebrow">Case {case001.id} · Identity and SaaS audit · v{case001.version}</p>
            <h1 id="case-title">{case001.title}</h1>
            <p className="case-scenario">{case001.scenario}</p>
            <div className="case-meta">
              <span>{case001.difficulty}</span>
              <span>{case001.estimatedMinutes} minute exercise</span>
              <span>{case001.evidence.length} evidence records</span>
              <span>{case001.claims.length} claims</span>
            </div>
          </div>
          <aside className="case-notice">
            <strong>Fictional training data</strong>
            <p>{case001.syntheticNotice}</p>
            <p className="notice-secondary">This free practice case uses transparent, client-side grading. Its answer key is inspectable; it is not a secure exam.</p>
          </aside>
        </section>

        <nav aria-label="Investigation workflow" className="workflow-nav">
          <button aria-current={activeView === 'evidence' ? 'step' : undefined} onClick={() => setActiveView('evidence')} type="button">
            <span>01</span> Inspect evidence
          </button>
          <span aria-hidden="true" className="workflow-divider">/</span>
          <button aria-current={activeView === 'audit' ? 'step' : undefined} onClick={() => setActiveView('audit')} type="button">
            <span>02</span> Audit claims
          </button>
          <span aria-hidden="true" className="workflow-divider">/</span>
          <button aria-current={activeView === 'report' ? 'step' : undefined} onClick={() => setActiveView('report')} type="button">
            <span>03</span> Write report
          </button>
        </nav>

        {activeView === 'evidence' ? (
          <EvidenceWorkspace
            onSearchChange={setSearch}
            onSelect={setSelectedEvidenceId}
            onSourceChange={setSourceFilter}
            records={filteredEvidence}
            search={search}
            selectedId={selectedEvidenceId}
            source={sourceFilter}
          />
        ) : null}
        {activeView === 'audit' ? (
          <ClaimAudit
            decisions={decisions}
            grading={grading}
            onDecisionChange={handleDecisionChange}
            onReset={handleReset}
            onSubmit={handleSubmit}
            validationMessage={validationMessage}
          />
        ) : null}
        {activeView === 'report' ? (
          <ReportBuilder
            draft={reportDraft}
            grading={grading}
            onDraftChange={handleReportChange}
          />
        ) : null}
      </main>

      <footer className="investigation-footer">
        CaseForge is independent educational practice, not certification or a real incident-response service.
        Evidence, decisions, and report text stay in this browser session.
      </footer>
    </div>
  );
}
