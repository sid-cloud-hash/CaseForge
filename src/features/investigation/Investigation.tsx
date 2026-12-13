import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import type { Callback } from '../../callback';
import { gradeCase } from '../../cases/grading';
import type {
  CasePackage,
  ClaimResult,
  EvidenceDecision,
  EvidenceRecord,
  Submission,
} from '../../cases/types';
import {
  clearAttempt,
  exportAttempt,
  importAttempt,
  loadAttempt,
  newAttempt,
  saveAttempt,
  type Attempt,
  type ReportDraft,
  type StepId,
} from './attempt';
import { checkReport } from './reportChecks';
import './investigation.css';

interface InvestigationProps {
  casePackage: CasePackage;
  onBack: () => void;
}

const steps: { id: StepId; number: string; label: string }[] = [
  { id: 'brief', number: '01', label: 'Brief' },
  { id: 'evidence', number: '02', label: 'Evidence' },
  { id: 'claims', number: '03', label: 'Claim audit' },
  { id: 'results', number: '04', label: 'Feedback' },
  { id: 'report', number: '05', label: 'Report' },
];

const decisionOptions: {
  value: EvidenceDecision;
  label: string;
  shortLabel: string;
}[] = [
  { value: 'supported', label: 'Supported', shortLabel: 'Supports the claim' },
  {
    value: 'contradicted',
    label: 'Contradicted',
    shortLabel: 'Conflicts with the claim',
  },
  {
    value: 'not-established',
    label: 'Not established',
    shortLabel: 'More evidence needed',
  },
];

const dispositionOptions = [
  'Suspicious activity — scope remains under investigation',
  'Probable malicious activity — impact not established',
  'Insufficient evidence to determine whether the activity was authorised',
  'Likely benign activity — further verification required',
  'Confirmed benign activity — no further action',
];

const confidenceOptions = [
  'High for recorded events; limited for attribution and impact',
  'Moderate overall; several important evidence gaps remain',
  'Low; the supplied records do not establish the full activity chain',
];

const citationCreditText: Record<ClaimResult['citationCredit'], string> = {
  full: 'Relevant records only',
  partial: 'Relevant records mixed with irrelevant ones',
  none: 'No relevant record cited',
};

function submissionOf(attempt: Attempt): Submission {
  return { decisions: attempt.decisions, citations: attempt.citations };
}

function confirmReset(): boolean {
  return window.confirm(
    'Reset this case? Your decisions, citations, and report draft for this case will be deleted from this browser.',
  );
}

function offsetFrom(start: string, timestamp: string): string {
  const seconds = Math.max(0, Math.round((Date.parse(timestamp) - Date.parse(start)) / 1000));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const sec = seconds % 60;
  return `T+${[h, m, sec].map((part) => String(part).padStart(2, '0')).join(':')}`;
}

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

function downloadFile(filename: string, content: string, type: string): void {
  const blob = new Blob([content], { type: `${type};charset=utf-8` });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.hidden = true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 1000);
}

function EvidenceDetail({ record }: { record: EvidenceRecord }) {
  return (
    <article
      aria-live="polite"
      aria-labelledby="selected-evidence-title"
      className="evidence-detail"
    >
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
  pkg,
  selectedId,
  onSelect,
  compact = false,
}: {
  pkg: CasePackage;
  selectedId: string;
  onSelect: Callback<[record: EvidenceRecord]>;
  compact?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [order, setOrder] = useState<'oldest' | 'newest'>('oldest');
  const firstTimestamp = useMemo(
    () =>
      [...pkg.evidence].sort((a, b) => a.timestampUtc.localeCompare(b.timestampUtc))[0]
        ?.timestampUtc ?? '',
    [pkg],
  );

  const sourceNames = useMemo(
    () => [...new Set(pkg.evidence.map((record) => record.sourceSystem))],
    [pkg],
  );

  const visibleRecords = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    const matches = pkg.evidence.filter((record) => {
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

    return matches.sort((a, b) =>
      order === 'oldest'
        ? a.timestampUtc.localeCompare(b.timestampUtc)
        : b.timestampUtc.localeCompare(a.timestampUtc),
    );
  }, [pkg, query, sourceFilter, order]);

  const selected = pkg.evidence.find((record) => record.id === selectedId);
  const titleId = compact ? 'reference-evidence-title' : 'evidence-list-title';

  return (
    <div className={compact ? 'evidence-workspace is-compact' : 'evidence-workspace'}>
      <section aria-labelledby={titleId} className="evidence-list-panel">
        <div className="panel-title-row">
          <div>
            <p className="detail-kicker">Evidence pack</p>
            <h3 id={titleId}>{compact ? 'Evidence reference' : 'Records and audit events'}</h3>
          </div>
          <span aria-live="polite" className="count-chip" role="status">
            {visibleRecords.length} / {pkg.evidence.length}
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
              onChange={(event) => {
                setQuery(event.currentTarget.value);
              }}
              placeholder="Search ID, actor, event, or detail"
            />
          </label>
          <label className="filter-select">
            <span className="visually-hidden">Filter by source system</span>
            <select
              value={sourceFilter}
              onChange={(event) => {
                setSourceFilter(event.currentTarget.value);
              }}
            >
              <option value="all">All sources</option>
              {sourceNames.map((source) => (
                <option key={source} value={source}>
                  {source}
                </option>
              ))}
            </select>
          </label>
          <label className="filter-select">
            <span className="visually-hidden">Sort by time</span>
            <select
              value={order}
              onChange={(event) => {
                setOrder(event.currentTarget.value as 'oldest' | 'newest');
              }}
            >
              <option value="oldest">Oldest first</option>
              <option value="newest">Newest first</option>
            </select>
          </label>
        </div>

        <div className="evidence-list">
          {visibleRecords.map((record) => (
            <button
              aria-current={selectedId === record.id ? 'true' : undefined}
              className={selectedId === record.id ? 'evidence-row is-selected' : 'evidence-row'}
              key={record.id}
              onClick={() => {
                onSelect(record);
              }}
              type="button"
            >
              <span className="evidence-row-meta">
                <span className="evidence-id">{record.id}</span>
                <span>{new Date(record.timestampUtc).toISOString().slice(11, 19)} UTC</span>
                <span className="evidence-offset">
                  {offsetFrom(firstTimestamp, record.timestampUtc)}
                </span>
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
        {selected ? (
          <EvidenceDetail record={selected} />
        ) : (
          <div className="empty-detail">
            Select a record to inspect its source, action, outcome, and limitations.
          </div>
        )}
        {!compact && (
          <aside className="evidence-method-note">
            <span aria-hidden="true">i</span>
            <p>
              Evidence is presented as supplied. A record can establish that an event was logged
              without proving the human intent or downstream impact. T+ shows time since the first
              record in the pack.
            </p>
          </aside>
        )}
      </div>
    </div>
  );
}

function AgentTrace({ pkg }: { pkg: CasePackage }) {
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

function ClaimReview({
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

function ResultsView({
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

type StorageStatus =
  'ready' | 'saved' | 'error' | 'resetFailed' | 'reportSaveFailed' | 'reportRemovalFailed';

function storageStatusMessage(status: StorageStatus): string {
  switch (status) {
    case 'resetFailed':
      return 'Could not delete saved progress. Your current work is still open. Try resetting again.';
    case 'reportSaveFailed':
      return 'Could not save report text on this device. Your report is still open. Try again.';
    case 'reportRemovalFailed':
      return 'Could not remove saved report text. It may still be on this device. Try again.';
    case 'ready':
      return 'Progress stays in this browser';
    case 'saved':
      return 'Progress saved in this browser only';
    case 'error':
      return 'Browser storage unavailable · changes could not be saved';
  }
}

function buildReportMarkdown(pkg: CasePackage, attempt: Attempt): string {
  const draft = attempt.report;
  const result = gradeCase(pkg, submissionOf(attempt));
  const submitted = attempt.isSubmitted && result.complete;
  const possiblePoints = pkg.scoring.labelPoints + pkg.scoring.citationPoints;
  const claimLines = pkg.claims.map((claim, index) => {
    const graded = result.results.at(index);
    const answer = pkg.answerKey.find((entry) => entry.claimId === claim.id);
    const decision = attempt.decisions[claim.id];
    const cited = attempt.citations[claim.id] ?? [];
    return [
      `### ${claim.id} — ${escapeMarkdown(claim.statement)}`,
      `- Analyst decision: ${decision ? labelText(decision) : 'Not reviewed'}`,
      `- Evidence cited by analyst: ${cited.length ? cited.join(', ') : 'None'}`,
      ...(submitted && graded
        ? [
            `- Practice rubric: ${graded.points}/${possiblePoints} points`,
            `- Expected decision: ${labelText(graded.expectedDecision)}`,
            `- Citation feedback: ${citationCreditText[graded.citationCredit]}`,
          ]
        : []),
      `- Answer-key evidence: ${answer?.evidenceIds.join(', ') ?? 'None'}`,
      `- Answer-key rationale: ${escapeMarkdown(answer?.rationale ?? 'Not available')}`,
    ].join('\n');
  });

  return [
    `# ${escapeMarkdown(draft.title || 'CaseForge investigation report')}`,
    '',
    `- Case: ${pkg.id} · ${escapeMarkdown(pkg.title)} · version ${pkg.version}`,
    '- Scenario: Fictional, synthetic training data only',
    '- Prepared in: CaseForge formative investigation exercise',
    `- Exercise score: ${!submitted ? 'Not submitted' : `${result.score}/${result.maximumScore} (practice rubric only)`}`,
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
  pkg,
  attempt,
  onChange,
  onRememberReport,
  onBack,
  onRestart,
}: {
  pkg: CasePackage;
  attempt: Attempt;
  onChange: Callback<[field: keyof ReportDraft, value: string]>;
  onRememberReport: Callback<[enabled: boolean]>;
  onBack: () => void;
  onRestart: () => void;
}) {
  const draft = attempt.report;
  const markdown = buildReportMarkdown(pkg, attempt);
  const checks = checkReport(pkg, draft);
  const guidance = pkg.reportGuidance;
  const [downloadStatus, setDownloadStatus] = useState('');

  function handleDownload() {
    const filename = `${safeFilename(pkg.id)}-analyst-report.md`;
    downloadFile(filename, markdown, 'text/markdown');
    setDownloadStatus(
      'Markdown report downloaded. Your notes stay in this browser and were not uploaded.',
    );
  }

  return (
    <div className="report-builder">
      <div className="report-intro">
        <p className="detail-kicker">Local report workspace</p>
        <h3>Write a report another analyst can challenge.</h3>
        <p>
          Cite evidence IDs and explain what the records establish. Export your report before
          leaving or choose to keep a draft on this device.
        </p>
      </div>

      <label>
        <input
          checked={attempt.rememberReport}
          onChange={(event) => {
            onRememberReport(event.target.checked);
          }}
          type="checkbox"
        />{' '}
        Keep report text on this device
      </label>
      <p>
        Anyone using this browser profile can reopen a saved draft. Uncheck to remove its saved
        text.
      </p>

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
              value={draft.title}
              onChange={(event) => {
                onChange('title', event.currentTarget.value);
              }}
            />
          </label>
          <label>
            <span>Assessment</span>
            <select
              value={draft.disposition}
              onChange={(event) => {
                onChange('disposition', event.currentTarget.value);
              }}
            >
              <option value="">Choose an assessment…</option>
              {dispositionOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Confidence statement</span>
            <select
              value={draft.confidence}
              onChange={(event) => {
                onChange('confidence', event.currentTarget.value);
              }}
            >
              <option value="">Choose a confidence level…</option>
              {confidenceOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Findings and rationale</span>
            <textarea
              maxLength={4000}
              rows={5}
              value={draft.findings}
              onChange={(event) => {
                onChange('findings', event.currentTarget.value);
              }}
              placeholder="Record the most important observations. Cite evidence IDs and distinguish facts from inferences."
            />
          </label>
          <label>
            <span>Recommended next steps</span>
            <textarea
              maxLength={3000}
              rows={4}
              value={draft.nextSteps}
              onChange={(event) => {
                onChange('nextSteps', event.currentTarget.value);
              }}
              placeholder="Which records would you request or preserve next, and why?"
            />
          </label>
          <label>
            <span>Limitations and evidence gaps</span>
            <textarea
              maxLength={3000}
              rows={4}
              value={draft.limitations}
              onChange={(event) => {
                onChange('limitations', event.currentTarget.value);
              }}
              placeholder="Which sources are missing? What can the evidence not establish?"
            />
          </label>

          <section aria-labelledby="report-checks-title" className="report-checks">
            <h4 id="report-checks-title">Report checks</h4>
            <p className="report-checks-note">
              Automatic, rule-based checks for missing citations and overclaims. They do not score
              your report and can miss problems.
            </p>
            {checks.length === 0 ? (
              <p role="status">No issues found by the automatic checks.</p>
            ) : (
              <ul>
                {checks.map((check) => (
                  <li key={check.id}>{check.message}</li>
                ))}
              </ul>
            )}
          </section>

          <div className="report-form-actions">
            <button className="button-secondary" onClick={onBack} type="button">
              Back to feedback
            </button>
            <button
              className="button-secondary"
              onClick={() => {
                window.print();
              }}
              type="button"
            >
              Print or save as PDF
            </button>
            <button className="button-primary" type="submit">
              Download Markdown <span aria-hidden="true">↓</span>
            </button>
          </div>
          <p aria-live="polite" className="download-status">
            {downloadStatus}
          </p>

          <details className="reference-report">
            <summary>Compare with a reference report (open after writing your own)</summary>
            <dl>
              <dt>Assessment</dt>
              <dd>{guidance.referenceAssessment}</dd>
              <dt>Confidence</dt>
              <dd>{guidance.referenceConfidence}</dd>
              <dt>Next steps</dt>
              <dd>{guidance.referenceNextSteps}</dd>
              <dt>Limitations</dt>
              <dd>{guidance.referenceLimitations}</dd>
            </dl>
          </details>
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

export default function Investigation({ casePackage: pkg, onBack }: InvestigationProps) {
  const [restored] = useState(() => loadAttempt(pkg));
  const [attempt, setAttempt] = useState<Attempt>(() => restored ?? newAttempt(pkg));
  const [storageStatus, setStorageStatus] = useState<StorageStatus>(restored ? 'saved' : 'ready');
  const { step, decisions, isSubmitted, selectedEvidenceId } = attempt;
  const [progressStatus, setProgressStatus] = useState('');

  const currentIndex = steps.findIndex((item) => item.id === step);
  const answeredCount = Object.keys(decisions).length;

  useEffect(() => {
    const selector =
      step === 'brief'
        ? '#investigation-title'
        : step === 'report'
          ? '.report-step-title'
          : '.step-content .step-intro h2';

    document.querySelector<HTMLElement>(selector)?.focus();
  }, [step]);

  function update(patch: Partial<Attempt>) {
    const next = { ...attempt, ...patch };
    setAttempt(next);
    setStorageStatus(saveAttempt(pkg, next) ? 'saved' : 'error');
  }

  function setStep(next: StepId) {
    update({ step: next });
  }

  function chooseDecision(claimId: string, decision: EvidenceDecision) {
    update({ decisions: { ...attempt.decisions, [claimId]: decision }, isSubmitted: false });
  }

  function chooseCitations(claimId: string, evidenceIds: string[]) {
    update({ citations: { ...attempt.citations, [claimId]: evidenceIds }, isSubmitted: false });
  }

  function resetCase() {
    if (!confirmReset()) return;
    if (!clearAttempt(pkg)) {
      setStorageStatus('resetFailed');
      return;
    }
    setStorageStatus('ready');
    setAttempt(newAttempt(pkg));
  }

  function downloadProgress() {
    downloadFile(
      `${safeFilename(pkg.id)}-progress.json`,
      exportAttempt(pkg, attempt),
      'application/json',
    );
    setProgressStatus('Progress file downloaded. It stays on your device.');
  }

  async function uploadProgress(file: File | undefined) {
    if (!file) return;
    // Generous ceiling for a 4,000-character report; anything bigger is not a progress file.
    if (file.size > 200_000) {
      setProgressStatus('That file is too large to be a CaseForge progress file.');
      return;
    }
    const result = importAttempt(pkg, await file.text());
    if ('error' in result) {
      setProgressStatus(result.error);
      return;
    }
    setAttempt(result.attempt);
    setProgressStatus('Progress restored from file.');
  }

  function changeReport(field: keyof ReportDraft, value: string) {
    update({ report: { ...attempt.report, [field]: value } });
  }

  function changeReportPersistence(enabled: boolean) {
    const next = { ...attempt, rememberReport: enabled };
    if (!saveAttempt(pkg, next)) {
      setStorageStatus(enabled ? 'reportSaveFailed' : 'reportRemovalFailed');
      return;
    }
    setAttempt(next);
    setStorageStatus('saved');
  }

  function openEvidence(evidenceId: string) {
    update({ selectedEvidenceId: evidenceId, step: 'evidence' });
  }

  function submitClaims() {
    if (answeredCount !== pkg.claims.length) {
      return;
    }
    update({ isSubmitted: true, step: 'results' });
  }

  return (
    <section aria-labelledby="investigation-title" className="investigation-page">
      <div className="investigation-heading">
        <div>
          <button className="back-link" onClick={onBack} type="button">
            ← Back to case library
          </button>
          <p className="detail-kicker">
            Formative case · {pkg.id} · v{pkg.version} · {pkg.domain}
          </p>
          <h1 id="investigation-title" tabIndex={-1}>
            {pkg.title}
          </h1>
          <p className="investigation-subtitle">{pkg.scenario}</p>
        </div>
        <div className="case-status-stack">
          <span className="draft-chip">Draft · practitioner review pending</span>
          <span aria-live="polite" className="privacy-chip">
            <span aria-hidden="true" /> {storageStatusMessage(storageStatus)}
          </span>
          <div className="progress-file-actions">
            <button className="text-button" onClick={downloadProgress} type="button">
              Export progress
            </button>
            <label className="text-button">
              Import progress
              <input
                accept="application/json,.json"
                className="visually-hidden"
                onChange={(event) => {
                  void uploadProgress(event.currentTarget.files?.[0]);
                  event.currentTarget.value = '';
                }}
                type="file"
              />
            </label>
          </div>
          <p aria-live="polite" className="progress-file-status">
            {progressStatus}
          </p>
        </div>
      </div>

      <nav aria-label="Investigation steps" className="investigation-stepper">
        {steps.map((item, index) => {
          const isCurrent = item.id === step;
          const isComplete = index < currentIndex || (item.id === 'claims' && isSubmitted);
          const isAvailable = index <= currentIndex || (isSubmitted && index <= 4);

          return (
            <button
              aria-current={isCurrent ? 'step' : undefined}
              className={`stepper-item${isCurrent ? ' is-current' : ''}${isComplete ? ' is-complete' : ''}`}
              disabled={!isAvailable}
              key={item.id}
              onClick={() => {
                setStep(item.id);
              }}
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
            <p>{pkg.scenario}</p>
            <div className="objective-grid">
              {pkg.learningObjectives.map((objective, index) => (
                <div className="objective-item" key={objective}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <p>{objective}</p>
                </div>
              ))}
            </div>
            <div className="brief-callout">
              <strong>Training boundary</strong>
              <p>{pkg.syntheticNotice}</p>
              <p>
                This case is a draft awaiting independent SOC practitioner review. It is not a
                certification or a high-stakes assessment.
              </p>
            </div>
            <button
              className="button-primary"
              onClick={() => {
                setStep('evidence');
              }}
              type="button"
            >
              Begin evidence review <span aria-hidden="true">→</span>
            </button>
          </article>
          <aside className="brief-aside">
            <div className="brief-stat">
              <span>Evidence records</span>
              <strong>{pkg.evidence.length}</strong>
            </div>
            <div className="brief-stat">
              <span>Claims to review</span>
              <strong>{pkg.claims.length}</strong>
            </div>
            <div className="brief-stat">
              <span>Estimated time</span>
              <strong>{pkg.estimatedMinutes} min</strong>
            </div>
            <div className="brief-stat">
              <span>Exercise score</span>
              <strong>
                {pkg.claims.length * (pkg.scoring.labelPoints + pkg.scoring.citationPoints)}
              </strong>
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
            <span className="count-chip">{pkg.evidence.length} synthetic records</span>
          </div>
          <EvidenceExplorer
            pkg={pkg}
            selectedId={selectedEvidenceId}
            onSelect={(record) => {
              update({ selectedEvidenceId: record.id });
            }}
          />
          <div className="step-footer">
            <span>Keep observations separate from assumptions.</span>
            <button
              className="button-primary"
              onClick={() => {
                setStep('claims');
              }}
              type="button"
            >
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
                Choose one classification for each claim and cite the records you relied on. The
                evidence reference stays beside the claims.
              </p>
            </div>
            <span className="count-chip">
              {answeredCount} / {pkg.claims.length} decisions
            </span>
          </div>
          <div className="claims-workspace">
            <ClaimReview
              attempt={attempt}
              onCitations={chooseCitations}
              onDecision={chooseDecision}
              pkg={pkg}
            />
            <aside aria-label="Evidence reference" className="claims-evidence">
              <EvidenceExplorer
                compact
                pkg={pkg}
                selectedId={selectedEvidenceId}
                onSelect={(record) => {
                  update({ selectedEvidenceId: record.id });
                }}
              />
            </aside>
          </div>
          <div className="step-footer">
            <span>
              {pkg.scoring.labelPoints} points per expected label · {pkg.scoring.citationPoints} per
              claim for relevant citations.
            </span>
            <button
              className="button-primary"
              disabled={answeredCount !== pkg.claims.length}
              onClick={submitClaims}
              type="button"
            >
              Check my analysis <span aria-hidden="true">→</span>
            </button>
          </div>
          <p aria-live="polite" className="step-hint">
            {answeredCount === pkg.claims.length
              ? 'All claims have a decision. You can submit your analysis.'
              : `${pkg.claims.length - answeredCount} more ${pkg.claims.length - answeredCount === 1 ? 'decision' : 'decisions'} required before feedback is shown.`}
          </p>
        </div>
      )}

      {step === 'results' && isSubmitted && (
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
            <span className="count-chip">Checked locally</span>
          </div>
          <ResultsView
            attempt={attempt}
            onContinue={() => {
              setStep('report');
            }}
            onOpenEvidence={openEvidence}
            onRetry={resetCase}
            pkg={pkg}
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
            attempt={attempt}
            onBack={() => {
              setStep('results');
            }}
            onChange={changeReport}
            onRememberReport={changeReportPersistence}
            onRestart={resetCase}
            pkg={pkg}
          />
        </div>
      )}
    </section>
  );
}
