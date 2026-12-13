import { commandStatus } from './scorecard.mjs';

function plainText(value, fallback = 'not available') {
  return value === null || value === undefined ? fallback : String(value);
}

function normalizeLineEndings(value, replacement = '\n') {
  return String(value)
    .replaceAll('\r\n', '\n')
    .replaceAll('\r', '\n')
    .replaceAll('\n', replacement);
}

function escapeHtml(value, fallback = 'not available') {
  return plainText(value, fallback)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function decodeEscapedHtml(value) {
  return String(value)
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&#64;', '@');
}

function neutralizeMarkdownAutolinks(value) {
  const autolinkReplacements = [];
  const autolinkToken = (replacement) => {
    const token = `\u0000cf-autolink-${autolinkReplacements.length}\u0000`;
    autolinkReplacements.push(replacement);
    return token;
  };

  const withEmailTokens = value.replace(
    /\b[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z0-9-]{1,63}\b/gi,
    (match) => autolinkToken(renderInlineCode(decodeEscapedHtml(match), match)),
  );
  const withUrlTokens = withEmailTokens.replace(/\bhttps?:\/\/[^\s<)]+/gi, (match) =>
    autolinkToken(renderInlineCode(decodeEscapedHtml(match), match)),
  );
  const neutralized = withUrlTokens.replace(/\bwww\.[^\s<)]+/gi, (match) =>
    autolinkToken(renderInlineCode(decodeEscapedHtml(match), match)),
  );

  return { neutralized, autolinkReplacements };
}

function restoreAutolinkTokens(value, replacements) {
  let restored = value;
  for (const [index, replacement] of replacements.entries()) {
    restored = restored.replaceAll(`\u0000cf-autolink-${index}\u0000`, replacement);
  }
  return restored;
}

function neutralizeMarkdownBlockStarts(value) {
  return value
    .replace(/(^|\n)([ \t]*)#+/g, (match, lineStart, indentation) => {
      const count = match.length - lineStart.length - indentation.length;
      return `${lineStart}${indentation}${'&#35;'.repeat(count)}`;
    })
    .replace(/(^|\n)([ \t]*)>(?=[ \t])/g, '$1$2&gt;')
    .replace(/(^|\n)([ \t]*)([-+])(?=[ \t])/g, (_, lineStart, indentation, marker) => {
      return `${lineStart}${indentation}${marker === '-' ? '&#45;' : '&#43;'}`;
    })
    .replace(/(^|\n)([ \t]*)(\d+)\.(?=[ \t])/g, '$1$2$3&#46;');
}

// The `/* safe */` comments in this function tell eslint-plugin-xss (run by Codacy) that the
// value is already escaped. The output is Markdown for the CI job summary, built from text
// that has passed through escapeHtml; quality-report.test.mjs covers the escaping.
function escapeMarkdownText(value, fallback = 'not available') {
  const escapedHtml = /* safe */ escapeHtml(normalizeLineEndings(plainText(value, fallback)));
  const { neutralized, autolinkReplacements } = neutralizeMarkdownAutolinks(/* safe */ escapedHtml);
  const escaped = neutralized
    .replaceAll('\\', '\\\\')
    .replaceAll('|', '\\|')
    .replaceAll('`', '\\`')
    .replaceAll('*', '\\*')
    .replaceAll('_', '\\_')
    .replaceAll('[', '\\[')
    .replaceAll(']', '\\]')
    .replaceAll('~', '\\~');

  return restoreAutolinkTokens(
    neutralizeMarkdownBlockStarts(escaped).replaceAll('\n', /* safe */ '<br>'),
    autolinkReplacements,
  );
}

function escapeMarkdownTableCell(value, fallback = 'not available') {
  return escapeMarkdownText(value, fallback);
}

function renderInlineCode(value, fallback = 'not available') {
  const normalized = normalizeLineEndings(plainText(value, fallback), ' ');
  const fences = normalized.match(/`+/g) ?? [];
  const maxFenceLength = fences.reduce((max, fence) => Math.max(max, fence.length), 0);
  const delimiter = '`'.repeat(Math.max(1, maxFenceLength + 1));
  if (normalized.length === 0) {
    return '`(empty)`';
  }
  const allWhitespace = /^\s+$/.test(normalized);
  const needsPadding =
    normalized.startsWith('`') ||
    normalized.endsWith('`') ||
    ((/^\s/.test(normalized) || /\s$/.test(normalized)) && !allWhitespace);
  const content = needsPadding ? ` ${normalized} ` : normalized;
  return `${delimiter}${content}${delimiter}`;
}

const knownCommandStatuses = new Set(['passed', 'failed', 'unavailable']);
const knownEvaluationStatuses = new Set(['passed', 'failed', 'incomplete', 'unavailable']);
const knownReleaseStatuses = new Set(['blocked', 'passed', 'failed', 'incomplete', 'unavailable']);
const knownSummaryStatuses = new Set([
  'available',
  'passed',
  'failed',
  'incomplete',
  'unavailable',
  'skipped',
  'unknown',
]);
const knownRecommendationPriorities = new Set(['critical', 'high', 'medium', 'low']);

export function normalizeCommandStatus(status) {
  return knownCommandStatuses.has(status) ? status : 'unavailable';
}

function normalizeDurationMs(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function toNonNegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function toNonNegativeNumber(value) {
  return typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= Number.MAX_SAFE_INTEGER
    ? value
    : null;
}

function normalizeLabel(value, allowed, fallback = 'unknown') {
  if (typeof value !== 'string') return fallback;
  const normalized = value.trim().toLowerCase();
  return allowed.has(normalized) ? normalized : fallback;
}

export function formatCount(value, fallback = 'unknown') {
  const normalized = toNonNegativeInteger(value);
  return normalized === null ? fallback : String(normalized);
}

function formatDecimal(value, fallback = 'unavailable', decimals = 2) {
  const normalized = toNonNegativeNumber(value);
  if (normalized === null) return fallback;
  if (Number.isSafeInteger(normalized)) return String(normalized);
  return normalized.toFixed(decimals).replace(/(?:\.0+|(\.\d*?[1-9])0+)$/, '$1');
}

function normalizeStatusLabel(value) {
  return normalizeLabel(value, knownSummaryStatuses, 'unavailable');
}

function normalizeRecommendationPriority(value) {
  return normalizeLabel(value, knownRecommendationPriorities, 'unknown');
}

function escapeDiagnostic(value) {
  return escapeHtml(normalizeLineEndings(plainText(value, '')), '');
}

function formatBytes(bytes) {
  const normalized = toNonNegativeInteger(bytes);
  return normalized === null ? 'unavailable' : `${normalized.toLocaleString('en-US')} bytes`;
}

// The `/* safe */` comments in this function tell eslint-plugin-xss (run by Codacy) that the
// value is already escaped. The output is Markdown for the CI job summary, built from text
// that has passed through escapeHtml; quality-report.test.mjs covers the escaping.
function commandDetails(report) {
  return report.commands
    .map((check) => {
      const diagnostic = [check.stdout, check.stderr, check.error, check.terminationError]
        .filter(Boolean)
        .join('\n');
      const safeDiagnostic = escapeDiagnostic(diagnostic);
      const commandLabel = escapeHtml(
        plainText(check.command, 'unknown command').replaceAll('\n', ' '),
      );
      const status = escapeHtml(normalizeCommandStatus(check.status), 'unknown');
      const timeoutMs = normalizeDurationMs(check.timeoutMs);
      const exitCode = Number.isSafeInteger(check.exitCode)
        ? String(check.exitCode)
        : 'unavailable';
      const durationMs = normalizeDurationMs(check.durationMs);
      return /* safe */ [
        `<details><summary>${commandLabel} — ${status}${check.timedOut === true ? ` (timed out after ${timeoutMs ?? 'unknown'} ms)` : ''}${check.orphanedProcessTree === true ? ' (orphaned descendants detected)' : ''} (exit ${exitCode}, ${durationMs ?? 'unknown'} ms)</summary>`,
        '',
        safeDiagnostic ? `<pre>${safeDiagnostic}</pre>` : 'No diagnostic output.',
        '',
        '</details>',
      ].join('\n');
    })
    .join('\n');
}

export function renderMarkdown(report) {
  const unit = report.tests.unit;
  const e2e = report.tests.e2e;
  const unitSuites = Array.isArray(unit?.suites) ? unit.suites : null;
  const e2eTests = Array.isArray(e2e?.tests) ? e2e.tests : null;
  const accessibilityScans = Array.isArray(report.accessibility?.scans)
    ? report.accessibility.scans
    : null;
  const accessibilityTotals = {
    critical: formatCount(report.accessibility?.totals?.critical),
    serious: formatCount(report.accessibility?.totals?.serious),
    moderate: formatCount(report.accessibility?.totals?.moderate),
    minor: formatCount(report.accessibility?.totals?.minor),
  };
  const baselineChanges = Array.isArray(report.baselineComparison?.changes)
    ? report.baselineComparison.changes
    : [];
  const scorecardEntries = Array.isArray(report.scorecard) ? report.scorecard : [];
  const recommendationEntries = Array.isArray(report.recommendations) ? report.recommendations : [];
  const manualChecks = Array.isArray(report.manualChecks) ? report.manualChecks : [];
  const dirtyPathCount = formatCount(report.source?.dirtyPathCount, 'unknown');
  const evaluationStatus = normalizeLabel(
    report.status,
    knownEvaluationStatuses,
    'unknown',
  ).toUpperCase();
  const automationStatus = normalizeLabel(
    report.automationStatus,
    knownEvaluationStatuses,
    'unknown',
  ).toUpperCase();
  const releaseStatus = normalizeLabel(
    report.releaseReadiness?.status,
    knownReleaseStatuses,
    'unknown',
  ).toUpperCase();
  const assets =
    report.performance?.web?.status === 'available'
      ? ['html', 'css', 'js']
          .map((type) => {
            // eslint-disable-next-line security/detect-object-injection -- type comes from the fixed html, css and js list.
            const metric = report.performance.web?.totals?.[type] ?? {};
            return `| ${type.toUpperCase()} | ${formatBytes(metric.bytes)} | ${formatBytes(metric.gzipBytes)} |`;
          })
          .join('\n')
      : `Build assets unavailable: ${escapeMarkdownText(report.performance?.web?.reason)}`;
  const installer =
    report.desktop?.installer?.status === 'available'
      ? `**${escapeMarkdownText(report.desktop.installer.filename)}** — ${formatBytes(report.desktop.installer.bytes)}; SHA-256 ${renderInlineCode(report.desktop.installer.sha256)}; signature: ${escapeMarkdownText(report.desktop.installer.signatureStatus)}; build: ${escapeMarkdownText(report.desktop.installer.buildStatus)}; startup smoke: ${escapeMarkdownText(report.desktop.installer.startupSmokeStatus)}.`
      : `Unavailable: ${escapeMarkdownText(report.desktop?.installer?.reason)}`;
  const accessibility =
    report.accessibility?.status === 'available' && accessibilityScans
      ? [
          `Automated axe scan totals: **${accessibilityTotals.critical} critical**, **${accessibilityTotals.serious} serious**, **${accessibilityTotals.moderate} moderate**, **${accessibilityTotals.minor} minor** across ${formatCount(accessibilityScans.length, '0')} states.`,
          '',
          ...accessibilityScans.map((scan) => {
            const violations = Array.isArray(scan?.violations) ? scan.violations : [];
            return `- **${escapeMarkdownText(scan?.state)}:** ${formatCount(violations.length, '0')} violations${violations.length ? ` (${violations.map((violation) => `${escapeMarkdownText(violation?.impact)}: ${escapeMarkdownText(violation?.id)}`).join(', ')})` : ''}.`;
          }),
        ].join('\n')
      : `Automated accessibility results unavailable: ${escapeMarkdownText(report.accessibility?.status === 'available' ? 'scan records are missing or malformed' : report.accessibility?.reason)}`;
  const scorecard = scorecardEntries
    .map(
      (entry) =>
        `| ${escapeMarkdownTableCell(entry.area)} | ${escapeMarkdownTableCell(entry.status)} | ${escapeMarkdownTableCell(entry.evidence)} | ${escapeMarkdownTableCell(entry.remaining)} |`,
    )
    .join('\n');
  const recommendations = recommendationEntries
    .map(
      (entry, index) =>
        `${index + 1}. **${normalizeRecommendationPriority(entry.priority).toUpperCase()} — ${escapeMarkdownText(entry.recommendation)}** ${escapeMarkdownText(entry.evidence)}`,
    )
    .join('\n');
  const changes = baselineChanges.length
    ? baselineChanges
        .map(
          (change) =>
            `| ${escapeMarkdownTableCell(change.area)} | ${escapeMarkdownTableCell(change.before)} | ${escapeMarkdownTableCell(change.after)} |`,
        )
        .join('\n')
    : `No comparable changes recorded: ${escapeMarkdownText(report.baselineComparison?.reason ?? report.baselineComparison?.status)}.`;
  const workingTreeState =
    report.source?.dirty === true
      ? `yes (${dirtyPathCount} paths)`
      : report.source?.dirty === false
        ? 'no'
        : 'not verified';

  return `# CaseForge Quality Evaluation

## Executive status

- **Evaluation:** ${evaluationStatus}
- **Automated checks:** ${automationStatus}
- **Release readiness:** ${releaseStatus} — ${escapeMarkdownText(report.releaseReadiness?.reason)}
- **Tested checkout SHA:** ${renderInlineCode(report.source.testedCheckoutSha, 'unavailable')}
- **Application source-tree SHA-256:** ${renderInlineCode(report.source.applicationSourceTreeSha256, 'unavailable')}
- **GitHub action SHA:** ${renderInlineCode(report.source.actionSha, 'not available')}
- **GitHub Actions event:** ${renderInlineCode(report.source.eventName, 'not available')}
- **PR head SHA:** ${renderInlineCode(report.source.pullRequestHeadSha, 'not applicable')}
- **Pushed commit SHA:** ${renderInlineCode(report.source.pushedCommitSha, 'not applicable')}
- **CI source identity:** ${escapeMarkdownText(report.source.identityStatus, 'not verified')}
- **Source identity evidence:** ${escapeMarkdownText(report.source.identityReason, 'not provided')}
- **Base branch:** ${renderInlineCode(report.source.baseBranch, 'not applicable')}
- **Source branch:** ${renderInlineCode(report.source.sourceBranch, 'unavailable')}
- **Working tree dirty:** ${escapeMarkdownText(workingTreeState)}
- **Generated:** ${escapeMarkdownText(report.generatedAt)}
- **GitHub Actions run:** ${escapeMarkdownText(report.githubActionsRunUrl, 'not available for this run')}
- **CI report artifact directory:** ${renderInlineCode(report.artifactDirectory)}

## Functional verification

- Unit/component: ${escapeMarkdownText(normalizeStatusLabel(unit?.status))} — ${formatCount(unit?.passed, 'unknown')}/${formatCount(unit?.total, 'unknown')} passed, ${formatCount(unit?.failed, 'unknown')} failed, ${formatCount(unit?.skipped, 'unknown')} skipped across ${formatCount(unitSuites?.length, 'unknown')} suites.
- Unit suites and test names: ${unitSuites?.map((suite) => `${escapeMarkdownText(suite?.name)}: ${Array.isArray(suite?.tests) ? suite.tests.map((test) => `${escapeMarkdownText(test?.name)} (${escapeMarkdownText(normalizeStatusLabel(test?.status))})`).join(', ') : 'no tests'}`).join('; ') ?? 'unavailable'}.
- Browser E2E: ${escapeMarkdownText(normalizeStatusLabel(e2e?.status))} — ${formatCount(e2e?.passed, 'unknown')}/${formatCount(e2e?.total, 'unknown')} passed, ${formatCount(e2e?.failed, 'unknown')} failed, ${formatCount(e2e?.skipped, 'unknown')} skipped; ${formatCount(e2e?.flaky, 'unknown')} flaky.
- Browser test names and retry history: ${e2eTests?.map((test) => `${escapeMarkdownText(test?.name)} (${escapeMarkdownText(normalizeStatusLabel(test?.status))}${test?.flaky ? `; flaky retries: ${Array.isArray(test?.attempts) ? test.attempts.map((attempt) => `retry ${formatCount(attempt?.retry, 'unknown')}: ${escapeMarkdownText(normalizeStatusLabel(attempt?.status))}`).join(', ') : 'unknown'}` : ''})`).join('; ') ?? 'unavailable'}.
- Build command: ${escapeMarkdownText(commandStatus(report.commands, 'build'))}; duration ${formatDecimal(report.performance?.buildDurationMs, 'unavailable')} ms.

## Accessibility

${accessibility}

Automated axe checks are not a WCAG conformance claim. Manual screen-reader review: **not verified**.

## Security and dependencies

- Full \`npm audit\`: ${escapeMarkdownText(commandStatus(report.commands, 'audit'))}.
- Production \`npm audit --omit=dev\`: ${escapeMarkdownText(commandStatus(report.commands, 'audit-production'))}.
- Privacy journey: ${escapeMarkdownText(report.privacy.status)} (test: ${escapeMarkdownText(report.privacy.evidenceTest)}).
- No learner report/answer upload or persistence is added by this quality tooling.

## Application performance

| Asset | Raw size | Gzip size |
|---|---:|---:|
${assets}

No runtime performance budget is asserted; the report records byte measurements only.

## Desktop reliability

- Installer: ${installer}
- Desktop build status supplied by workflow: ${escapeMarkdownText(report.desktop.buildStatus)}.
- Installer install/startup workflow status: ${escapeMarkdownText(report.desktop.installerSmokeStatus)}.
- Desktop installer build duration: ${formatDecimal(report.performance?.desktopBuildDurationMs, 'unavailable')} ms.
- Startup smoke status supplied by workflow: ${escapeMarkdownText(report.desktop.startupSmokeStatus)}.
- Hosted installed WebView2 UI smoke: ${escapeMarkdownText(report.desktop.hostedUiSmokeStatus)}.
- Owner-run installed UI evidence: ${escapeMarkdownText(report.desktop.ownerUiEvidenceStatus)}.
- Hash-bound UI evidence validation: ${escapeMarkdownText(report.desktop.uiEvidence.status)}${report.desktop.uiEvidence.reason ? ` — ${escapeMarkdownText(report.desktop.uiEvidence.reason)}` : ''}.
- UI evidence installer SHA-256: ${renderInlineCode(report.desktop.uiEvidence.artifact?.installerSha256, 'not available')}.
- UI evidence installed executable SHA-256: ${renderInlineCode(report.desktop.uiEvidence.artifact?.installedExecutableSha256, 'not available')}.
- UI evidence installer application-tree SHA-256: ${renderInlineCode(report.desktop.uiEvidence.source?.installerApplicationTreeSha256, 'not available')}.
- Renderer offline-emulation status: ${escapeMarkdownText(report.desktop.rendererOfflineStatus)}.
- Owner OS-level offline check: ${escapeMarkdownText(report.desktop.offlineStatus)}.
- The installed UI smoke uses Tauri's documented W3C WebDriver route and the installed executable. Evidence is emitted only after all assertions and cleanup pass, and the report re-hashes the installer and installed executable while validating their application-source-tree and run metadata. Owner evidence is distinct from hosted UI execution. The smoke checks WebView resource-timing entries for external HTTP(S) origins; this is not comprehensive network monitoring or OS-level isolation. The WebView2 bootstrapper may need network access during first install. Renderer offline emulation is not performed by this workflow.

## Privacy

${escapeMarkdownText(report.privacy.note)} The E2E result is listed above; no learner content is transmitted by the report runner.

## Quality scorecard

Evidence and remaining work are shown independently; no arbitrary numeric score is assigned.

| Dimension | Current status | Verified evidence | Remaining work |
|---|---|---|---|
${scorecard}

## Outstanding limitations

${manualChecks.map((check) => `- **${escapeMarkdownText(check?.check)}:** ${escapeMarkdownText(check?.status)}.`).join('\n')}

## Improvement recommendations

${recommendations}

## Baseline comparison

Comparison status: **${escapeMarkdownText(report.baselineComparison?.status)}**. Baseline commit: ${renderInlineCode(report.baselineComparison?.baselineCommit, 'not available')}; captured: ${escapeMarkdownText(report.baselineComparison?.baselineCapturedAt, 'not available')}.

| Measurement | Before | After |
|---|---:|---:|
${changes}

## Command results and diagnostics

${commandDetails(report)}
`;
}
