import type { CasePackage, GradingResult } from '../../cases/case-001/types';

export interface ReportDraft {
  title: string;
  assessment: string;
  confidence: string;
  findings: string;
  evidenceReferences: string;
  nextSteps: string;
  limitations: string;
}

export function getDecisionLabel(value: string | null): string {
  if (value === 'supported') return 'Supported';
  if (value === 'contradicted') return 'Contradicted';
  if (value === 'not-established') return 'Not established';
  return 'Not reviewed';
}

export function buildInvestigationReport(
  casePackage: CasePackage,
  draft: ReportDraft,
  grading: GradingResult | null,
): string {
  const claimReview = grading?.complete
    ? grading.results
        .map((result) => {
          const claim = casePackage.claims.find((item) => item.id === result.claimId);
          const answer = casePackage.answerKey.find((item) => item.claimId === result.claimId);
          return [
            `### ${result.claimId}`,
            claim?.statement ?? 'Claim text unavailable.',
            `- Your assessment: ${getDecisionLabel(result.submittedDecision)}`,
            `- Expected classification: ${getDecisionLabel(result.expectedDecision)}`,
            `- Exercise result: ${result.correct ? 'Aligned with answer key' : 'Review required'}`,
            `- Evidence IDs: ${answer?.evidenceIds.join(', ') ?? 'Not available'}`,
            `- Rationale: ${answer?.rationale ?? 'Not available'}`,
            `- Limitation: ${answer?.limitation ?? 'Not available'}`,
          ].join('\n');
        })
        .join('\n\n')
    : 'The claim review has not been submitted.';

  const scoreLine = grading?.complete
    ? `${grading.score}/${grading.maximumScore} (formative exercise score only)`
    : 'Not submitted';

  return [
    `# ${draft.title.trim() || casePackage.title}`,
    '',
    `**Case:** ${casePackage.id} — ${casePackage.title}`,
    `**Case version:** ${casePackage.version}`,
    '**Data classification:** Synthetic training material only',
    `**Exercise score:** ${scoreLine}`,
    '',
    '## Assessment',
    draft.assessment.trim() || 'Not provided.',
    '',
    '## Confidence',
    draft.confidence.trim() || 'Not stated.',
    '',
    '## Findings and rationale',
    draft.findings.trim() || 'Not provided.',
    '',
    '## Evidence references',
    draft.evidenceReferences.trim() || 'Not provided.',
    '',
    '## Claim review',
    claimReview,
    '',
    '## Recommended next steps',
    draft.nextSteps.trim() || 'Not provided.',
    '',
    '## Limitations and evidence gaps',
    draft.limitations.trim() || casePackage.coverage.interpretationWarning,
    '',
    '## Training and use limitation',
    casePackage.syntheticNotice,
    'This report is a learner-created practice artifact. It is not an operational incident report, a certification, or proof of professional competence.',
    '',
  ].join('\n');
}

export function makeSafeReportFilename(title: string): string {
  const safeStem = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);

  return `${safeStem || 'caseforge-investigation'}.md`;
}
