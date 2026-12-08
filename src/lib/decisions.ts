import type { EvidenceDecision } from '../cases/types';

export const decisionOptions: { value: EvidenceDecision; label: string; shortLabel: string }[] = [
  { value: 'supported', label: 'Supported', shortLabel: 'Supports the claim' },
  { value: 'contradicted', label: 'Contradicted', shortLabel: 'Conflicts with the claim' },
  { value: 'not-established', label: 'Not established', shortLabel: 'More evidence needed' },
];

export function labelText(label: EvidenceDecision): string {
  return decisionOptions.find((option) => option.value === label)?.label ?? label;
}

/** Learner-selected evidence IDs per claim. In memory only; never scored. */
export type Citations = Partial<Record<string, string[]>>;
