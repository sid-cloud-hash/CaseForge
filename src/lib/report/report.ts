import type { AnswerKey, CasePackage, GradingResult } from '../../cases/types';
import { labelText, type Citations } from '../decisions';
import type { Decisions } from '../grading/grade';

export interface ReportDraft {
  /** Written on the Evidence step, before the simulated triage summary is shown. */
  initialRead: string;
  title: string;
  disposition: string;
  confidence: string;
  findings: string;
  nextSteps: string;
  limitations: string;
}

export function escapeMarkdown(value: string): string {
  const escaped = value
    // Bidi and zero-width controls can visually reorder or hide report text.
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('\\', '\\\\')
    .replaceAll(String.fromCharCode(96), '\\' + String.fromCharCode(96))
    .replaceAll('*', '\\*')
    .replaceAll('_', '\\_')
    .replaceAll('{', '\\{')
    .replaceAll('}', '\\}')
    .replaceAll('[', '\\[')
    .replaceAll(']', '\\]')
    .replaceAll('|', '\\|')
    .replaceAll('<', '\\<')
    .replaceAll('>', '\\>');

  return escaped
    .split(/\r\n?|\n/)
    .map((line) => {
      const leadingWhitespace = line.match(/^[\t ]*/)?.[0] ?? '';
      const content = line.slice(leadingWhitespace.length);
      const safeIndent = leadingWhitespace.replaceAll(' ', '&#32;').replaceAll('\t', '&#9;');

      if (/^(?:#{1,6}(?:\s|$)|>|[-+]\s|~{3,}|[-=]{3,}\s*$)/.test(content)) {
        return `${safeIndent}\\${content}`;
      }

      if (/^\d+[.)]\s/.test(content)) {
        return `${safeIndent}${content.replace(/^(\d+)([.)])/, '$1\\$2')}`;
      }

      return `${safeIndent}${content}`;
    })
    .join('\n');
}

export function safeFilename(value: string): string {
  const cleaned = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || 'caseforge-report';
}

export function downloadMarkdown(filename: string, markdown: string): void {
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.hidden = true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export function buildReportMarkdown(
  casePackage: CasePackage,
  answerKey: AnswerKey,
  draft: ReportDraft,
  decisions: Decisions,
  result: Pick<GradingResult, 'score' | 'maximumScore'>,
  citations: Citations = {},
): string {
  const claimLines = casePackage.claims.map((claim) => {
    const answer = answerKey.find((entry) => entry.claimId === claim.id);
    const decision = decisions[claim.id];
    const keyEvidence = answer?.evidenceIds.join(', ') ?? 'None';
    const learnerEvidence = citations[claim.id]?.join(', ');
    const match = !decision
      ? ''
      : decision === answer?.expectedDecision
        ? ' · Matched the answer key'
        : ' · Differs from the answer key';
    return [
      `### ${claim.id} — ${escapeMarkdown(claim.statement)}`,
      `- Your decision: ${decision ? labelText(decision) : 'Not reviewed'}${match}`,
      `  - Your evidence: ${learnerEvidence ? escapeMarkdown(learnerEvidence) : 'None cited'}`,
      `- Answer key (exercise): expected ${answer ? labelText(answer.expectedDecision) : 'Not available'}`,
      `  - Answer-key evidence: ${keyEvidence}`,
      `  - Answer-key rationale: ${escapeMarkdown(answer?.rationale ?? 'Not available')}`,
    ].join('\n');
  });

  return [
    `# ${escapeMarkdown(draft.title || 'CaseForge investigation report')}`,
    '',
    `- Case: ${casePackage.id} · ${casePackage.title} · version ${casePackage.version}`,
    '- Scenario: Fictional, synthetic training data only',
    '- Prepared in: CaseForge formative investigation exercise',
    `- Claim-label score: ${result.score === null ? 'Not submitted' : `${result.score}/${result.maximumScore} (practice rubric only)`}`,
    '',
    ...(draft.initialRead.trim()
      ? ['## Initial read (before AI summary)', escapeMarkdown(draft.initialRead), '']
      : []),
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
