import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { case001AnswerKey } from '../../cases/case-001/answer-key';
import { case001 } from '../../cases/case-001/case';
import type { EvidenceDecision, EvidenceRecord, FailureMode } from '../../cases/types';
import { grade, maximumScore } from '../../lib/grading/grade';
import './investigation.css';

type StepId = 'brief' | 'evidence' | 'claims' | 'results' | 'report';

interface InvestigationProps {
  onBack: () => void;
  onWorkChange?: (hasWork: boolean) => void;
}

export const discardWorkMessage =
  'Discard this practice attempt? Your decisions and report notes are not saved anywhere and will be lost.';

interface ReportDraft {
  title: string;
  disposition: string;
  confidence: string;
  findings: string;
  nextSteps: string;
  limitations: string;
}

const steps: { id: StepId; number: string; label: string }[] = [
  { id: 'brief', number: '01', label: 'Brief' },
  { id: 'evidence', number: '02', label: 'Evidence' },
  { id: 'claims', number: '03', label: 'Claim audit' },
  { id: 'results', number: '04', label: 'Feedback' },
  { id: 'report', number: '05', label: 'Report' },
];

const decisionOptions: { value: EvidenceDecision; label: string; shortLabel: string }[] = [
  { value: 'supported', label: 'Supported', shortLabel: 'Supports the claim' },
  { value: 'contradicted', label: 'Contradicted', shortLabel: 'Conflicts with the claim' },
  { value: 'not-established', label: 'Not established', shortLabel: 'More evidence needed' },
];

// Empty on purpose: prefilled text would give away the case's conclusions.
const initialReport: ReportDraft = {
  title: '',
  disposition: '',
  confidence: '',
  findings: '',
  nextSteps: '',
  limitations: '',
};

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

function formatTimestamp(timestamp: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'medium',
    timeZone: 'UTC',
    hour12: false,
  }).format(new Date(timestamp));
}

function labelText(label: EvidenceDecision): string {
  return decisionOptions.find((option) => option.value === label)?.label ?? label;
}

function escapeMarkdown(value: string): string {
  const escaped = value
    // Bidi and zero-width controls can visually reorder or hide report text.
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('\\', '\\\\')
    .replaceAll(String.fromCharCode(96), '\\' + String.fromCharCode(96))
    .replaceAll('*', '\\*')
    .replaceAll('_', '\\_')
    .replaceAll('{', '\\{')
    .replaceAll('}', '\\}')
    .replaceAll('[', '\\[')
    .replaceAll(']', '\\]')
    .replaceAll('|', '\\|')
    .replaceAll('<', '\\<')
    .replaceAll('>', '\\>');

  return escaped
    .split(/\r\n?|\n/)
    .map((line) => {
      const leadingWhitespace = line.match(/^[\t ]*/)?.[0] ?? '';
      const content = line.slice(leadingWhitespace.length);
      const safeIndent = leadingWhitespace.replaceAll(' ', '&#32;').replaceAll('\t', '&#9;');

      if (/^(?:#{1,6}(?:\s|$)|>|[-+]\s|~{3,}|[-=]{3,}\s*$)/.test(content)) {
        return `${safeIndent}\\${content}`;
      }

      if (/^\d+[.)]\s/.test(content)) {
        return `${safeIndent}${content.replace(/^(\d+)([.)])/, '$1\\$2')}`;
      }

      return `${safeIndent}${content}`;
    })
    .join('\n');
}

function safeFilename(value: string): string {
  const cleaned = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || 'caseforge-report';
}

function downloadMarkdown(filename: string, markdown: string): void {
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.hidden = true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

function EvidenceDetail({ record }: { record: EvidenceRecord }) {
  return (
    <article aria-labelledby="selected-evidence-title" className="evidence-detail">
      <div className="detail-heading">
        <div>
          <p className="detail-kicker">Selected evidence</p>
          <h3 id="selected-evidence-title">{record.eventType}</h3>
        </div>
        <span className="evidence-id">{record.id}</span>
      </div>
      <p className="detail-description">{record.details}</p>
      <dl className="detail-grid">
        <div>
          <dt>Timestamp (UTC)</dt>
          <dd>{formatTimestamp(record.timestampUtc)}</dd>
        </div>
        <div>
          <dt>Source system</dt>
          <dd>{record.sourceSystem}</dd>
        </div>
        <div>
          <dt>Actor</dt>
          <dd>{record.actor}</dd>
        </div>
        <div>
          <dt>Target</dt>
          <dd>{record.target}</dd>
        </div>
        <div>
          <dt>Action</dt>
          <dd>{record.action}</dd>
        </div>
        <div>
          <dt>Recorded outcome</dt>
          <dd>{record.outcome}</dd>
        </div>
      </dl>
      <div className="limitation-note">
        <strong>What this record does not establish</strong>
        <p>{record.limitation}</p>
      </div>
    </article>
  );
}

function EvidenceExplorer({
  selectedId,
  onSelect,
}: {
  selectedId: string;
  onSelect: (record: EvidenceRecord) => void;
}) {
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const selectedRecord = case001.evidence.find((record) => record.id === selectedId);

  const sourceNames = useMemo(
    () => [...new Set(case001.evidence.map((record) => record.sourceSystem))],
    [],
  );

  const visibleRecords = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return case001.evidence.filter((record) => {
      const matchesSource = sourceFilter === 'all' || record.sourceSystem === sourceFilter;
      const searchable = [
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

      return matchesSource && (!normalizedQuery || searchable.includes(normalizedQuery));
    });
  }, [query, sourceFilter]);

  return (
    <div className="evidence-workspace">
      <section aria-labelledby="evidence-list-title" className="evidence-list-panel">
        <div className="panel-title-row">
          <div>
            <p className="detail-kicker">Evidence pack</p>
            <h3 id="evidence-list-title">Records and audit events</h3>
          </div>
          <span aria-live="polite" className="count-chip" role="status">
            {visibleRecords.length} / {case001.evidence.length}
          </span>
        </div>

        <div className="evidence-filters">
          <label className="filter-search">
            <span className="visually-hidden">Search evidence records</span>
            <span aria-hidden="true" className="search-symbol">
              ⌕
            </span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              placeholder="Search ID, actor, event, or detail"
            />
          </label>
          <label className="filter-select">
            <span className="visually-hidden">Filter by source system</span>
            <select
              value={sourceFilter}
              onChange={(event) => setSourceFilter(event.currentTarget.value)}
            >
              <option value="all">All sources</option>
              {sourceNames.map((source) => (
                <option key={source} value={source}>
                  {source}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="evidence-list">
          {visibleRecords.map((record) => (
            <button
              aria-current={selectedId === record.id ? 'true' : undefined}
              className={selectedId === record.id ? 'evidence-row is-selected' : 'evidence-row'}
              key={record.id}
              onClick={() => onSelect(record)}
              type="button"
            >
              <span className="evidence-row-meta">
                <span className="evidence-id">{record.id}</span>
                <span>{new Date(record.timestampUtc).toISOString().slice(11, 19)} UTC</span>
              </span>
              <span className="evidence-row-title">{record.eventType}</span>
              <span className="evidence-row-source">{record.sourceSystem}</span>
              <span className="outcome-chip">{record.outcome}</span>
            </button>
          ))}
          {visibleRecords.length === 0 && (
            <p className="empty-state">
              No evidence matches that search. Try another term or clear the source filter.
            </p>
          )}
        </div>
      </section>

      <div className="evidence-detail-column">
        <p aria-live="polite" className="visually-hidden">
          {selectedRecord ? `Showing ${selectedRecord.id}, ${selectedRecord.eventType}` : ''}
        </p>
        {selectedRecord ? (
          <EvidenceDetail record={selectedRecord} />
        ) : (
          <div className="empty-detail">
            Select a record to inspect its source, action, outcome, and limitations.
          </div>
        )}
        <aside className="evidence-method-note">
          <span aria-hidden="true">i</span>
          <p>
            Evidence is presented as supplied. A record can establish that an event was logged
            without proving the human intent or downstream impact.
          </p>
        </aside>
      </div>
    </div>
  );
}

function ClaimReview({
  decisions,
  onDecision,
}: {
  decisions: Partial<Record<string, EvidenceDecision>>;
  onDecision: (claimId: string, decision: EvidenceDecision) => void;
}) {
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
        <p>{case001.triageSummary.text}</p>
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
          {Object.keys(decisions).length} / {case001.claims.length} reviewed
        </span>
      </div>

      <div className="claim-list">
        {case001.claims.map((claim, index) => (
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
                  onClick={() => onDecision(claim.id, option.value)}
                  type="button"
                >
                  <span>{option.label}</span>
                  <small>{option.shortLabel}</small>
                </button>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    </div>
  );
}

function ResultsView({
  decisions,
  onOpenEvidence,
  onContinue,
  onRetry,
}: {
  decisions: Partial<Record<string, EvidenceDecision>>;
  onOpenEvidence: (evidenceId: string) => void;
  onContinue: () => void;
  onRetry: () => void;
}) {
  const result = grade(case001.claims, case001AnswerKey, case001.scoring, decisions);
  const correctPercentage = result.score ?? 0;

  return (
    <section aria-labelledby="results-title" className="results-view">
      <div className="results-summary">
        <div
          className="score-ring"
          style={{ '--score-angle': `${correctPercentage * 3.6}deg` } as CSSProperties}
        >
          <div>
            <strong>{result.score}</strong>
            <span> / 100</span>
          </div>
        </div>
        <div className="results-copy">
          <p className="detail-kicker">Your evidence review</p>
          <h3 id="results-title">
            {result.score === 100
              ? 'Careful work. Every label matched.'
              : result.score !== null && result.score >= 60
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
        {case001.claims.map((claim) => {
          const answer = case001AnswerKey.find((entry) => entry.claimId === claim.id);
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

function buildReportMarkdown(
  draft: ReportDraft,
  decisions: Partial<Record<string, EvidenceDecision>>,
  score: number | null,
): string {
  const claimLines = case001.claims.map((claim) => {
    const answer = case001AnswerKey.find((entry) => entry.claimId === claim.id);
    const decision = decisions[claim.id];
    const citations = answer?.evidenceIds.join(', ') ?? 'None';
    const match = !decision
      ? ''
      : decision === answer?.expectedDecision
        ? ' · Matched the answer key'
        : ' · Differs from the answer key';
    return [
      `### ${claim.id} — ${escapeMarkdown(claim.statement)}`,
      `- Your decision: ${decision ? labelText(decision) : 'Not reviewed'}${match}`,
      `- Answer key (exercise): expected ${answer ? labelText(answer.expectedDecision) : 'Not available'}`,
      `  - Answer-key evidence: ${citations}`,
      `  - Answer-key rationale: ${escapeMarkdown(answer?.rationale ?? 'Not available')}`,
    ].join('\n');
  });

  return [
    `# ${escapeMarkdown(draft.title || 'CaseForge investigation report')}`,
    '',
    `- Case: ${case001.id} · ${case001.title} · version ${case001.version}`,
    '- Scenario: Fictional, synthetic training data only',
    '- Prepared in: CaseForge formative investigation exercise',
    `- Claim-label score: ${score === null ? 'Not submitted' : `${score}/100 (practice rubric only)`}`,
    '',
    '## Assessment',
    escapeMarkdown(draft.disposition || 'Not provided.'),
    '',
    '## Confidence',
    escapeMarkdown(draft.confidence || 'Not provided.'),
    '',
    '## Findings and rationale',
    escapeMarkdown(draft.findings || 'Not provided.'),
    '',
    '## Claim review',
    ...claimLines,
    '',
    '## Recommended next steps',
    escapeMarkdown(draft.nextSteps || 'Not provided.'),
    '',
    '## Limitations and evidence gaps',
    escapeMarkdown(draft.limitations || 'Not provided.'),
    '',
    '## Training boundary',
    'This report is an educational artifact based on fictional synthetic evidence. It is not a real incident report, certification, or proof of professional competence.',
    '',
  ].join('\n');
}

function ReportBuilder({
  draft,
  onChange,
  decisions,
  onBack,
  onRestart,
}: {
  draft: ReportDraft;
  onChange: (field: keyof ReportDraft, value: string) => void;
  decisions: Partial<Record<string, EvidenceDecision>>;
  onBack: () => void;
  onRestart: () => void;
}) {
  const result = grade(case001.claims, case001AnswerKey, case001.scoring, decisions);
  const markdown = buildReportMarkdown(draft, decisions, result.score);
  const [downloadStatus, setDownloadStatus] = useState('');

  function handleDownload() {
    const filename = `${safeFilename(case001.id)}-analyst-report.md`;
    downloadMarkdown(filename, markdown);
    setDownloadStatus(
      'Markdown report downloaded. Your notes were not uploaded or saved by CaseForge.' +
        (draft.findings.trim()
          ? ''
          : ' Note: Findings and rationale is empty, so the report says “Not provided.” You can add findings and download again.'),
    );
  }

  return (
    <div className="report-builder">
      <div className="report-intro">
        <p className="detail-kicker">Local report workspace</p>
        <h3>Write a report another analyst can challenge.</h3>
        <p>
          Keep observations separate from inference. Your report is generated and downloaded in this
          browser; CaseForge does not transmit or persist these notes.
        </p>
      </div>

      <div className="report-layout">
        <form
          className="report-form"
          onSubmit={(event) => {
            event.preventDefault();
            handleDownload();
          }}
        >
          <label>
            <span>Report title</span>
            <input
              maxLength={120}
              placeholder="Name this report"
              value={draft.title}
              onChange={(event) => onChange('title', event.currentTarget.value)}
            />
          </label>
          <label>
            <span>Assessment</span>
            <select
              value={draft.disposition}
              onChange={(event) => onChange('disposition', event.currentTarget.value)}
            >
              <option value="">Choose an assessment</option>
              <option>Suspicious activity — scope remains under investigation</option>
              <option>Probable unauthorised account activity — impact not established</option>
              <option>
                Insufficient evidence to determine whether the activity was authorised
              </option>
              <option>Likely benign activity — further verification required</option>
            </select>
          </label>
          <label>
            <span>Confidence statement</span>
            <select
              value={draft.confidence}
              onChange={(event) => onChange('confidence', event.currentTarget.value)}
            >
              <option value="">Choose a confidence statement</option>
              <option>
                High for recorded audit events; limited for human attribution and data exposure
              </option>
              <option>Moderate overall; several important evidence gaps remain</option>
              <option>Low; the supplied records do not establish the full activity chain</option>
            </select>
          </label>
          <label>
            <span>Findings and rationale</span>
            <textarea
              maxLength={4000}
              rows={5}
              value={draft.findings}
              onChange={(event) => onChange('findings', event.currentTarget.value)}
              placeholder="Record the most important observations. Cite evidence IDs and distinguish facts from inferences."
            />
          </label>
          <label>
            <span>Recommended next steps</span>
            <textarea
              maxLength={3000}
              rows={4}
              value={draft.nextSteps}
              onChange={(event) => onChange('nextSteps', event.currentTarget.value)}
              placeholder="List the actions you would take next and the records you would request."
            />
          </label>
          <label>
            <span>Limitations and evidence gaps</span>
            <textarea
              maxLength={3000}
              rows={4}
              value={draft.limitations}
              onChange={(event) => onChange('limitations', event.currentTarget.value)}
              placeholder="Note what the supplied evidence cannot establish and which records you did not have."
            />
          </label>
          <div className="report-form-actions">
            <button className="button-secondary" onClick={onBack} type="button">
              Back to feedback
            </button>
            <button className="button-primary" type="submit">
              Download Markdown <span aria-hidden="true">↓</span>
            </button>
          </div>
          <p aria-live="polite" className="download-status">
            {downloadStatus}
          </p>
        </form>

        <section aria-label="Report preview" className="report-preview">
          <div className="report-preview-header">
            <div>
              <p className="detail-kicker">Live preview</p>
              <h4>Analyst report</h4>
            </div>
            <span className="draft-chip">Synthetic</span>
          </div>
          <pre tabIndex={0}>{markdown}</pre>
        </section>
      </div>

      <div className="report-footer-actions">
        <button className="text-button" onClick={onRestart} type="button">
          Reset this practice case
        </button>
      </div>
    </div>
  );
}

export default function Investigation({ onBack, onWorkChange }: InvestigationProps) {
  const [step, setStep] = useState<StepId>('brief');
  const [selectedEvidenceId, setSelectedEvidenceId] = useState(case001.evidence[0]?.id ?? '');
  const [decisions, setDecisions] = useState<Partial<Record<string, EvidenceDecision>>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [reportDraft, setReportDraft] = useState<ReportDraft>(initialReport);

  const [furthestIndex, setFurthestIndex] = useState(0);

  const currentIndex = steps.findIndex((item) => item.id === step);
  if (currentIndex > furthestIndex) {
    setFurthestIndex(currentIndex);
  }
  const answeredCount = Object.keys(decisions).length;
  const result = isSubmitted
    ? grade(case001.claims, case001AnswerKey, case001.scoring, decisions)
    : null;
  const hasWork = answeredCount > 0 || reportDraft !== initialReport;

  useEffect(() => {
    onWorkChange?.(hasWork);
    if (!hasWork) {
      return;
    }

    // Nothing is persisted, so warn before a reload or tab close discards the attempt.
    function warnBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', warnBeforeUnload);
      onWorkChange?.(false);
    };
  }, [hasWork, onWorkChange]);

  useEffect(() => {
    const selector =
      step === 'brief'
        ? '#investigation-title'
        : step === 'report'
          ? '.report-step-title'
          : '.step-content .step-intro h2';

    document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });

    // 'auto' follows the CSS scroll-behavior, which is instant under prefers-reduced-motion.
    const stepper = document.querySelector<HTMLElement>('.investigation-stepper');
    const top = step === 'brief' || !stepper ? 0 : stepper.getBoundingClientRect().top + scrollY;
    window.scrollTo({ top, behavior: 'auto' });
  }, [step]);

  function chooseDecision(claimId: string, decision: EvidenceDecision) {
    setDecisions((current) => ({ ...current, [claimId]: decision }));
    setIsSubmitted(false);
  }

  function resetCase() {
    if (hasWork && !window.confirm(discardWorkMessage)) {
      return;
    }
    setStep('brief');
    setFurthestIndex(0);
    setDecisions({});
    setIsSubmitted(false);
    setSelectedEvidenceId(case001.evidence[0]?.id ?? '');
    setReportDraft(initialReport);
  }

  function changeReport(field: keyof ReportDraft, value: string) {
    setReportDraft((current) => ({ ...current, [field]: value }));
  }

  function openEvidence(evidenceId: string) {
    setSelectedEvidenceId(evidenceId);
    setStep('evidence');
  }

  function submitClaims() {
    if (answeredCount !== case001.claims.length) {
      return;
    }
    setIsSubmitted(true);
    setStep('results');
  }

  return (
    <section aria-labelledby="investigation-title" className="investigation-page">
      <div className="investigation-heading">
        <div>
          <button className="back-link" onClick={onBack} type="button">
            ← Back to CaseForge
          </button>
          <p className="detail-kicker">
            Free formative case · {case001.id} · v{case001.version}
          </p>
          <h1 id="investigation-title" tabIndex={-1}>
            {case001.title}
          </h1>
          <p className="investigation-subtitle">{case001.scenario}</p>
        </div>
        <div className="case-status-stack">
          <span className="draft-chip">Draft · practitioner review pending</span>
          <span className="privacy-chip">
            <span aria-hidden="true" /> Browser-only practice
          </span>
        </div>
      </div>

      <nav aria-label="Investigation steps" className="investigation-stepper">
        {steps.map((item, index) => {
          const isCurrent = item.id === step;
          // Steps stay open once reached; Feedback and Report also need a current submission.
          const needsSubmission = item.id === 'results' || item.id === 'report';
          const isAvailable = index <= furthestIndex && (!needsSubmission || isSubmitted);
          const isComplete =
            (index < furthestIndex &&
              (item.id === 'brief' || item.id === 'evidence' || isSubmitted)) ||
            (item.id === 'claims' && isSubmitted);

          return (
            <button
              aria-current={isCurrent ? 'step' : undefined}
              className={`stepper-item${isCurrent ? ' is-current' : ''}${isComplete ? ' is-complete' : ''}`}
              disabled={!isAvailable}
              key={item.id}
              onClick={() => setStep(item.id)}
              type="button"
            >
              <span className="stepper-number">{isComplete ? '✓' : item.number}</span>
              <span>{item.label}</span>
            </button>
          );
        })}
        <span
          aria-label={`Step ${currentIndex + 1} of ${steps.length}`}
          aria-valuemax={steps.length}
          aria-valuemin={1}
          aria-valuenow={currentIndex + 1}
          className="stepper-progress"
          role="progressbar"
        >
          <span style={{ width: `${((currentIndex + 1) / steps.length) * 100}%` }} />
        </span>
      </nav>

      {step === 'brief' && (
        <div className="brief-layout">
          <article className="brief-main">
            <p className="detail-kicker">Scenario briefing</p>
            <h2 tabIndex={-1}>Start with what is known.</h2>
            <p>{case001.scenario}</p>
            <div className="objective-grid">
              {case001.learningObjectives.map((objective, index) => (
                <div className="objective-item" key={objective}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <p>{objective}</p>
                </div>
              ))}
            </div>
            <div className="brief-callout">
              <strong>Training boundary</strong>
              <p>{case001.syntheticNotice}</p>
              <p>
                This case is a draft awaiting independent SOC practitioner review. It is not a
                certification or a high-stakes assessment.
              </p>
            </div>
            <button className="button-primary" onClick={() => setStep('evidence')} type="button">
              Begin evidence review <span aria-hidden="true">→</span>
            </button>
          </article>
          <aside className="brief-aside">
            <div className="brief-stat">
              <span>Evidence records</span>
              <strong>{case001.evidence.length}</strong>
            </div>
            <div className="brief-stat">
              <span>Claims to review</span>
              <strong>{case001.claims.length}</strong>
            </div>
            <div className="brief-stat">
              <span>Estimated time</span>
              <strong>{case001.estimatedMinutes} min</strong>
            </div>
            <div className="brief-stat">
              <span>Exercise score</span>
              <strong>{maximumScore(case001.claims, case001.scoring)}</strong>
              <small>Points · formative rubric</small>
            </div>
            <div className="brief-aside-note">
              <strong>How to approach the case</strong>
              <p>
                Inspect the raw records first. Treat the triage text as a set of hypotheses, not as
                evidence. Preserve what remains unknown.
              </p>
            </div>
          </aside>
        </div>
      )}

      {step === 'evidence' && (
        <div className="step-content">
          <div className="step-intro">
            <div>
              <p className="detail-kicker">Step 02 · Inspect the records</p>
              <h2 tabIndex={-1}>Explore the evidence pack.</h2>
              <p>
                Search by event, identifier, actor, source, or limitation. Select a record to
                inspect its fields.
              </p>
            </div>
            <span className="count-chip">{case001.evidence.length} synthetic records</span>
          </div>
          <EvidenceExplorer
            selectedId={selectedEvidenceId}
            onSelect={(record) => setSelectedEvidenceId(record.id)}
          />
          <div className="step-footer">
            <span>Keep observations separate from assumptions.</span>
            <button className="button-primary" onClick={() => setStep('claims')} type="button">
              Continue to claim audit <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      )}

      {step === 'claims' && (
        <div className="step-content">
          <div className="step-intro">
            <div>
              <p className="detail-kicker">Step 03 · Challenge the triage</p>
              <h2 tabIndex={-1}>Which statements survive scrutiny?</h2>
              <p>
                Choose one classification for each claim. You can revisit the evidence before
                submitting.
              </p>
            </div>
            <span className="count-chip">
              {answeredCount} / {case001.claims.length} decisions
            </span>
          </div>
          <ClaimReview decisions={decisions} onDecision={chooseDecision} />
          <div className="step-footer">
            <span>20 points per exact label match · no partial credit for this exercise.</span>
            <button
              className="button-primary"
              disabled={answeredCount !== case001.claims.length}
              onClick={submitClaims}
              type="button"
            >
              Check my analysis <span aria-hidden="true">→</span>
            </button>
          </div>
          <p aria-live="polite" className="step-hint">
            {answeredCount === case001.claims.length
              ? furthestIndex >= steps.findIndex((item) => item.id === 'results') && !isSubmitted
                ? 'Decisions changed — resubmit to refresh feedback.'
                : 'All claims have a decision. You can submit your analysis.'
              : `${case001.claims.length - answeredCount} more ${case001.claims.length - answeredCount === 1 ? 'decision' : 'decisions'} required before feedback is shown.`}
          </p>
        </div>
      )}

      {step === 'results' && isSubmitted && result && (
        <div className="step-content">
          <div className="step-intro">
            <div>
              <p className="detail-kicker">Step 04 · Feedback</p>
              <h2 tabIndex={-1}>Review the reasoning, not just the score.</h2>
              <p>
                Every expected classification is linked to the evidence records that support the
                answer key.
              </p>
            </div>
            <span className="count-chip">Submitted locally</span>
          </div>
          <ResultsView
            decisions={decisions}
            onContinue={() => setStep('report')}
            onOpenEvidence={openEvidence}
            onRetry={resetCase}
          />
        </div>
      )}

      {step === 'report' && isSubmitted && (
        <div className="step-content">
          <p className="detail-kicker">Step 05 · Communicate the decision</p>
          <h2 className="report-step-title" tabIndex={-1}>
            Build your analyst report.
          </h2>
          <ReportBuilder
            decisions={decisions}
            draft={reportDraft}
            onBack={() => setStep('results')}
            onChange={changeReport}
            onRestart={resetCase}
          />
        </div>
      )}
    </section>
  );
}
