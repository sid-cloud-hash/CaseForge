import { describe, expect, it } from 'vitest';
import { parseHash, stepHash } from './route';

describe('hash routes', () => {
  it('parses the overview, case steps and ignores in-page anchors', () => {
    expect(parseHash('')).toBe('overview');
    expect(parseHash('#/')).toBe('overview');
    expect(parseHash('#/cases/CF-001/evidence')).toEqual({ caseId: 'CF-001', step: 'evidence' });
    expect(parseHash('#/cases/CF-001')).toEqual({ caseId: 'CF-001', step: 'brief' });
    expect(parseHash('#method')).toBeUndefined();
    expect(parseHash('#main-content')).toBeUndefined();
    expect(parseHash('#/cases/CF-001/claims?answer=supported')).toBeUndefined();
    expect(parseHash('#/cases/%E0/evidence')).toBeUndefined();
  });

  it('round-trips a step hash', () => {
    expect(stepHash('CF-001', 'results')).toBe('#/cases/CF-001/results');
    expect(parseHash(stepHash('CF 1', 'report'))).toEqual({ caseId: 'CF 1', step: 'report' });
  });
});
