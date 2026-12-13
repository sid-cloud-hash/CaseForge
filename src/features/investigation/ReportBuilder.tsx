import { useState } from 'react';
import type { Callback } from '../../callback';
import type { CasePackage } from '../../cases/types';
import type { Attempt, ReportDraft } from './attempt';
import { checkReport } from './reportChecks';
import {
  dispositionOptions,
  confidenceOptions,
  safeFilename,
  downloadFile,
} from './investigationHelpers';
import { buildReportMarkdown } from './reportMarkdown';

export function ReportBuilder({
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
