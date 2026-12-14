import { gradeCase } from '../../cases/grading';
import type { CasePackage, EvidenceDecision } from '../../cases/types';

export type StepId = 'brief' | 'evidence' | 'claims' | 'results' | 'report';

export interface ReportDraft {
  title: string;
  disposition: string;
  confidence: string;
  findings: string;
  nextSteps: string;
  limitations: string;
}

export interface Attempt {
  step: StepId;
  selectedEvidenceId: string;
  decisions: Partial<Record<string, EvidenceDecision>>;
  citations: Partial<Record<string, string[]>>;
  isSubmitted: boolean;
  rememberReport: boolean;
  report: ReportDraft;
}

const steps: StepId[] = ['brief', 'evidence', 'claims', 'results', 'report'];
const labels: EvidenceDecision[] = ['supported', 'contradicted', 'not-established'];
const reportFields: (keyof ReportDraft)[] = [
  'title',
  'disposition',
  'confidence',
  'findings',
  'nextSteps',
  'limitations',
];
const isReportField = (key: string): key is keyof ReportDraft =>
  (reportFields as string[]).includes(key);
const prefix = 'caseforge:attempt:';

export function storageKey(pkg: CasePackage): string {
  return `${prefix}${pkg.id}@${pkg.version}`;
}

export function newAttempt(pkg: CasePackage): Attempt {
  return {
    step: 'brief',
    selectedEvidenceId: pkg.evidence[0]?.id ?? '',
    decisions: {},
    citations: {},
    isSubmitted: false,
    rememberReport: false,
    report: {
      title: `${pkg.id} investigation report`,
      disposition: '',
      confidence: '',
      findings: '',
      nextSteps: '',
      limitations: '',
    },
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Rebuild untrusted browser data and files from known fields only. */
export function parseAttempt(
  pkg: CasePackage,
  raw: string | null,
  source: 'browser' | 'progress-file' = 'browser',
): Attempt | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data)) return null;

  const attempt = newAttempt(pkg);
  const claimIds = new Set(pkg.claims.map((claim) => claim.id));
  const evidenceIds = new Set(pkg.evidence.map((record) => record.id));

  if (steps.includes(data.step as StepId)) attempt.step = data.step as StepId;
  if (evidenceIds.has(data.selectedEvidenceId as string)) {
    attempt.selectedEvidenceId = data.selectedEvidenceId as string;
  }
  if (isRecord(data.decisions)) {
    // Object.fromEntries defines own properties, so a crafted key such as
    // "__proto__" cannot reach the prototype even if it passed the filter.
    attempt.decisions = Object.fromEntries(
      Object.entries(data.decisions).filter(
        (entry): entry is [string, EvidenceDecision] =>
          claimIds.has(entry[0]) && labels.includes(entry[1] as EvidenceDecision),
      ),
    );
  }
  if (isRecord(data.citations)) {
    attempt.citations = Object.fromEntries(
      Object.entries(data.citations)
        .filter(
          (entry): entry is [string, unknown[]] =>
            claimIds.has(entry[0]) && Array.isArray(entry[1]),
        )
        .map(([claimId, value]) => [
          claimId,
          value.filter((id): id is string => typeof id === 'string' && evidenceIds.has(id)),
        ]),
    );
  }
  // Earlier versions already retained report prose. Preserve previously saved drafts.
  const fromFile = source === 'progress-file';
  const legacyReport = !fromFile && data.rememberReport === undefined && isRecord(data.report);
  // A portable copy contains the draft, not consent to save it on this device.
  attempt.rememberReport = !fromFile && data.rememberReport === true;
  if ((fromFile || legacyReport || attempt.rememberReport) && isRecord(data.report)) {
    const defaults = new Map<string, string>(Object.entries(attempt.report));
    const saved = Object.entries(data.report).filter(
      (entry): entry is [keyof ReportDraft, string] =>
        isReportField(entry[0]) && typeof entry[1] === 'string',
    );
    if (legacyReport && saved.some(([field, value]) => value !== defaults.get(field))) {
      attempt.rememberReport = true;
    }
    attempt.report = {
      ...attempt.report,
      ...Object.fromEntries(saved.map(([field, value]) => [field, value.slice(0, 4000)])),
    };
  }
  attempt.isSubmitted =
    data.isSubmitted === true && Object.keys(attempt.decisions).length === pkg.claims.length;
  if (!attempt.isSubmitted && (attempt.step === 'results' || attempt.step === 'report')) {
    attempt.step = 'claims';
  }

  return attempt;
}

// Storage can throw (private browsing, quota, disabled); the exercise must still work without it.
export function loadAttempt(pkg: CasePackage): Attempt | null {
  try {
    return parseAttempt(pkg, window.localStorage.getItem(storageKey(pkg)));
  } catch {
    return null;
  }
}

export function saveAttempt(pkg: CasePackage, attempt: Attempt): boolean {
  try {
    window.localStorage.setItem(
      storageKey(pkg),
      JSON.stringify({
        ...attempt,
        report: attempt.rememberReport ? attempt.report : undefined,
      }),
    );
    return true;
  } catch {
    return false;
  }
}

export function clearAttempt(pkg: CasePackage): boolean {
  try {
    window.localStorage.removeItem(storageKey(pkg));
    return true;
  } catch {
    return false;
  }
}

/** Removes every CaseForge attempt, including those for older case versions. */
export function clearAllAttempts(): boolean {
  try {
    Object.keys(window.localStorage)
      .filter((key) => key.startsWith(prefix))
      .forEach((key) => {
        window.localStorage.removeItem(key);
      });
    return true;
  } catch {
    return false;
  }
}

export type Progress = 'not-started' | 'in-progress' | 'submitted';

export function attemptProgress(pkg: CasePackage): Progress {
  const attempt = loadAttempt(pkg);
  if (!attempt) return 'not-started';
  return attempt.isSubmitted ? 'submitted' : 'in-progress';
}

/** Score of the saved attempt, or null when nothing has been submitted. */
export function attemptScore(pkg: CasePackage): number | null {
  const attempt = loadAttempt(pkg);
  return attempt?.isSubmitted ? gradeCase(pkg, attempt).score : null;
}

const fileFormat = 'caseforge-attempt';

/** Portable copy of one attempt, so a learner can back up or move their work between browsers. */
export function exportAttempt(pkg: CasePackage, attempt: Attempt): string {
  return JSON.stringify(
    { format: fileFormat, formatVersion: 1, caseId: pkg.id, caseVersion: pkg.version, attempt },
    null,
    2,
  );
}

/** Imported files are untrusted: the case must match and the attempt is rebuilt via parseAttempt. */
export function importAttempt(
  pkg: CasePackage,
  text: string,
): { attempt: Attempt } | { error: string } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { error: 'That file is not valid JSON.' };
  }
  if (!isRecord(data) || data.format !== fileFormat) {
    return { error: 'That file is not a CaseForge progress file.' };
  }
  if (data.caseId !== pkg.id) {
    return { error: `That file is for case ${String(data.caseId)}, not ${pkg.id}.` };
  }
  if (data.caseVersion !== pkg.version) {
    return {
      error: `That file was saved for version ${String(data.caseVersion)} of this case; the current version is ${pkg.version}. Start fresh instead.`,
    };
  }
  const attempt = parseAttempt(pkg, JSON.stringify(data.attempt ?? null), 'progress-file');
  return attempt ? { attempt } : { error: 'That file contains no readable progress.' };
}
