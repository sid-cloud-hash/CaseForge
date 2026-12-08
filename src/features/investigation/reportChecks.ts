import type { CasePackage } from '../../cases/types';

export interface ReportCheck {
  id: string;
  message: string;
}

interface ReportText {
  findings: string;
  limitations: string;
}

const evidenceIdPattern = /\bEVT-\d+\b/gi;

/**
 * Deterministic, explainable checks on the learner's own report text.
 * They flag likely problems; they do not score the report.
 */
export function checkReport(pkg: CasePackage, report: ReportText): ReportCheck[] {
  const checks: ReportCheck[] = [];
  const known = new Set(pkg.evidence.map((record) => record.id));
  const cited = [
    ...new Set((report.findings.match(evidenceIdPattern) ?? []).map((id) => id.toUpperCase())),
  ];

  if (report.findings.trim() === '') {
    checks.push({
      id: 'findings-empty',
      message: 'Findings are empty. Record what the evidence shows.',
    });
  } else if (cited.length === 0) {
    checks.push({
      id: 'no-citations',
      message:
        'Findings cite no evidence IDs. Reference the records (for example EVT-…) behind each statement.',
    });
  }

  for (const id of cited.filter((value) => !known.has(value))) {
    checks.push({ id: `unknown-${id}`, message: `${id} is not in this evidence pack.` });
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
