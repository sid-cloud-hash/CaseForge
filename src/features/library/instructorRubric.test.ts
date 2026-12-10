import { describe, expect, it } from 'vitest';
import { cases } from '../../cases';
import { maximumScore } from '../../cases/grading';
import { buildInstructorRubric } from './instructorRubric';

describe.each(cases)('instructor material for $id', (pkg) => {
  it('binds claim guidance, evidence limits and scoring to the case version', () => {
    const rubric = buildInstructorRubric(pkg);
    expect(rubric).toContain(`Case version ${pkg.version}`);
    expect(rubric).toContain(`Maximum available: ${maximumScore(pkg)} points`);
    expect(rubric).toContain(pkg.reportGuidance.referenceAssessment);
    for (const answer of pkg.answerKey) {
      expect(rubric).toContain(`### ${answer.claimId} ·`);
      expect(rubric).toContain(answer.evidenceIds.join(', '));
      expect(rubric).toContain(answer.limitation);
    }
  });
});
