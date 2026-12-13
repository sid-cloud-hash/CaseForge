import { describe, expect, it } from 'vitest';
import { case001 } from '../../cases/case-001/case';
import { checkReport } from './reportChecks';

const ids = (findings: string, limitations = 'Mailbox trace not supplied.') =>
  checkReport(case001, { findings, limitations }).map((check) => check.id);

describe('deterministic report checks', () => {
  it('flags empty findings and limitations', () => {
    expect(ids('', '')).toEqual(['findings-empty', 'limitations-empty']);
  });

  it('flags findings without evidence citations', () => {
    expect(ids('A session was created after failed attempts.')).toEqual(['no-citations']);
  });

  it('flags evidence IDs that are not in the pack, case-insensitively', () => {
    expect(ids('evt-1044 and EVT-4040 are relevant.')).toEqual(['unknown-EVT-4040']);
  });

  it('checks citations in limitations and next steps without crediting them to the findings', () => {
    const checks = checkReport(case001, {
      findings: 'A session was created.',
      limitations: 'Verify EVT-1044 and evt-9999.',
      nextSteps: 'Cross-check EVT-9999 and EVT-8888.',
    });
    expect(checks.map((check) => check.id)).toEqual([
      'no-citations',
      'unknown-EVT-9999',
      'unknown-EVT-8888',
    ]);
    expect(checks.at(2)?.message).toContain('next steps');
  });

  it('flags case-specific overclaims and passes calibrated wording', () => {
    expect(ids('EVT-1051 shows the data was exfiltrated to Moscow.')).toEqual([
      'overclaim-0',
      'overclaim-1',
    ]);
    expect(
      ids('EVT-1051 shows the export job still RUNNING; transfer completion is not established.'),
    ).toEqual([]);
  });
});
