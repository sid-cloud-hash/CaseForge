import { useEffect, useMemo, useRef, useState } from 'react';
import type { AnswerKey, CasePackage, EvidenceDecision } from '../../cases/types';
import type { Citations } from '../../lib/decisions';
import { grade, type Decisions } from '../../lib/grading/grade';
import type { ReportDraft } from '../../lib/report/report';
import { parseHash, stepHash } from '../../lib/route';
import ClaimReview from './ClaimReview';
import EvidenceExplorer from './EvidenceExplorer';
import ReportBuilder from './ReportBuilder';
import ResultsView from './ResultsView';
import './investigation.css';

type StepId = 'brief' | 'evidence' | 'claims' | 'results' | 'report';

interface InvestigationProps {
  casePackage: CasePackage;
  answerKey: AnswerKey;
  onBack: () => void;
  onWorkChange?: (hasWork: boolean) => void;
}

export const discardWorkMessage =
  'Discard this practice attempt? Your decisions, evidence citations and report notes are not saved anywhere and will be lost.';

const steps: { id: StepId; number: string; label: string }[] = [
  { id: 'brief', number: '01', label: 'Brief' },
  { id: 'evidence', number: '02', label: 'Evidence' },
  { id: 'claims', number: '03', label: 'Claim audit' },
  { id: 'results', number: '04', label: 'Feedback' },
  { id: 'report', number: '05', label: 'Report' },
];

const firstGradedIndex = steps.findIndex((item) => item.id === 'results');

// Empty on purpose: prefilled text would give away the case's conclusions.
const initialReport: ReportDraft = {
  initialRead: '',
  title: '',
  disposition: '',
  confidence: '',
  findings: '',
  nextSteps: '',
  limitations: '',
};

export default function Investigation({
  casePackage,
  answerKey,
  onBack,
  onWorkChange,
}: InvestigationProps) {
  const [step, setStep] = useState<StepId>('brief');
  const [selectedEvidenceId, setSelectedEvidenceId] = useState(casePackage.evidence[0]?.id ?? '');
  const [decisions, setDecisions] = useState<Decisions>({});
  const [citations, setCitations] = useState<Citations>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [reportDraft, setReportDraft] = useState<ReportDraft>(initialReport);

  const [furthestIndex, setFurthestIndex] = useState(0);

  const currentIndex = steps.findIndex((item) => item.id === step);
  if (currentIndex > furthestIndex) {
    setFurthestIndex(currentIndex);
  }
  // Steps stay open once reached; Feedback and Report also need a current submission.
  const isStepAvailable = (index: number) =>
    index <= furthestIndex && (index < firstGradedIndex || isSubmitted);
  const answeredCount = Object.keys(decisions).length;
  // Graded once here; feedback and report are only shown once the decisions are submitted.
  const result = useMemo(
    () => grade(casePackage.claims, answerKey, casePackage.scoring, decisions),
    [casePackage, answerKey, decisions],
  );
  const hasWork =
    answeredCount > 0 ||
    Object.values(citations).some((cited) => cited?.length) ||
    reportDraft !== initialReport;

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

  // The URL hash mirrors the step so browser Back/Forward move between steps.
  const isFirstSync = useRef(true);
  useEffect(() => {
    const target = stepHash(casePackage.id, step);
    if (window.location.hash !== target) {
      // On mount, a deep link to a step that state no longer allows is replaced, not stacked.
      const route = parseHash(window.location.hash);
      if (isFirstSync.current && route && route !== 'overview') {
        window.history.replaceState(null, '', target);
      } else {
        window.location.hash = target;
      }
    }
    isFirstSync.current = false;
    const label = steps.find((item) => item.id === step)?.label;
    document.title = `${label} — ${casePackage.id} — CaseForge`;
  }, [casePackage.id, step]);

  useEffect(() => {
    function followHash() {
      const route = parseHash(window.location.hash);
      if (!route || route === 'overview' || route.caseId !== casePackage.id) {
        return;
      }
      const requested = steps.findIndex((item) => item.id === route.step);
      // Unavailable steps (e.g. Feedback before submission) fall back to the furthest open one.
      const fallback = isSubmitted ? furthestIndex : Math.min(furthestIndex, firstGradedIndex - 1);
      const target = steps[requested >= 0 && isStepAvailable(requested) ? requested : fallback]!.id;
      if (target !== route.step) {
        window.history.replaceState(null, '', stepHash(casePackage.id, target));
      }
      setStep(target);
    }
    window.addEventListener('hashchange', followHash);
    return () => window.removeEventListener('hashchange', followHash);
  });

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

  // Citations are feedback-only, so changing them does not invalidate a submission.
  function toggleCitation(claimId: string, evidenceId: string) {
    setCitations((current) => {
      const cited = current[claimId] ?? [];
      const next = cited.includes(evidenceId)
        ? cited.filter((id) => id !== evidenceId)
        : [...cited, evidenceId];
      // Keep evidence-pack order so feedback and export read consistently.
      const ordered = casePackage.evidence
        .map((record) => record.id)
        .filter((id) => next.includes(id));
      return { ...current, [claimId]: ordered };
    });
  }

  function resetCase() {
    if (hasWork && !window.confirm(discardWorkMessage)) {
      return;
    }
    setStep('brief');
    setFurthestIndex(0);
    setDecisions({});
    setCitations({});
    setIsSubmitted(false);
    setSelectedEvidenceId(casePackage.evidence[0]?.id ?? '');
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
    if (answeredCount !== casePackage.claims.length) {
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
            Free formative case · {casePackage.id} · v{casePackage.version}
          </p>
          <h1 id="investigation-title" tabIndex={-1}>
            {casePackage.title}
          </h1>
          <p className="investigation-subtitle">{casePackage.scenario}</p>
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
          const isAvailable = isStepAvailable(index);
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
            <p>{casePackage.scenario}</p>
            <div className="objective-grid">
              {casePackage.learningObjectives.map((objective, index) => (
                <div className="objective-item" key={objective}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <p>{objective}</p>
                </div>
              ))}
            </div>
            <div className="brief-callout">
              <strong>Training boundary</strong>
              <p>{casePackage.syntheticNotice}</p>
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
              <strong>{casePackage.evidence.length}</strong>
            </div>
            <div className="brief-stat">
              <span>Claims to review</span>
              <strong>{casePackage.claims.length}</strong>
            </div>
            <div className="brief-stat">
              <span>Estimated time</span>
              <strong>{casePackage.estimatedMinutes} min</strong>
            </div>
            <div className="brief-stat">
              <span>Exercise score</span>
              <strong>{result.maximumScore}</strong>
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
            <span className="count-chip">{casePackage.evidence.length} synthetic records</span>
          </div>
          <EvidenceExplorer
            evidence={casePackage.evidence}
            selectedId={selectedEvidenceId}
            onSelect={(record) => setSelectedEvidenceId(record.id)}
          />
          <div className="report-form initial-read">
            <label>
              <span>Your initial read (before you see the AI summary)</span>
              <textarea
                aria-describedby="initial-read-hint"
                maxLength={3000}
                rows={3}
                value={reportDraft.initialRead}
                onChange={(event) => changeReport('initialRead', event.currentTarget.value)}
                placeholder="Optional. What do you think happened, and what would you check first?"
              />
            </label>
            <p className="initial-read-hint" id="initial-read-hint">
              Optional and not scored. Committing to a view first helps you notice where the triage
              summary sways you. If you write one, it appears in your exported report.
            </p>
          </div>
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
              {answeredCount} / {casePackage.claims.length} decisions
            </span>
          </div>
          <ClaimReview
            citations={citations}
            claims={casePackage.claims}
            decisions={decisions}
            evidence={casePackage.evidence}
            onDecision={chooseDecision}
            onToggleCitation={toggleCitation}
            triageText={casePackage.triageSummary.text}
          />
          <div className="step-footer">
            <span>
              {casePackage.scoring.pointsPerClaim} points per exact label match · no partial credit
              for this exercise.
            </span>
            <button
              className="button-primary"
              disabled={answeredCount !== casePackage.claims.length}
              onClick={submitClaims}
              type="button"
            >
              Check my analysis <span aria-hidden="true">→</span>
            </button>
          </div>
          <p aria-live="polite" className="step-hint">
            {answeredCount === casePackage.claims.length
              ? furthestIndex >= steps.findIndex((item) => item.id === 'results') && !isSubmitted
                ? 'Decisions changed — resubmit to refresh feedback.'
                : 'All claims have a decision. You can submit your analysis.'
              : `${casePackage.claims.length - answeredCount} more ${casePackage.claims.length - answeredCount === 1 ? 'decision' : 'decisions'} required before feedback is shown.`}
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
            <span className="count-chip">Submitted locally</span>
          </div>
          <ResultsView
            answerKey={answerKey}
            citations={citations}
            claims={casePackage.claims}
            decisions={decisions}
            result={result}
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
            answerKey={answerKey}
            casePackage={casePackage}
            citations={citations}
            decisions={decisions}
            result={result}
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
