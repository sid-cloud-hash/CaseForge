import type { CasePackage } from '../../cases/types';

export interface ReportCheck {
  id: string;
  message: string;
}

interface ReportText {
  findings: string;
  limitations: string;
  nextSteps?: string;
}

const evidenceIdPattern = /\bEVT-\d+\b/gi;

/**
 * Deterministic, explainable checks on the learner's own report text.
 * They flag likely problems; they do not score the report.
 */
export function checkReport(pkg: CasePackage, report: ReportText): ReportCheck[] {
  const checks: ReportCheck[] = [];
  const known = new Set(pkg.evidence.map((record) => record.id));
  const findingsCitations = report.findings.match(evidenceIdPattern) ?? [];
  const sections = [
    ['findings', report.findings],
    ['limitations', report.limitations],
    ['next steps', report.nextSteps ?? ''],
  ] as const;

  if (report.findings.trim() === '') {
    checks.push({
      id: 'findings-empty',
      message: 'Findings are empty. Record what the evidence shows.',
    });
  } else if (findingsCitations.length === 0) {
    checks.push({
      id: 'no-citations',
      message:
        'Findings cite no evidence IDs. Reference the records (for example EVT-…) behind each statement.',
    });
  }

  const reported = new Set<string>();
  for (const [section, text] of sections) {
    for (const match of text.match(evidenceIdPattern) ?? []) {
      const id = match.toUpperCase();
      if (!known.has(id) && !reported.has(id)) {
        checks.push({
          id: `unknown-${id}`,
          message: `${id} is not in this evidence pack. Check the citation in your ${section}.`,
        });
        reported.add(id);
      }
    }
  }

  if (report.limitations.trim() === '') {
    checks.push({
      id: 'limitations-empty',
      message: 'Limitations are empty. State which evidence is missing and what remains unknown.',
    });
  }

  const prose = `${report.findings}\n${report.limitations}`;
  pkg.reportGuidance.overclaimChecks.forEach((check, index) => {
    if (new RegExp(check.pattern, 'i').test(prose)) {
      checks.push({ id: `overclaim-${index}`, message: check.message });
    }
  });

  return checks;
}
