import type { ClaimResult, EvidenceDecision, Submission } from '../../cases/types';
import type { Attempt } from './attempt';

export const decisionOptions: {
  value: EvidenceDecision;
  label: string;
  shortLabel: string;
}[] = [
  { value: 'supported', label: 'Supported', shortLabel: 'Supports the claim' },
  {
    value: 'contradicted',
    label: 'Contradicted',
    shortLabel: 'Conflicts with the claim',
  },
  {
    value: 'not-established',
    label: 'Not established',
    shortLabel: 'More evidence needed',
  },
];

export const dispositionOptions = [
  'Suspicious activity — scope remains under investigation',
  'Probable malicious activity — impact not established',
  'Insufficient evidence to determine whether the activity was authorised',
  'Likely benign activity — further verification required',
  'Confirmed benign activity — no further action',
];

export const confidenceOptions = [
  'High for recorded events; limited for attribution and impact',
  'Moderate overall; several important evidence gaps remain',
  'Low; the supplied records do not establish the full activity chain',
];

export const citationCreditText: Record<ClaimResult['citationCredit'], string> = {
  full: 'Relevant records only',
  partial: 'Relevant records mixed with irrelevant ones',
  none: 'No relevant record cited',
};

export function submissionOf(attempt: Attempt): Submission {
  return { decisions: attempt.decisions, citations: attempt.citations };
}

export function confirmReset(): boolean {
  return window.confirm(
    'Reset this case? Your decisions, citations, and report draft for this case will be deleted from this browser.',
  );
}

export function offsetFrom(start: string, timestamp: string): string {
  const seconds = Math.max(0, Math.round((Date.parse(timestamp) - Date.parse(start)) / 1000));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const sec = seconds % 60;
  return `T+${[h, m, sec].map((part) => String(part).padStart(2, '0')).join(':')}`;
}

export function formatTimestamp(timestamp: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'medium',
    timeZone: 'UTC',
    hour12: false,
  }).format(new Date(timestamp));
}

export function labelText(label: EvidenceDecision): string {
  return decisionOptions.find((option) => option.value === label)?.label ?? label;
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

export function downloadFile(filename: string, content: string, type: string): void {
  const blob = new Blob([content], { type: `${type};charset=utf-8` });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.hidden = true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 1000);
}
