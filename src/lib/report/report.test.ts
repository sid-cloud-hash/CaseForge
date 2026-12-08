import { afterEach, describe, expect, it, vi } from 'vitest';
import { cases } from '../../cases';
import * as case001 from '../../cases/case-001';
import type { EvidenceDecision } from '../../cases/types';
import { decisionOptions } from '../decisions';
import { grade } from '../grading/grade';
import {
  buildReportMarkdown,
  downloadMarkdown,
  escapeMarkdown,
  safeFilename,
  type ReportDraft,
} from './report';

const emptyDraft: ReportDraft = {
  initialRead: '',
  title: '',
  disposition: '',
  confidence: '',
  findings: '',
  nextSteps: '',
  limitations: '',
};

describe('escapeMarkdown', () => {
  it('escapes inline Markdown and HTML so learner text stays literal', () => {
    expect(escapeMarkdown('<img src=x> [a](b) *c* _d_ `e` {f} | g & h \\')).toBe(
      '\\<img src=x\\> \\[a\\](b) \\*c\\* \\_d\\_ \\`e\\` \\{f\\} \\| g &amp; h \\\\',
    );
  });

  it('neutralises block syntax at the start of each line', () => {
    expect(escapeMarkdown('## Heading\n- item\n1. step\n---\n> quote\n    code')).toBe(
      '\\## Heading\n\\- item\n1\\. step\n\\---\n\\> quote\n&#32;&#32;&#32;&#32;code',
    );
  });

  it('strips bidi and zero-width controls', () => {
    expect(escapeMarkdown('a​b‮c⁦d﻿e')).toBe('abcde');
  });
});

describe('safeFilename', () => {
  it('lowercases, collapses separators and falls back when empty', () => {
    expect(safeFilename('CF-001')).toBe('cf-001');
    expect(safeFilename('  Hello, World!  ')).toBe('hello-world');
    expect(safeFilename('***')).toBe('caseforge-report');
    expect(safeFilename('a'.repeat(80))).toHaveLength(64);
  });
});

describe('downloadMarkdown', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('downloads through a temporary object URL and revokes it', () => {
    vi.useFakeTimers();
    const create = vi.fn(() => 'blob:report');
    const revoke = vi.fn();
    vi.stubGlobal('URL', { createObjectURL: create, revokeObjectURL: revoke });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    downloadMarkdown('report.md', '# Report');

    expect(create).toHaveBeenCalledWith(expect.any(Blob));
    expect(click).toHaveBeenCalledOnce();
    expect(document.querySelector('a[download]')).toBeNull();
    vi.runAllTimers();
    expect(revoke).toHaveBeenCalledWith('blob:report');
  });
});

describe('buildReportMarkdown', () => {
  it('reports an unsubmitted score and the computed maximum', () => {
    const { casePackage, answerKey } = case001;
    const result = grade(casePackage.claims, answerKey, casePackage.scoring, {});
    const markdown = buildReportMarkdown(casePackage, answerKey, emptyDraft, {}, result);

    expect(markdown.startsWith('# CaseForge investigation report\n')).toBe(true);
    expect(markdown).toContain('- Claim-label score: Not submitted\n');
    expect(markdown).toContain('- Your decision: Not reviewed\n');
    expect(
      buildReportMarkdown(casePackage, answerKey, emptyDraft, {}, { score: 3, maximumScore: 7 }),
    ).toContain('- Claim-label score: 3/7 (practice rubric only)');
  });
});

describe('initial read section', () => {
  it('is omitted when empty and escaped before the assessment when filled', () => {
    const { casePackage, answerKey } = case001;
    const result = grade(casePackage.claims, answerKey, casePackage.scoring, {});
    expect(buildReportMarkdown(casePackage, answerKey, emptyDraft, {}, result)).not.toContain(
      'Initial read',
    );
    const markdown = buildReportMarkdown(
      casePackage,
      answerKey,
      { ...emptyDraft, initialRead: '# Looks like *spray*' },
      {},
      result,
    );
    expect(markdown).toContain(
      '## Initial read (before AI summary)\n\\# Looks like \\*spray\\*\n\n## Assessment',
    );
  });
});

// Golden files: any change to exported Markdown must be a reviewed snapshot update.
describe.each(cases.map((entry) => [entry.id, entry] as const))(
  '%s exported Markdown',
  (_id, { casePackage, answerKey }) => {
    const draft: ReportDraft = {
      initialRead: '',
      title: 'Golden report',
      disposition: 'Suspicious activity — scope remains under investigation',
      confidence: 'Moderate overall; several important evidence gaps remain',
      findings: 'Learner *findings* cite EVT-1045.\n- not a real list',
      nextSteps: 'Request later export-job status.',
      limitations: 'No mail trace was supplied.',
    };
    const allCorrect = Object.fromEntries(
      answerKey.map((answer) => [answer.claimId, answer.expectedDecision]),
    );
    const firstAnswer = answerKey[0]!;
    const wrongDecision: EvidenceDecision = decisionOptions.find(
      (option) => option.value !== firstAnswer.expectedDecision,
    )!.value;
    const patterns = {
      'all correct': allCorrect,
      'one wrong': { ...allCorrect, [firstAnswer.claimId]: wrongDecision },
    };

    // Learner citations: the key's first record plus one record outside it for the first claim.
    const extraEvidenceId = casePackage.evidence.find(
      (record) => !firstAnswer.evidenceIds.includes(record.id),
    )!.id;
    const citations = { [firstAnswer.claimId]: [firstAnswer.evidenceIds[0]!, extraEvidenceId] };

    it.each(Object.entries(patterns))('matches the golden file for %s', (_pattern, decisions) => {
      const result = grade(casePackage.claims, answerKey, casePackage.scoring, decisions);
      expect(
        buildReportMarkdown(casePackage, answerKey, draft, decisions, result),
      ).toMatchSnapshot();
    });

    it('matches the golden file with learner citations', () => {
      const result = grade(casePackage.claims, answerKey, casePackage.scoring, allCorrect);
      const markdown = buildReportMarkdown(
        casePackage,
        answerKey,
        draft,
        allCorrect,
        result,
        citations,
      );
      expect(markdown).toContain(
        `  - Your evidence: ${citations[firstAnswer.claimId]!.join(', ')}`,
      );
      expect(markdown).toMatchSnapshot();
    });
  },
);
