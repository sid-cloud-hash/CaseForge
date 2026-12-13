import { gradeCase } from '../../cases/grading';
import type { CasePackage } from '../../cases/types';
import type { Attempt } from './attempt';
import {
  citationCreditText,
  submissionOf,
  labelText,
  escapeMarkdown,
} from './investigationHelpers';

export function buildReportMarkdown(pkg: CasePackage, attempt: Attempt): string {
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
