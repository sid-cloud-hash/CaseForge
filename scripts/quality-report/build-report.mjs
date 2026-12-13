import { isVerifiedDesktopUiEvidence } from '../desktop-ui-evidence.mjs';
import { reportSchemaVersion } from './constants.mjs';
import { buildRecommendations, compareBaseline } from './recommendations.mjs';
import { buildScorecard, testNamed } from './scorecard.mjs';

export function buildQualityReport(input) {
  const verifiedUiEvidence = isVerifiedDesktopUiEvidence(input.desktopUiEvidence);
  const uiCommand = input.commands.find((check) => check.name === 'desktop-ui');
  const hostedUiPassed =
    input.hostedExecution &&
    uiCommand?.status === 'passed' &&
    verifiedUiEvidence &&
    input.desktopUiEvidence.mode === 'hosted';
  const report = {
    schemaVersion: reportSchemaVersion,
    generatedAt: input.generatedAt,
    source: input.source,
    githubActionsRunUrl: input.githubActionsRunUrl,
    status: 'passed',
    automationStatus: 'passed',
    releaseReadiness: {
      status: 'blocked',
      reason:
        'Owner release approval and outstanding manual verification are not established by this report.',
    },
    commands: input.commands,
    tests: { unit: input.tests.unit, e2e: input.tests.e2e },
    accessibility: input.accessibility,
    dependencyAudits: {
      full: input.commands.find((check) => check.name === 'audit') ?? null,
      production: input.commands.find((check) => check.name === 'audit-production') ?? null,
    },
    performance: {
      web: input.webAssets,
      buildDurationMs: input.commands.find((check) => check.name === 'build')?.durationMs ?? null,
      desktopBuildDurationMs: input.desktopBuildDurationMs ?? null,
    },
    desktop: {
      installer: input.installer,
      buildStatus: input.desktopBuildStatus,
      installerSmokeStatus: input.installerSmokeStatus ?? 'not performed in this workflow',
      startupSmokeStatus: input.startupSmokeStatus,
      hostedUiSmokeStatus: hostedUiPassed
        ? 'passed'
        : input.hostedExecution && uiCommand?.status === 'failed'
          ? 'failed'
          : input.hostedExecution && input.desktopUiEvidence?.status === 'invalid'
            ? 'invalid evidence'
            : 'not run',
      ownerUiEvidenceStatus:
        verifiedUiEvidence && input.desktopUiEvidence.mode === 'owner'
          ? 'owner-run evidence passed for identical binary'
          : !input.hostedExecution &&
              input.commands.find((check) => check.name === 'desktop-ui')?.status === 'failed'
            ? 'failed'
            : !input.hostedExecution && input.desktopUiEvidence?.status === 'invalid'
              ? 'invalid (not accepted)'
              : 'not supplied',
      uiEvidence: verifiedUiEvidence
        ? {
            status: 'verified',
            schemaVersion: input.desktopUiEvidence.schemaVersion,
            mode: input.desktopUiEvidence.mode,
            trust:
              input.desktopUiEvidence.mode === 'owner'
                ? 'Unsigned owner-generated receipt; hashes and metadata are consistent, but UI execution is not cryptographically attested.'
                : 'Unsigned receipt produced in this GitHub Actions run; provenance is based on the successful workflow command and matching run metadata.',
            completedAt: input.desktopUiEvidence.completedAt,
            source: input.desktopUiEvidence.source,
            artifact: input.desktopUiEvidence.artifact,
            execution: input.desktopUiEvidence.execution,
            checks: input.desktopUiEvidence.checks,
            network: input.desktopUiEvidence.network,
          }
        : {
            status: input.desktopUiEvidence?.status === 'invalid' ? 'invalid' : 'not run',
            reason:
              input.desktopUiEvidence?.reason ??
              'No hash-bound installed UI evidence was supplied.',
          },
      rendererOfflineStatus: input.rendererOfflineStatus ?? 'not performed in this workflow',
      offlineStatus: input.ownerOfflineStatus ?? 'not verified',
    },
    privacy: {
      status:
        testNamed(
          input.tests.e2e.tests,
          'completes the full learner journey using only the keyboard',
        ) === 'passed'
          ? 'automated browser journey passed'
          : 'not verified',
      evidenceTest: testNamed(
        input.tests.e2e.tests,
        'completes the full learner journey using only the keyboard',
      ),
      note: 'The browser journey checks external requests, browser storage, cookies, and local report export.',
    },
    manualChecks: [
      {
        check: 'Qualified SOC practitioner review of included training cases',
        status: 'not verified',
      },
      { check: 'Manual screen-reader review', status: 'not verified' },
      { check: 'Owner visual review of installed Windows application', status: 'not verified' },
      {
        check: 'Hosted installed WebView2 UI smoke via Tauri W3C WebDriver',
        status: hostedUiPassed
          ? 'passed'
          : input.hostedExecution && uiCommand?.status === 'failed'
            ? 'failed'
            : 'not run',
      },
      {
        check: 'Owner-run installed UI evidence for identical installer and executable',
        status:
          verifiedUiEvidence && input.desktopUiEvidence.mode === 'owner'
            ? 'owner-run evidence passed for identical binary'
            : 'not supplied',
      },
      {
        check: 'Installed WebView2 renderer offline emulation',
        status: input.rendererOfflineStatus ?? 'not performed in this workflow',
      },
      {
        check: 'Complete installed-app offline learner flow and report export',
        status: input.ownerOfflineStatus ?? 'not verified',
      },
      { check: 'Voluntary external learner/instructor feedback', status: 'not collected' },
      { check: 'Firefox and WebKit browser verification', status: 'not run' },
    ],
  };

  const commandFailures = report.commands.some((check) => check.status === 'failed');
  const commandUnavailable = report.commands.some((check) => check.status === 'unavailable');
  const tests = [report.tests.unit, report.tests.e2e];
  const testFailures = tests.some((summary) => summary?.status === 'failed' || summary?.failed > 0);
  const testSkipped = tests.some((summary) => summary?.skipped > 0);
  const testCountsIncomplete = tests.some((summary) => {
    if (!summary || summary.status === 'unavailable') return false;
    const counts = [summary.total, summary.passed, summary.failed, summary.skipped];
    return (
      !counts.every(Number.isSafeInteger) ||
      counts.some((count) => count < 0) ||
      summary.total === 0 ||
      summary.passed + summary.failed + summary.skipped !== summary.total
    );
  });
  const axeFindings = report.accessibility.totals.critical + report.accessibility.totals.serious;
  const testIncomplete = tests.some(
    (summary) => !summary || ['unavailable', 'incomplete'].includes(summary.status),
  );
  const testFlaky = tests.some((summary) => (summary?.flaky ?? 0) > 0);
  const ciSourceIdentityIncomplete =
    ['pull_request', 'push'].includes(report.source.eventName) &&
    report.source.identityStatus !== 'verified';
  const installedUiEvidenceIncomplete =
    report.desktop.installer.status === 'available' &&
    (input.hostedExecution ? !hostedUiPassed : report.desktop.uiEvidence.status !== 'verified');
  const attemptedUiEvidenceIncomplete =
    Boolean(uiCommand) &&
    (input.hostedExecution ? !hostedUiPassed : report.desktop.uiEvidence.status !== 'verified');
  const incompleteEvidence =
    report.accessibility.status !== 'available' ||
    commandUnavailable ||
    testSkipped ||
    testFlaky ||
    testCountsIncomplete ||
    testIncomplete ||
    attemptedUiEvidenceIncomplete ||
    report.desktop.uiEvidence.status === 'invalid' ||
    (input.windowsInstallerExpected && report.desktop.installer.status !== 'available') ||
    report.source.dirty !== false ||
    report.source.identityStatus === 'mismatch' ||
    report.source.identityStatus === 'unavailable' ||
    ciSourceIdentityIncomplete;
  const desktopFailure = [
    report.desktop.buildStatus,
    report.desktop.installerSmokeStatus,
    report.desktop.startupSmokeStatus,
  ].some((status) => ['failure', 'failed', 'cancelled'].includes(status.toLowerCase()));
  const desktopSkipped = [
    report.desktop.installerSmokeStatus,
    report.desktop.buildStatus,
    report.desktop.startupSmokeStatus,
  ].some((status) => ['skipped', 'not run'].includes(status.toLowerCase()));
  report.baselineComparison = compareBaseline(report, input.baseline);
  const sourceUnavailable = !report.source.testedCheckoutSha || !report.source.sourceBranch;

  report.automationStatus =
    commandFailures || testFailures || axeFindings > 0 || desktopFailure
      ? 'failed'
      : incompleteEvidence ||
          desktopSkipped ||
          sourceUnavailable ||
          report.baselineComparison.status !== 'compared'
        ? 'incomplete'
        : 'passed';
  report.status =
    report.automationStatus === 'passed' && installedUiEvidenceIncomplete
      ? 'incomplete'
      : report.automationStatus;
  report.scorecard = buildScorecard(report);
  report.recommendations = buildRecommendations(report);

  return report;
}
