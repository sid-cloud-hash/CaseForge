import { maximumScore } from '../../cases/grading';
import type { CasePackage } from '../../cases/types';

export function buildInstructorRubric(pkg: CasePackage): string {
  const claims = new Map(pkg.claims.map((claim) => [claim.id, claim.statement]));
  const sections = pkg.answerKey.map((answer) =>
    [
      `### ${answer.claimId} · ${claims.get(answer.claimId)}`,
      '',
      `Expected decision: ${answer.expectedDecision.replaceAll('-', ' ')}`,
      `Relevant records: ${answer.evidenceIds.join(', ')}`,
      '',
      answer.rationale,
      '',
      `Evidence limit: ${answer.limitation}`,
      `Alternative explanations: ${answer.whyAlternativesAreWeaker}`,
    ].join('\n'),
  );

  return [
    `# Instructor rubric · ${pkg.id} · ${pkg.title}`,
    `Case version ${pkg.version} · Synthetic exercise · Draft pending independent review`,
    '## Reviewing a learner report',
    'Match the case ID and version to the learner’s report. For each claim, compare the cited records, the conclusion and the stated limits. Record alternative reasoning that the evidence supports.',
    '## Claim scoring',
    `${pkg.scoring.method} Maximum available: ${maximumScore(pkg)} points.`,
    pkg.scoring.interpretation,
    ...sections,
    '## Report discussion',
    `Assessment: ${pkg.reportGuidance.referenceAssessment}`,
    `Confidence: ${pkg.reportGuidance.referenceConfidence}`,
    `Limitations: ${pkg.reportGuidance.referenceLimitations}`,
    `Next investigative steps: ${pkg.reportGuidance.referenceNextSteps}`,
    '## Instructor feedback',
    '- Evidence-supported conclusion and cited record:',
    '- Claim that needs revision and why:',
    '- Evidence the learner would seek next:',
    '',
  ].join('\n\n');
}
