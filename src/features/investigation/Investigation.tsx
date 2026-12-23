import { useEffect, useState } from 'react';
import type { CasePackage, EvidenceDecision } from '../../cases/types';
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
import { confirmReset, safeFilename, downloadFile } from './investigationHelpers';
import { EvidenceExplorer, type EvidenceFilters } from './EvidenceExplorer';
import { ClaimReview } from './ClaimReview';
import { ResultsView } from './ResultsView';
import { ReportBuilder } from './ReportBuilder';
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
const initialEvidenceFilters: EvidenceFilters = { query: '', sourceFilter: 'all', order: 'oldest' };
type StorageStatus =
  | 'ready'
  | 'imported'
  | 'saved'
  | 'error'
  | 'resetFailed'
  | 'reportSaveFailed'
  | 'reportRemovalFailed';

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
    case 'imported':
      return 'Imported progress is open; browser storage has not changed';
    case 'saved':
      return 'Progress saved in this browser only';
    case 'error':
      return 'Browser storage unavailable · changes could not be saved';
  }
}

export default function Investigation({ casePackage: pkg, onBack }: InvestigationProps) {
  const [restored] = useState(() => loadAttempt(pkg));
  const [attempt, setAttempt] = useState<Attempt>(() => restored ?? newAttempt(pkg));
  const [storageStatus, setStorageStatus] = useState<StorageStatus>(restored ? 'saved' : 'ready');
  const { step, decisions, isSubmitted, selectedEvidenceId } = attempt;
  const [evidenceFilters, setEvidenceFilters] = useState(initialEvidenceFilters);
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
    setEvidenceFilters(initialEvidenceFilters);
  }

  function downloadProgress() {
    downloadFile(
      `${safeFilename(pkg.id)}-progress.json`,
      exportAttempt(pkg, attempt),
      'application/json',
    );
    setProgressStatus(
      'Progress file downloaded. It includes any report text, even when browser saving is off.',
    );
  }

  async function uploadProgress(file: File | undefined) {
    if (!file) return;
    // Generous ceiling for a 4,000-character report; anything bigger is not a progress file.
    if (file.size > 200_000) {
      setProgressStatus('That file is too large to be a CaseForge progress file.');
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      setProgressStatus('Could not read that progress file. Try selecting it again.');
      return;
    }
    const result = importAttempt(pkg, text);
    if ('error' in result) {
      setProgressStatus(result.error);
      return;
    }
    setAttempt(result.attempt);
    setStorageStatus('imported');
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
            filters={evidenceFilters}
            onFiltersChange={setEvidenceFilters}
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
                filters={evidenceFilters}
                onFiltersChange={setEvidenceFilters}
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
