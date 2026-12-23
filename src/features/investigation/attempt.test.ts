import { describe, expect, it } from 'vitest';
import { case001 } from '../../cases/case-001/case';
import { case002 } from '../../cases/case-002/case';
import {
  attemptProgress,
  attemptScore,
  exportAttempt,
  importAttempt,
  clearAllAttempts,
  loadAttempt,
  newAttempt,
  parseAttempt,
  saveAttempt,
  storageKey,
} from './attempt';

describe('local attempt storage', () => {
  it('round-trips an attempt through browser storage', () => {
    const attempt = {
      ...newAttempt(case001),
      step: 'claims' as const,
      decisions: { 'CLM-01': 'supported' as const },
      citations: { 'CLM-01': ['EVT-1041'] },
    };
    expect(saveAttempt(case001, attempt)).toBe(true);
    expect(loadAttempt(case001)).toEqual(attempt);
    expect(attemptProgress(case001)).toBe('in-progress');
  });

  it('keeps report text in memory until enabled and forgets it when disabled', () => {
    const attempt = newAttempt(case001);
    attempt.report.findings = 'Private learner draft';
    saveAttempt(case001, attempt);
    expect(window.localStorage.getItem(storageKey(case001))).not.toContain('Private learner draft');
    attempt.rememberReport = true;
    saveAttempt(case001, attempt);
    expect(loadAttempt(case001)?.report.findings).toBe('Private learner draft');
    attempt.rememberReport = false;
    saveAttempt(case001, attempt);
    expect(loadAttempt(case001)?.report.findings).toBe('');
    expect(attempt.report.findings).toBe('Private learner draft');
  });

  it('keys attempts by case version so changed cases start fresh', () => {
    expect(storageKey(case001)).toBe(`caseforge:attempt:CF-001@${case001.version}`);
  });

  it('rejects malformed or hostile stored data', () => {
    expect(parseAttempt(case001, '{not json')).toBeNull();
    expect(parseAttempt(case001, '[]')).toBeNull();

    const parsed = parseAttempt(
      case001,
      JSON.stringify({
        step: 'admin',
        selectedEvidenceId: 'EVT-0000',
        decisions: {
          'CLM-01': 'supported',
          'CLM-99': 'supported',
          'CLM-02': 'maybe',
        },
        citations: { 'CLM-01': ['EVT-1041', 'EVT-9999', 7], __proto__: ['x'] },
        report: { findings: 'x'.repeat(5000), title: 42 },
        isSubmitted: true,
      }),
    );

    expect(parsed).not.toBeNull();
    expect(parsed?.step).toBe('brief');
    expect(parsed?.selectedEvidenceId).toBe(case001.evidence[0]?.id);
    expect(parsed?.decisions).toEqual({ 'CLM-01': 'supported' });
    expect(parsed?.citations).toEqual({ 'CLM-01': ['EVT-1041'] });
    expect(parsed?.report.findings).toHaveLength(4000);
    expect(parsed?.report.title).toBe(newAttempt(case001).report.title);
    expect(parsed?.isSubmitted).toBe(false);
  });

  it('does not restore a results step for an incomplete submission', () => {
    const parsed = parseAttempt(case001, JSON.stringify({ step: 'report', isSubmitted: true }));
    expect(parsed?.step).toBe('claims');
  });

  it('deletes every saved CaseForge attempt and leaves other keys alone', () => {
    saveAttempt(case001, newAttempt(case001));
    window.localStorage.setItem('caseforge:attempt:CF-001@0.0.1', '{}');
    window.localStorage.setItem('unrelated', 'keep');

    clearAllAttempts();

    expect(attemptProgress(case001)).toBe('not-started');
    expect(window.localStorage.getItem('caseforge:attempt:CF-001@0.0.1')).toBeNull();
    expect(window.localStorage.getItem('unrelated')).toBe('keep');
  });
});

describe('attempt files', () => {
  const attempt = {
    ...newAttempt(case001),
    step: 'claims' as const,
    decisions: { 'CLM-01': 'supported' as const },
    citations: { 'CLM-01': ['EVT-1041'] },
  };

  it('round-trips an exported attempt', () => {
    expect(importAttempt(case001, exportAttempt(case001, attempt))).toEqual({ attempt });
  });

  it.each([false, true])(
    'restores portable prose without opting into browser saving (%s)',
    (rememberReport) => {
      const written = {
        ...attempt,
        rememberReport,
        report: { ...attempt.report, findings: 'Synthetic learner notes' },
      };
      const result = importAttempt(case001, exportAttempt(case001, written));
      if (!('attempt' in result)) throw new Error(result.error);
      expect(result.attempt.report.findings).toBe(written.report.findings);
      expect(result.attempt.rememberReport).toBe(false);
      expect(saveAttempt(case001, result.attempt)).toBe(true);
      expect(loadAttempt(case001)?.report.findings).toBe('');
    },
  );

  it('rejects files for another case, another version, or another format', () => {
    expect(importAttempt(case002, exportAttempt(case001, attempt))).toHaveProperty('error');
    const stale = JSON.parse(exportAttempt(case001, attempt));
    stale.caseVersion = '0.0.0-old';
    expect(importAttempt(case001, JSON.stringify(stale))).toHaveProperty('error');
    expect(importAttempt(case001, '{"format":"other"}')).toHaveProperty('error');
    expect(importAttempt(case001, 'not json')).toHaveProperty('error');
  });

  it('drops unknown fields from imported attempts', () => {
    const hostile = JSON.parse(exportAttempt(case001, attempt));
    hostile.attempt.decisions['CLM-99'] = 'supported';
    hostile.attempt.citations['CLM-01'].push('EVT-9999');
    const result = importAttempt(case001, JSON.stringify(hostile));
    expect(result).toEqual({ attempt });
  });

  it('reports a score only for submitted attempts', () => {
    clearAllAttempts();
    expect(attemptScore(case001)).toBeNull();
    saveAttempt(case001, attempt);
    expect(attemptScore(case001)).toBeNull();
    const decisions = Object.fromEntries(
      case001.answerKey.map((answer) => [answer.claimId, answer.expectedDecision]),
    );
    const citations = Object.fromEntries(
      case001.answerKey.map((answer) => [answer.claimId, answer.evidenceIds]),
    );
    saveAttempt(case001, { ...attempt, decisions, citations, isSubmitted: true, step: 'results' });
    expect(attemptScore(case001)).toBe(
      case001.claims.length * (case001.scoring.labelPoints + case001.scoring.citationPoints),
    );
    clearAllAttempts();
  });
});
