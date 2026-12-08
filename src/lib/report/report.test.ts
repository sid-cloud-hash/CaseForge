import { afterEach, describe, expect, it, vi } from 'vitest';
import * as case001 from '../../cases/case-001';
import { grade } from '../grading/grade';
import {
  buildReportMarkdown,
  downloadMarkdown,
  escapeMarkdown,
  safeFilename,
  type ReportDraft,
} from './report';

const emptyDraft: ReportDraft = {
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
