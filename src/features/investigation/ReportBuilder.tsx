import { useState } from 'react';
import type { AnswerKey, CasePackage, GradingResult } from '../../cases/types';
import type { Citations } from '../../lib/decisions';
import type { Decisions } from '../../lib/grading/grade';
import {
  buildReportMarkdown,
  downloadMarkdown,
  safeFilename,
  type ReportDraft,
} from '../../lib/report/report';

export default function ReportBuilder({
  casePackage,
  answerKey,
  result,
  draft,
  onChange,
  decisions,
  citations,
  onBack,
  onRestart,
}: {
  casePackage: CasePackage;
  answerKey: AnswerKey;
  result: GradingResult;
  draft: ReportDraft;
  onChange: (field: keyof ReportDraft, value: string) => void;
  decisions: Decisions;
  citations: Citations;
  onBack: () => void;
  onRestart: () => void;
}) {
  const markdown = buildReportMarkdown(casePackage, answerKey, draft, decisions, result, citations);
  const [downloadStatus, setDownloadStatus] = useState('');

  function handleDownload() {
    const filename = `${safeFilename(casePackage.id)}-analyst-report.md`;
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
