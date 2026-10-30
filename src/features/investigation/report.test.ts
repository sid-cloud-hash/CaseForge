import { describe, expect, it } from 'vitest';
import { case001 } from '../../cases/case-001/case';
import { gradeCase001 } from '../../cases/case-001/grading';
import {
  buildInvestigationReport,
  makeSafeReportFilename,
  type ReportDraft,
} from './report';

const draft: ReportDraft = {
  title: 'Case 001 — Amina review',
  assessment: 'Suspicious activity; impact remains unresolved.',
  confidence: 'High in the recorded events; low in confirmed data exposure.',
  findings: 'The session was followed by a mailbox rule change.',
  evidenceReferences: 'EVT-1044, EVT-1047, EVT-1050',
  nextSteps: 'Collect mail trace and final export job status.',
  limitations: 'No delivery trace or egress telemetry is included.',
};

describe('investigation report', () => {
  it('includes the synthetic notice and evidence-led claim review', () => {
    const grading = gradeCase001({
      'CLM-01': 'supported',
      'CLM-02': 'contradicted',
      'CLM-03': 'not-established',
      'CLM-04': 'not-established',
      'CLM-05': 'not-established',
    });
    const report = buildInvestigationReport(case001, draft, grading);

    expect(report).toContain('Case: CF-001');
    expect(report).toContain('EVT-1044, EVT-1047, EVT-1050');
    expect(report).toContain('CLM-05');
    expect(report).toContain('100/100');
    expect(report).toContain('fictional');
    expect(report).toContain('must not be treated as real incident telemetry');
  });

  it('clearly marks an unsubmitted claim review', () => {
    const report = buildInvestigationReport(case001, draft, null);

    expect(report).toContain('Exercise score:** Not submitted');
    expect(report).toContain('The claim review has not been submitted.');
  });

  it('creates a safe, bounded Markdown filename', () => {
    expect(makeSafeReportFilename('Case 001 — Amina / Review')).toBe(
      'case-001-amina-review.md',
    );
    expect(makeSafeReportFilename('🔥 / <script>')).toBe(
      'script.md',
    );
    expect(makeSafeReportFilename('🔥')).toBe('caseforge-investigation.md');
    expect(makeSafeReportFilename('a'.repeat(90))).toBe(`${'a'.repeat(64)}.md`);
  });
});
