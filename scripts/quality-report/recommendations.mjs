export function buildRecommendations(report) {
  const recommendations = [];
  const failedChecks = Array.isArray(report.commands)
    ? report.commands.filter((check) => check.status !== 'passed')
    : [];
  const accessibilityCritical =
    Number.isSafeInteger(report.accessibility?.totals?.critical) &&
    report.accessibility.totals.critical >= 0
      ? report.accessibility.totals.critical
      : 0;
  const accessibilitySerious =
    Number.isSafeInteger(report.accessibility?.totals?.serious) &&
    report.accessibility.totals.serious >= 0
      ? report.accessibility.totals.serious
      : 0;
  const accessibilityModerate =
    Number.isSafeInteger(report.accessibility?.totals?.moderate) &&
    report.accessibility.totals.moderate >= 0
      ? report.accessibility.totals.moderate
      : 0;
  const accessibilityMinor =
    Number.isSafeInteger(report.accessibility?.totals?.minor) &&
    report.accessibility.totals.minor >= 0
      ? report.accessibility.totals.minor
      : 0;

  if (failedChecks.some((check) => ['audit', 'audit-production'].includes(check.name))) {
    recommendations.push({
      priority: 'high',
      recommendation: 'Resolve or explicitly triage the failing dependency audit before merge.',
      evidence: 'One or both required npm audit commands did not pass.',
    });
  }
  if (
    failedChecks.some((check) => ['unit', 'e2e', 'build', 'lint', 'typecheck'].includes(check.name))
  ) {
    recommendations.push({
      priority: 'high',
      recommendation: 'Fix the failing application check and rerun the complete evaluation.',
      evidence: failedChecks.map((check) => `${check.command}: ${check.status}`).join('; '),
    });
  }
  if ([report.tests.unit, report.tests.e2e].some((summary) => summary?.flaky > 0)) {
    const flakyCount = [report.tests.unit, report.tests.e2e].reduce(
      (total, summary) => total + (summary?.flaky ?? 0),
      0,
    );
    recommendations.push({
      priority: 'medium',
      recommendation:
        'Investigate flaky test retries and rerun the affected journey; a retried pass is not a clean stability result.',
      evidence: `${flakyCount} flaky browser retries were observed; flaky passes are not classified as hard product failures.`,
    });
  }
  if (
    [report.tests.unit, report.tests.e2e].some((summary) => !summary || summary.status !== 'passed')
  ) {
    recommendations.push({
      priority: 'medium',
      recommendation:
        'Restore complete, passing unit/component and browser test evidence before describing functional correctness as verified.',
      evidence: `Unit/component tests: ${report.tests.unit?.status ?? 'unavailable'}; browser tests: ${report.tests.e2e?.status ?? 'unavailable'}.`,
    });
  }
  if (report.source.dirty !== false) {
    recommendations.push({
      priority: 'medium',
      recommendation:
        'Commit or discard working-tree changes and rerun the evaluation against a clean source revision.',
      evidence: `Working tree dirty: ${report.source.dirty === null ? 'not verified' : 'yes'}; dirty paths: ${report.source.dirtyPathCount ?? 'unavailable'}.`,
    });
  }
  if (
    ['mismatch', 'unavailable'].includes(report.source.identityStatus) ||
    (['pull_request', 'push'].includes(report.source.eventName) &&
      report.source.identityStatus !== 'verified')
  ) {
    recommendations.push({
      priority: 'medium',
      recommendation:
        'Verify the GitHub Actions checkout SHA and event-specific source SHA before treating this report as reproducible.',
      evidence: `CI source identity status: ${report.source.identityStatus ?? 'unavailable'}; ${report.source.identityReason ?? 'source identity evidence is incomplete'}`,
    });
  }
  if (report.commands.find((check) => check.name === 'desktop-ui')?.status === 'failed') {
    recommendations.push({
      priority: 'high',
      recommendation:
        'Investigate the installed WebView2 UI smoke failure before accepting the desktop artifact.',
      evidence: 'The installed-app browser journey did not complete successfully.',
    });
  }
  if (report.desktop.uiEvidence.status === 'invalid') {
    recommendations.push({
      priority: 'high',
      recommendation:
        'Correct the installed UI evidence provenance or binary/source binding before accepting the desktop artifact.',
      evidence: report.desktop.uiEvidence.reason,
    });
  }
  if (['failure', 'failed'].includes(report.desktop.installerSmokeStatus.toLowerCase())) {
    recommendations.push({
      priority: 'high',
      recommendation:
        'Investigate the fresh Windows installer installation and startup smoke before accepting the desktop artifact.',
      evidence: `Installer installation/startup workflow status: ${report.desktop.installerSmokeStatus}.`,
    });
  }
  if (accessibilityCritical + accessibilitySerious > 0) {
    recommendations.push({
      priority: 'high',
      recommendation:
        'Review and correct serious or critical axe findings before accepting the change.',
      evidence: `${accessibilityCritical} critical and ${accessibilitySerious} serious findings.`,
    });
  }
  if (accessibilityModerate + accessibilityMinor > 0) {
    recommendations.push({
      priority: 'medium',
      recommendation:
        'Review moderate and minor axe findings and decide whether each is a real learner barrier.',
      evidence: `${accessibilityModerate} moderate and ${accessibilityMinor} minor findings.`,
    });
  }
  if (report.desktop.installer.status !== 'available') {
    recommendations.push({
      priority: 'medium',
      recommendation:
        'Run the Windows installer workflow and review its exact artifact and startup evidence.',
      evidence: report.desktop.installer.reason,
    });
  }
  if (report.desktop.offlineStatus !== 'passed') {
    recommendations.push({
      priority: 'medium',
      recommendation:
        'Verify the installed desktop application can complete the learner journey and export a report offline.',
      evidence: `Owner OS-level offline check: ${report.desktop.offlineStatus}; renderer emulation: ${report.desktop.rendererOfflineStatus}.`,
    });
  }
  recommendations.push({
    priority: 'medium',
    recommendation:
      'Arrange independent practitioner, screen-reader, and voluntary learner reviews.',
    evidence: 'These human evaluations are not established by automated checks.',
  });

  const priorityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
  return recommendations
    .map((recommendation, index) => ({ recommendation, index }))
    .sort(
      (left, right) =>
        priorityOrder[left.recommendation.priority] -
          priorityOrder[right.recommendation.priority] || left.index - right.index,
    )
    .map(({ recommendation }) => recommendation);
}

export function compareBaseline(current, baseline) {
  if (baseline?.unavailableReason) {
    return { status: 'unavailable', reason: baseline.unavailableReason, changes: [] };
  }
  if (!baseline || typeof baseline !== 'object') {
    return {
      status: 'unavailable',
      reason: 'No previous machine-readable baseline was provided.',
      changes: [],
    };
  }

  const baselineValidationErrors = [];
  const readBaselineCount = (value, label) => {
    if (value === undefined) {
      return null;
    }
    if (!Number.isSafeInteger(value) || value < 0) {
      baselineValidationErrors.push(`${label} is invalid`);
      return null;
    }
    return value;
  };
  const readBaselineBytes = (value, label) => {
    if (value === undefined) {
      return null;
    }
    if (!Number.isSafeInteger(value) || value < 0) {
      baselineValidationErrors.push(`${label} is invalid`);
      return null;
    }
    return value;
  };

  const currentChecks = new Map(current.commands.map((check) => [check.name, check.status]));
  const previousChecks =
    baseline.checks && typeof baseline.checks === 'object' && !Array.isArray(baseline.checks)
      ? baseline.checks
      : {};
  const changes = Object.entries(previousChecks).flatMap(([name, previous]) => {
    const now = currentChecks.get(name);
    if (typeof previous !== 'string') {
      baselineValidationErrors.push(`Baseline check "${name}" status is invalid`);
      return [];
    }
    return now && now !== previous ? [{ area: name, before: previous, after: now }] : [];
  });

  for (const [label, currentSummary, previousSummary] of [
    ['unit tests', current.tests.unit, baseline.tests?.unit],
    ['browser tests', current.tests.e2e, baseline.tests?.e2e],
  ]) {
    if (
      currentSummary?.status === 'available' &&
      previousSummary &&
      typeof previousSummary === 'object'
    ) {
      const previousPassed = readBaselineCount(previousSummary.passed, `${label} passed`);
      const previousTotal = readBaselineCount(previousSummary.total, `${label} total`);
      if (previousPassed === null || previousTotal === null) {
        continue;
      }
      changes.push({
        area: label,
        before: `${previousPassed}/${previousTotal} passed`,
        after: `${currentSummary.passed}/${currentSummary.total} passed; ${currentSummary.skipped} skipped`,
      });
    } else if (currentSummary?.status === 'available' && previousSummary !== undefined) {
      baselineValidationErrors.push(`Baseline ${label} summary is malformed`);
    }
  }

  for (const type of ['html', 'css', 'js']) {
    const before = readBaselineBytes(
      // eslint-disable-next-line security/detect-object-injection -- type comes from the fixed html, css and js list.
      baseline.performance?.web?.totals?.[type]?.bytes,
      `${type.toUpperCase()} bytes`,
    );
    // eslint-disable-next-line security/detect-object-injection -- type comes from the fixed html, css and js list.
    const after = current.performance?.web?.totals?.[type]?.bytes;
    if (before !== null && Number.isSafeInteger(after) && after >= 0) {
      changes.push({
        area: `${type.toUpperCase()} bytes`,
        before,
        after,
        delta: after - before,
      });
    }
  }

  if (
    baseline.accessibility?.axe === 'not measured' &&
    current.accessibility?.status === 'available'
  ) {
    changes.push({
      area: 'axe accessibility scans',
      before: 'not measured',
      after: `${current.accessibility.scans.length} scans; ${current.accessibility.totals.critical} critical, ${current.accessibility.totals.serious} serious, ${current.accessibility.totals.moderate} moderate, ${current.accessibility.totals.minor} minor violations`,
    });
  }
  if (
    baseline.desktop?.installerArtifact === 'not supplied in baseline run' &&
    current.desktop?.installer?.status === 'available'
  ) {
    changes.push({
      area: 'Windows installer artifact',
      before: 'not supplied',
      after: `${current.desktop.installer.bytes} bytes; ${current.desktop.installer.sha256}`,
    });
  }

  if (baselineValidationErrors.length) {
    const uniqueValidationErrors = [...new Set(baselineValidationErrors)];
    return {
      status: 'unavailable',
      baselineCommit: baseline.sourceCommit ?? null,
      baselineCapturedAt: baseline.capturedAt ?? null,
      reason: `Malformed baseline values were ignored: ${uniqueValidationErrors.join('; ')}`,
      changes: [],
    };
  }

  return {
    status: changes.length > 0 ? 'compared' : 'no comparable measurements',
    baselineCommit: baseline.sourceCommit ?? null,
    baselineCapturedAt: baseline.capturedAt ?? null,
    changes,
  };
}
