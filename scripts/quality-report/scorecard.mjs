import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { formatCount, normalizeCommandStatus } from './markdown.mjs';

export function commandStatus(checks, name) {
  if (!Array.isArray(checks)) {
    return 'unavailable';
  }
  return normalizeCommandStatus(checks.find((check) => check.name === name)?.status);
}

export function testNamed(tests, fragment) {
  return (
    tests?.find((test) => test.name.toLowerCase().includes(fragment.toLowerCase()))?.status ??
    'not verified'
  );
}

function completePassingTests(summary) {
  const counts = [summary?.total, summary?.passed, summary?.failed, summary?.skipped];
  return (
    ['available', 'passed'].includes(summary?.status) &&
    counts.every(Number.isSafeInteger) &&
    summary.total > 0 &&
    summary.passed === summary.total &&
    summary.failed === 0 &&
    summary.skipped === 0 &&
    (summary.flaky ?? 0) === 0
  );
}

function completeSourceEvidence(source) {
  const ciIdentityIncomplete =
    ['pull_request', 'push'].includes(source.eventName) && source.identityStatus !== 'verified';
  return (
    source.dirty === false &&
    Boolean(source.testedCheckoutSha) &&
    Boolean(source.sourceBranch) &&
    !['mismatch', 'unavailable'].includes(source.identityStatus) &&
    !ciIdentityIncomplete
  );
}

export function buildScorecard(report) {
  const check = (name) => commandStatus(report.commands, name);
  const unit = report.tests.unit;
  const e2e = report.tests.e2e;
  const accessibilityScanCount = Array.isArray(report.accessibility?.scans)
    ? report.accessibility.scans.length
    : 'unknown';
  const accessibilityCritical = formatCount(report.accessibility?.totals?.critical);
  const accessibilitySerious = formatCount(report.accessibility?.totals?.serious);
  const accessibilityModerate = formatCount(report.accessibility?.totals?.moderate);
  const accessibilityMinor = formatCount(report.accessibility?.totals?.minor);
  const audit = check('audit') === 'passed' && check('audit-production') === 'passed';
  const built = report.performance.web.status === 'available';
  const privacyJourney = testNamed(
    e2e.tests,
    'completes the full learner journey using only the keyboard',
  );
  const reportJourney = testNamed(e2e.tests, 'completes the Case 001 evidence-to-report journey');
  const libraryJourney = testNamed(e2e.tests, 'opens the AI agent trace case from the library');
  const testSummaries = [unit, e2e];
  const functionalStatus = testSummaries.some(
    (summary) => summary?.status === 'failed' || summary?.failed > 0,
  )
    ? 'needs attention'
    : testSummaries.some((summary) => !summary || summary.status === 'unavailable')
      ? 'unavailable'
      : completeSourceEvidence(report.source) &&
          testSummaries.every((summary) => completePassingTests(summary))
        ? 'automated evidence'
        : 'incomplete';

  return [
    {
      area: 'Product completeness',
      status: 'partial',
      evidence: `CF-001 evidence-to-report browser journey: ${reportJourney}; case library to agent trace: ${libraryJourney}.`,
      remaining: 'Representative learners and instructors must validate the case workflows.',
    },
    {
      area: 'Functional correctness',
      status: functionalStatus,
      evidence: `Unit/component tests: ${unit?.passed ?? 'unavailable'} passed of ${unit?.total ?? 'unavailable'}; browser tests: ${e2e?.passed ?? 'unavailable'} passed of ${e2e?.total ?? 'unavailable'}.`,
      remaining: 'Automated paths do not establish learner outcomes.',
    },
    {
      area: 'UX and visual quality',
      status: 'partial',
      evidence: `Responsive and keyboard journeys are covered by browser tests; keyboard journey status: ${privacyJourney}.`,
      remaining:
        'Representative learner usability review and real-device visual review are not verified.',
    },
    {
      area: 'Accessibility',
      status: report.accessibility.status,
      evidence:
        report.accessibility.status === 'available' && Array.isArray(report.accessibility.scans)
          ? `${accessibilityScanCount} axe page-state scans; ${accessibilityCritical} critical, ${accessibilitySerious} serious, ${accessibilityModerate} moderate, and ${accessibilityMinor} minor violations.`
          : (report.accessibility.reason ?? 'scan records are missing or malformed'),
      remaining:
        'Manual screen-reader review is not verified; automated scans do not establish WCAG conformance.',
    },
    {
      area: 'Security and privacy',
      status: audit && privacyJourney === 'passed' ? 'automated checks passed' : 'needs attention',
      evidence: `Full npm audit: ${check('audit')}; production audit: ${check('audit-production')}; browser privacy journey: ${privacyJourney}.`,
      remaining: 'Automated checks do not replace human security review.',
    },
    {
      area: 'Training content accuracy',
      status: 'not verified',
      evidence:
        'The automated suite checks synthetic training material. Subject-matter review requires independent evidence.',
      remaining:
        'Independent qualified SOC practitioner review and answer-key reproduction are outstanding.',
    },
    {
      area: 'Application performance',
      status: built ? 'bundle measured' : 'not verified',
      evidence: built
        ? `Production HTML/CSS/JavaScript sizes and gzip sizes are recorded; web build duration: ${report.performance.buildDurationMs ?? 'unavailable'} ms; desktop installer build duration: ${report.performance.desktopBuildDurationMs ?? 'unavailable'} ms.`
        : 'Production build assets were unavailable.',
      remaining:
        'No runtime performance budget or real-device performance measurement is established.',
    },
    {
      area: 'Architecture and maintainability',
      status:
        check('lint') === 'passed' && check('typecheck') === 'passed'
          ? 'automated checks passed'
          : 'needs attention',
      evidence: `Lint: ${check('lint')}; TypeScript: ${check('typecheck')}; Cargo formatting/metadata: ${check('cargo-format')}/${check('cargo-metadata')}.`,
      remaining: 'No independent architecture review was performed by this command.',
    },
    {
      area: 'Offline reliability',
      status:
        report.desktop.offlineStatus === 'passed' ? 'owner evidence supplied' : 'not verified',
      evidence: `Owner OS-level offline learner-flow/export check: ${report.desktop.offlineStatus}; renderer offline emulation: ${report.desktop.rendererOfflineStatus}.`,
      remaining:
        'Renderer offline emulation is not an OS-level network-disconnection test; owner verification remains required.',
    },
    {
      area: 'Installer reliability',
      status:
        report.desktop.installer.status === 'available' &&
        report.desktop.uiEvidence.status === 'verified'
          ? 'artifact and installed UI measured'
          : report.desktop.installer.status === 'available'
            ? 'artifact measured'
            : 'not verified',
      evidence:
        report.desktop.installer.status === 'available'
          ? `${report.desktop.installer.filename}: ${report.desktop.installer.bytes} bytes; signature: ${report.desktop.installer.signatureStatus}; build: ${report.desktop.installer.buildStatus}; install/startup workflow: ${report.desktop.installerSmokeStatus}; startup smoke: ${report.desktop.installer.startupSmokeStatus}; hosted UI smoke: ${report.desktop.hostedUiSmokeStatus}; owner-run UI evidence: ${report.desktop.ownerUiEvidenceStatus}; evidence validation: ${report.desktop.uiEvidence.status}.`
          : report.desktop.installer.reason,
      remaining: 'Actual OS-level offline use and owner visual review remain unverified.',
    },
    {
      area: 'Testing and regression stability',
      status: [unit, e2e].some((summary) => summary?.status === 'failed' || summary?.failed > 0)
        ? 'needs attention'
        : unit?.status === 'passed' && e2e?.status === 'passed'
          ? 'automated checks passed'
          : 'incomplete',
      evidence: `Unit/component tests: ${unit?.total ?? 'unavailable'}; browser tests: ${e2e?.total ?? 'unavailable'}; skipped counts are reported separately.`,
      remaining: 'This report is one evaluation; it does not establish a long-term flake rate.',
    },
    {
      area: 'Documentation',
      status: check('format') === 'passed' ? 'format checked' : 'needs attention',
      evidence: `Documentation and implementation formatting command: ${check('format')}.`,
      remaining: 'Product-owner review of claims and release documentation remains separate.',
    },
    {
      area: 'Genuine learner experience',
      status: 'not verified',
      evidence: 'No external learner or instructor feedback is collected by this evaluation.',
      remaining:
        'Conduct voluntary, consent-based feedback sessions using the documented protocol.',
    },
  ];
}

function summarizeAccessibility(scans) {
  if (!Array.isArray(scans) || scans.length === 0) {
    return {
      status: 'unavailable',
      reason: 'No accessibility scan result files were produced.',
      scans: [],
      totals: { critical: 0, serious: 0, moderate: 0, minor: 0 },
    };
  }

  const totals = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  for (const scan of scans) {
    if (!Array.isArray(scan.violations)) {
      throw new Error(`Accessibility scan "${scan.state ?? 'unknown'}" has no violations array.`);
    }
    for (const violation of scan.violations) {
      if (Object.hasOwn(totals, violation.impact)) {
        totals[violation.impact] += 1;
      }
    }
  }

  return { status: 'available', scans, totals };
}

export async function readAccessibilityScans(outputDirectory) {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- lists this run's own output folder.
  const files = await readdir(outputDirectory);
  const paths = files.filter((name) => name.startsWith('accessibility-') && name.endsWith('.json'));
  const scans = await Promise.all(
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- reads scan files listed from this run's own output folder.
    paths.map(async (name) => JSON.parse(await readFile(join(outputDirectory, name), 'utf8'))),
  );
  return summarizeAccessibility(scans);
}
