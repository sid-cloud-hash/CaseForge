import { spawn, execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { basename, extname, join, relative, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  getApplicationSourceTreeSha256,
  isVerifiedDesktopUiEvidence,
  verifyDesktopUiEvidence,
} from './desktop-ui-evidence.mjs';

const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const reportSchemaVersion = 1;
const defaultCommandTimeoutMs = 5 * 60 * 1000;
const processTreeTerminationTimeoutMs = 5 * 1000;
const processTreeCloseGraceMs = 2 * 1000;
const windowsProcessTreeVerificationIntervalMs = 100;

function command(name, label, args, options = {}) {
  return {
    name,
    label,
    executable: options.executable ?? 'npm',
    args,
    env: options.env ?? {},
    timeoutMs: options.timeoutMs ?? defaultCommandTimeoutMs,
  };
}

export function createQualityCommands(
  outputDirectory,
  platform = process.platform,
  env = process.env,
) {
  const vitestReport = join(outputDirectory, 'vitest-report.json');
  const playwrightReport = join(outputDirectory, 'playwright-report.json');
  const commands = [
    command('install', 'npm ci --include=dev', ['ci', '--include=dev'], {
      timeoutMs: 15 * 60 * 1000,
    }),
    command('format', 'npm run format:check', ['run', 'format:check']),
    command('lint', 'npm run lint', ['run', 'lint']),
    command('typecheck', 'npm run typecheck', ['run', 'typecheck']),
    command('unit', 'npm run test', [
      'run',
      'test',
      '--',
      '--reporter=json',
      `--outputFile=${vitestReport}`,
    ]),
    command(
      'browser-install',
      'npx playwright install chromium',
      ['playwright', 'install', 'chromium'],
      {
        executable: 'npx',
        env: { PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: '0' },
        timeoutMs: 15 * 60 * 1000,
      },
    ),
    ...(platform === 'linux'
      ? [
          command(
            'browser-preflight',
            'node scripts/linux-browser-preflight.mjs',
            ['scripts/linux-browser-preflight.mjs'],
            { executable: 'node', timeoutMs: 60_000 },
          ),
        ]
      : []),
    command('e2e', 'npm run test:e2e', ['run', 'test:e2e', '--', '--reporter=json'], {
      env: {
        PLAYWRIGHT_JSON_OUTPUT_NAME: playwrightReport,
        CASEFORGE_QUALITY_OUTPUT_DIRECTORY: outputDirectory,
      },
    }),
    command('build', 'npm run build', ['run', 'build']),
    command('audit', 'npm audit', ['audit']),
    command('audit-production', 'npm audit --omit=dev', ['audit', '--omit=dev']),
    command(
      'cargo-format',
      'cargo fmt --manifest-path src-tauri/Cargo.toml -- --check',
      ['fmt', '--manifest-path', 'src-tauri/Cargo.toml', '--', '--check'],
      { executable: 'cargo' },
    ),
    command(
      'cargo-metadata',
      'cargo metadata --locked --manifest-path src-tauri/Cargo.toml --format-version 1 --no-deps',
      [
        'metadata',
        '--locked',
        '--manifest-path',
        'src-tauri/Cargo.toml',
        '--format-version',
        '1',
        '--no-deps',
      ],
      { executable: 'cargo' },
    ),
  ];

  if (platform === 'win32' && env.CASEFORGE_DESKTOP_UI_SMOKE_ENABLED === 'true') {
    commands.push(
      command('desktop-ui', 'node scripts/desktop-ui-smoke.mjs', ['scripts/desktop-ui-smoke.mjs'], {
        executable: 'node',
        env: {
          CASEFORGE_DESKTOP_UI_EVIDENCE_PATH: join(outputDirectory, 'desktop-ui-evidence.json'),
        },
        timeoutMs: 5 * 60 * 1000,
      }),
    );
  }
  return commands;
}

function errorText(error) {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

export async function runCommands(commands, runner) {
  const results = [];

  for (const entry of commands) {
    const startedAt = Date.now();
    let execution;

    try {
      execution = await runner(entry);
    } catch (error) {
      execution = {
        exitCode: null,
        errorCode: error?.code ?? null,
        error: errorText(error),
        stdout: '',
        stderr: '',
      };
    }

    const exitCode = Number.isInteger(execution.exitCode) ? execution.exitCode : null;
    const timedOut = execution.timedOut === true;
    const orphanedProcessTree = execution.orphanedProcessTree === true;
    const unavailable = exitCode === null && execution.errorCode === 'ENOENT';
    results.push({
      name: entry.name,
      command: entry.label,
      status:
        timedOut || orphanedProcessTree
          ? 'failed'
          : exitCode === 0
            ? 'passed'
            : unavailable
              ? 'unavailable'
              : 'failed',
      exitCode,
      durationMs: Number.isFinite(execution.durationMs)
        ? execution.durationMs
        : Date.now() - startedAt,
      stdout: execution.stdout ?? '',
      stderr: execution.stderr ?? '',
      ...(execution.error ? { error: execution.error } : {}),
      ...(execution.errorCode ? { errorCode: execution.errorCode } : {}),
      ...(timedOut
        ? {
            timedOut: true,
            timeoutMs: execution.timeoutMs ?? entry.timeoutMs ?? defaultCommandTimeoutMs,
            ...(execution.terminationError ? { terminationError: execution.terminationError } : {}),
          }
        : {}),
      ...(orphanedProcessTree
        ? {
            orphanedProcessTree: true,
            ...(execution.cleanupAttempted === true ? { cleanupAttempted: true } : {}),
            ...(execution.cleanupVerified === true ? { cleanupVerified: true } : {}),
            ...(execution.terminationError ? { terminationError: execution.terminationError } : {}),
          }
        : {}),
    });
  }
  return results;
}

function parseJson(value, label) {
  let parsed = value;

  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value);
    } catch (error) {
      throw new Error(`${label} is not valid JSON: ${errorText(error)}`, { cause: error });
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`${label} must be a JSON object.`);
  }

  return parsed;
}

function nonNegativeInteger(value, label) {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${label} must be a non-negative integer.`);
  }

  return value;
}

export function parseVitestReport(value) {
  const report = parseJson(value, 'Vitest report');
  const totals = {
    total: nonNegativeInteger(report.numTotalTests, 'Vitest total tests'),
    passed: nonNegativeInteger(report.numPassedTests, 'Vitest passed tests'),
    failed: nonNegativeInteger(report.numFailedTests, 'Vitest failed tests'),
    skipped: nonNegativeInteger(report.numPendingTests, 'Vitest skipped tests'),
  };

  if (totals.passed + totals.failed + totals.skipped !== totals.total) {
    throw new Error('Vitest test outcome counts do not add up to the total test count.');
  }
  if (!Array.isArray(report.testResults)) {
    throw new Error('Vitest report must contain testResults.');
  }

  const suites = report.testResults.map((suite) => {
    if (typeof suite.name !== 'string' || !Array.isArray(suite.assertionResults)) {
      throw new Error('Each Vitest suite must include a name and assertionResults.');
    }

    return {
      name: suite.name,
      tests: suite.assertionResults.map((test) => {
        if (!['passed', 'failed', 'pending', 'skipped'].includes(test.status)) {
          throw new Error(`Unknown Vitest test outcome: ${String(test.status)}`);
        }
        return {
          name: test.fullName ?? test.title ?? '(unnamed test)',
          status: test.status === 'pending' ? 'skipped' : test.status,
        };
      }),
    };
  });

  return {
    status:
      totals.failed > 0
        ? 'failed'
        : totals.total > 0 && totals.skipped === 0
          ? 'passed'
          : 'incomplete',
    ...totals,
    suites,
  };
}

function collectPlaywrightTests(suites, parents = []) {
  const tests = [];

  for (const suite of suites) {
    const path = suite.title ? [...parents, suite.title] : parents;

    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? []) {
        const results = test.results ?? [];
        const lastResult = results.at(-1);
        const actualStatus =
          lastResult?.status ?? (test.expectedStatus === 'skipped' ? 'skipped' : 'unknown');
        const expectedStatus = test.expectedStatus ?? 'passed';
        const isSkipped = actualStatus === 'skipped';
        const status = isSkipped
          ? 'skipped'
          : actualStatus === expectedStatus
            ? 'passed'
            : 'failed';

        tests.push({
          name: [...path, spec.title ?? '(unnamed test)'].join(' › '),
          status,
          flaky: status === 'passed' && results.some((result) => result.status !== 'passed'),
          attempts: results.map((result, index) => ({
            retry: Number.isInteger(result.retry) ? result.retry : index,
            status: result.status ?? 'unknown',
            ...(result.error?.message ? { error: result.error.message } : {}),
          })),
        });
      }
    }

    for (const test of suite.tests ?? []) {
      const actualStatus = test.results?.at(-1)?.status ?? 'unknown';
      tests.push({
        name: [...path, test.title ?? '(unnamed test)'].join(' › '),
        status:
          actualStatus === 'passed' ? 'passed' : actualStatus === 'skipped' ? 'skipped' : 'failed',
        flaky:
          actualStatus === 'passed' &&
          (test.results ?? []).some((result) => result.status !== 'passed'),
        attempts: (test.results ?? []).map((result, index) => ({
          retry: Number.isInteger(result.retry) ? result.retry : index,
          status: result.status ?? 'unknown',
          ...(result.error?.message ? { error: result.error.message } : {}),
        })),
      });
    }

    tests.push(...collectPlaywrightTests(suite.suites ?? [], path));
  }

  return tests;
}

export function parsePlaywrightReport(value) {
  const report = parseJson(value, 'Playwright report');

  if (!Array.isArray(report.suites)) {
    throw new Error('Playwright report must contain suites.');
  }

  const tests = collectPlaywrightTests(report.suites);

  if (tests.length === 0) {
    throw new Error('Playwright report contains no test results.');
  }

  const totals = {
    total: tests.length,
    passed: tests.filter((test) => test.status === 'passed').length,
    failed: tests.filter((test) => test.status === 'failed').length,
    skipped: tests.filter((test) => test.status === 'skipped').length,
    flaky: tests.filter((test) => test.flaky).length,
  };

  return {
    status:
      totals.failed > 0
        ? 'failed'
        : totals.total > 0 && totals.skipped === 0 && totals.flaky === 0
          ? 'passed'
          : 'incomplete',
    ...totals,
    tests,
  };
}

async function listFiles(directory) {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- walks the local build output folder.
  const entries = await readdir(directory, { withFileTypes: true });
  const paths = await Promise.all(
    entries.map((entry) => {
      const path = join(directory, entry.name);
      return entry.isDirectory() ? listFiles(path) : [path];
    }),
  );
  return paths.flat();
}

export async function measureBuildAssets(distDirectory) {
  try {
    const files = (await listFiles(distDirectory)).filter((path) =>
      ['.html', '.css', '.js'].includes(extname(path).toLowerCase()),
    );

    if (files.length === 0) {
      return {
        status: 'unavailable',
        reason: 'No HTML, CSS, or JavaScript build files were found.',
      };
    }

    const assets = await Promise.all(
      files.map(async (path) => {
        // eslint-disable-next-line security/detect-non-literal-fs-filename -- reads files found under the local build output folder.
        const content = await readFile(path);
        return {
          name: relative(distDirectory, path).replaceAll('\\', '/'),
          type: extname(path).slice(1).toLowerCase(),
          bytes: content.byteLength,
          gzipBytes: gzipSync(content).byteLength,
        };
      }),
    );
    const totals = Object.fromEntries(
      ['html', 'css', 'js'].map((type) => [
        type,
        assets
          .filter((asset) => asset.type === type)
          .reduce(
            (sum, asset) => ({
              bytes: sum.bytes + asset.bytes,
              gzipBytes: sum.gzipBytes + asset.gzipBytes,
            }),
            {
              bytes: 0,
              gzipBytes: 0,
            },
          ),
      ]),
    );

    return { status: 'available', assets, totals };
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return { status: 'unavailable', reason: 'Build directory was not found.' };
    }
    throw error;
  }
}

export async function measureInstaller(installerPath, metadata = {}) {
  if (!installerPath) {
    return {
      status: 'unavailable',
      reason: 'CASEFORGE_INSTALLER_PATH was not provided; no previous installer is substituted.',
    };
  }

  try {
    const path = resolve(installerPath);
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- installer path is set by the CI workflow environment.
    const [details, contents] = await Promise.all([stat(path), readFile(path)]);

    if (!details.isFile()) {
      return { status: 'unavailable', reason: 'The configured installer path is not a file.' };
    }

    return {
      status: 'available',
      filename: basename(path),
      bytes: details.size,
      sha256: createHash('sha256').update(contents).digest('hex'),
      sourceCommit: metadata.sourceCommit ?? null,
      workflowUrl: metadata.workflowUrl ?? null,
      signatureStatus: metadata.signatureStatus ?? 'Not verified',
      buildStatus: metadata.buildStatus ?? 'not provided',
      startupSmokeStatus: metadata.startupSmokeStatus ?? 'not provided',
    };
  } catch (error) {
    if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') {
      return { status: 'unavailable', reason: 'The configured installer file does not exist.' };
    }
    throw error;
  }
}

function gitValue(root, args) {
  try {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
}

function gitCommitParents(root, commitSha) {
  const commitObject = gitValue(root, ['cat-file', '-p', commitSha]);
  return (
    commitObject
      ?.split(/\r?\n/)
      .flatMap((line) => line.match(/^parent ([a-f0-9]{40})$/)?.[1] ?? []) ?? []
  );
}

function githubRunUrl(env) {
  if (!env.GITHUB_SERVER_URL || !env.GITHUB_REPOSITORY || !env.GITHUB_RUN_ID) {
    return null;
  }
  return `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`;
}

async function readJsonReport(path, parser) {
  try {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- reads test reports at fixed paths inside the run folder.
    return parser(await readFile(path, 'utf8'));
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return { status: 'unavailable', reason: 'Native test reporter output was not created.' };
    }
    return { status: 'unavailable', reason: errorText(error) };
  }
}

function commandStatus(checks, name) {
  if (!Array.isArray(checks)) {
    return 'unavailable';
  }
  return normalizeCommandStatus(checks.find((check) => check.name === name)?.status);
}

function testNamed(tests, fragment) {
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

function buildScorecard(report) {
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

async function readAccessibilityScans(outputDirectory) {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- lists this run's own output folder.
  const files = await readdir(outputDirectory);
  const paths = files.filter((name) => name.startsWith('accessibility-') && name.endsWith('.json'));
  const scans = await Promise.all(
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- reads scan files listed from this run's own output folder.
    paths.map(async (name) => JSON.parse(await readFile(join(outputDirectory, name), 'utf8'))),
  );
  return summarizeAccessibility(scans);
}

function buildRecommendations(report) {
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

function normalizeCommandStatus(status) {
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

function formatCount(value, fallback = 'unknown') {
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

function terminateProcessTree(child, platform) {
  if (!child.pid) {
    return Promise.resolve('The command process did not expose a process ID.');
  }

  if (platform === 'win32') {
    return terminateWindowsProcessTree(child.pid);
  }

  try {
    process.kill(-child.pid, 'SIGKILL');
    return Promise.resolve(null);
  } catch (error) {
    if (error?.code === 'ESRCH') {
      return Promise.resolve(null);
    }

    try {
      child.kill('SIGKILL');
    } catch (fallbackError) {
      return Promise.resolve(
        `${errorText(error)}; fallback termination failed: ${errorText(fallbackError)}`,
      );
    }
    return Promise.resolve(errorText(error));
  }
}

function sanitizeTerminationOutput(value) {
  return value.trim().replaceAll(/\s+/g, ' ');
}

function formatTerminationCommandResult(label, result) {
  if (result.exitCode === 0) {
    return `${label} succeeded.`;
  }

  if (result.timedOut) {
    return `${label} timed out after ${processTreeTerminationTimeoutMs} ms.`;
  }

  if (result.error) {
    return `${label} failed to start: ${result.error}`;
  }

  const output = [result.stdout, result.stderr]
    .filter((value) => typeof value === 'string' && value.trim())
    .map((value) => sanitizeTerminationOutput(value))
    .join(' ');
  return `${label} exited with code ${result.exitCode ?? 'unknown'}${output ? ` (${output})` : ''}.`;
}

function runTerminationCommand(executable, args) {
  return new Promise((resolveTermination) => {
    let settled = false;
    let stdout = '';
    let stderr = '';
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolveTermination(result);
    };

    const command = spawn(executable, args, {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const timeout = setTimeout(() => {
      command.kill();
      finish({ timedOut: true, stdout, stderr });
    }, processTreeTerminationTimeoutMs);

    command.stdout?.setEncoding('utf8').on('data', (chunk) => {
      stdout += chunk;
    });
    command.stderr?.setEncoding('utf8').on('data', (chunk) => {
      stderr += chunk;
    });
    command.once('error', (error) => {
      finish({ error: errorText(error), stdout, stderr });
    });
    command.once('close', (exitCode) => {
      finish({ exitCode, stdout, stderr });
    });
  });
}

function windowsTreeFallbackCommand(rootPid) {
  return `
$ErrorActionPreference = 'Stop'
$rootPid = ${rootPid}
$snapshot = @(Get-CimInstance Win32_Process)
$processTree = [System.Collections.Generic.HashSet[int]]::new()
[void]$processTree.Add($rootPid)
do {
  $addedProcess = $false
  foreach ($process in $snapshot) {
    if (
      $processTree.Contains([int]$process.ParentProcessId) -and
      $processTree.Add([int]$process.ProcessId)
    ) {
      $addedProcess = $true
    }
  }
} while ($addedProcess)

foreach ($processId in @($processTree | Sort-Object -Descending)) {
  if (Get-Process -Id $processId -ErrorAction SilentlyContinue) {
    Stop-Process -Id $processId -Force
  }
}

$processTreeDeadline = [DateTime]::UtcNow.AddMilliseconds(${processTreeTerminationTimeoutMs})
do {
  $remainingTreeProcesses = @(
    Get-CimInstance Win32_Process | Where-Object { $processTree.Contains([int]$_.ProcessId) }
  )
  if ($remainingTreeProcesses.Count -gt 0) {
    Start-Sleep -Milliseconds ${windowsProcessTreeVerificationIntervalMs}
  }
} while ($remainingTreeProcesses.Count -gt 0 -and [DateTime]::UtcNow -lt $processTreeDeadline)

if ($remainingTreeProcesses.Count -gt 0) {
  $remainingIds = ($remainingTreeProcesses | ForEach-Object ProcessId) -join ', '
  throw "Process-tree termination was not confirmed. Remaining IDs: $remainingIds"
}
`;
}

function windowsTreeProbeCommand(rootPid) {
  return `
$ErrorActionPreference = 'Stop'
$rootPid = ${rootPid}
$snapshot = @(Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, CreationDate)
$processTree = [System.Collections.Generic.HashSet[int]]::new()
[void]$processTree.Add($rootPid)
do {
  $addedProcess = $false
  foreach ($process in $snapshot) {
    if (
      $processTree.Contains([int]$process.ParentProcessId) -and
      $processTree.Add([int]$process.ProcessId)
    ) {
      $addedProcess = $true
    }
  }
} while ($addedProcess)

$descendants = @(
  foreach ($process in $snapshot) {
    $processId = [int]$process.ProcessId
    if ($processId -eq $rootPid) { continue }
    if (-not $processTree.Contains($processId)) { continue }

    $creationTime = $null
    if ($process.CreationDate -is [datetime]) {
      $creationTime = $process.CreationDate.ToUniversalTime().ToString('o')
    } elseif ($process.CreationDate) {
      $creationTime = ([System.Management.ManagementDateTimeConverter]::ToDateTime($process.CreationDate)).ToUniversalTime().ToString('o')
    }

    [PSCustomObject]@{
      pid = $processId
      parentPid = [int]$process.ParentProcessId
      creationTime = $creationTime
    }
  }
)

if ($descendants.Count -eq 0) {
  [Console]::Out.Write('[]')
} else {
  [Console]::Out.Write(($descendants | ConvertTo-Json -Compress))
}
`;
}

function windowsProcessIdentityProbeCommand(pid) {
  return `
$ErrorActionPreference = 'Stop'
$process = Get-CimInstance Win32_Process -Filter "ProcessId = ${pid}" | Select-Object -First 1 ProcessId, ParentProcessId, CreationDate
if ($null -eq $process) {
  [Console]::Out.Write('')
  exit 0
}

$creationTime = $null
if ($process.CreationDate -is [datetime]) {
  $creationTime = $process.CreationDate.ToUniversalTime().ToString('o')
} elseif ($process.CreationDate) {
  $creationTime = ([System.Management.ManagementDateTimeConverter]::ToDateTime($process.CreationDate)).ToUniversalTime().ToString('o')
}

[Console]::Out.Write(([PSCustomObject]@{
  pid = [int]$process.ProcessId
  parentPid = [int]$process.ParentProcessId
  creationTime = $creationTime
} | ConvertTo-Json -Compress))
`;
}

function parseWindowsProcessIdentity(rawIdentity) {
  if (!rawIdentity || typeof rawIdentity !== 'object') {
    throw new Error('Windows process probe returned a non-object identity.');
  }

  const pid = Number(rawIdentity.pid);
  if (!Number.isInteger(pid) || pid <= 0) {
    throw new Error('Windows process probe returned an invalid pid.');
  }
  const parentPid = Number(rawIdentity.parentPid);
  const creationTime =
    typeof rawIdentity.creationTime === 'string' && rawIdentity.creationTime.trim()
      ? rawIdentity.creationTime
      : null;
  return {
    pid,
    parentPid: Number.isInteger(parentPid) && parentPid >= 0 ? parentPid : null,
    creationTime,
  };
}

function windowsProcessIdentityKey(identity) {
  return `${identity.pid}:${identity.creationTime ?? 'unknown'}`;
}

function parseWindowsProcessProbeOutput(output, label) {
  const trimmed = (output ?? '').trim();
  if (!trimmed) {
    return [];
  }

  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch (error) {
    throw new Error(`${label} returned invalid JSON: ${errorText(error)}`, { cause: error });
  }
  const records = Array.isArray(parsed) ? parsed : [parsed];
  return records.map((record) => parseWindowsProcessIdentity(record));
}

async function runWindowsPowerShellCommand(command, label) {
  const executables = ['pwsh', 'powershell.exe'];
  const diagnostics = [];
  try {
    for (const executable of executables) {
      const result = await runTerminationCommand(executable, [
        '-NoLogo',
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy',
        'Bypass',
        '-Command',
        command,
      ]);
      if (result.exitCode === 0) {
        return result.stdout ?? '';
      }
      diagnostics.push(formatTerminationCommandResult(`${executable} ${label}`, result));
    }
  } catch (error) {
    // A spawn failure rejects before any diagnostics exist; say which probe it was.
    throw new Error(`PowerShell ${label} could not run: ${String(error)}`, { cause: error });
  }

  throw new Error(diagnostics.join(' '));
}

async function probeWindowsDescendantProcesses(rootPid) {
  const probeOutput = await runWindowsPowerShellCommand(
    windowsTreeProbeCommand(rootPid),
    'descendant probe',
  );
  return parseWindowsProcessProbeOutput(probeOutput, 'Windows descendant probe');
}

async function probeWindowsProcessIdentity(pid) {
  const probeOutput = await runWindowsPowerShellCommand(
    windowsProcessIdentityProbeCommand(pid),
    `identity probe for pid ${pid}`,
  );
  const identities = parseWindowsProcessProbeOutput(probeOutput, `Windows pid ${pid} probe`);
  return identities[0] ?? null;
}

async function isWindowsProcessIdentityAlive(identity) {
  const observedIdentity = await probeWindowsProcessIdentity(identity.pid);
  if (!observedIdentity) {
    return false;
  }
  if (identity.creationTime && observedIdentity.creationTime !== identity.creationTime) {
    return false;
  }
  return true;
}

async function collectAliveWindowsProcessIdentities(identities) {
  const alive = [];
  for (const identity of identities) {
    if (await isWindowsProcessIdentityAlive(identity)) {
      alive.push(identity);
    }
  }
  return alive;
}

async function terminateWindowsDescendantProcesses(descendants) {
  let cleanupAttempted = false;
  let cleanupVerified = false;
  const diagnostics = [];

  for (const descendant of descendants) {
    if (!(await isWindowsProcessIdentityAlive(descendant))) {
      continue;
    }
    cleanupAttempted = true;
    const result = await runTerminationCommand('taskkill.exe', [
      '/PID',
      String(descendant.pid),
      '/T',
      '/F',
    ]);
    if (result.exitCode !== 0) {
      diagnostics.push(
        formatTerminationCommandResult(`taskkill.exe /PID ${descendant.pid} /T /F`, result),
      );
    }
  }

  const deadline = Date.now() + processTreeTerminationTimeoutMs;
  let remaining = await collectAliveWindowsProcessIdentities(descendants);
  while (remaining.length > 0 && Date.now() < deadline) {
    await new Promise((resolveDelay) =>
      setTimeout(resolveDelay, windowsProcessTreeVerificationIntervalMs),
    );
    remaining = await collectAliveWindowsProcessIdentities(descendants);
  }

  if (remaining.length === 0) {
    cleanupVerified = true;
  } else {
    diagnostics.push(
      `Identity-verified descendant processes remained alive after cleanup: ${remaining.map((identity) => windowsProcessIdentityKey(identity)).join(', ')}`,
    );
  }

  return {
    cleanupAttempted,
    cleanupVerified,
    remaining,
    diagnostic: diagnostics.join(' '),
  };
}

async function terminateWindowsProcessTree(rootPid) {
  const taskkillResult = await runTerminationCommand('taskkill.exe', [
    '/PID',
    String(rootPid),
    '/T',
    '/F',
  ]);
  if (taskkillResult.exitCode === 0) {
    return null;
  }

  const fallbackCommand = windowsTreeFallbackCommand(rootPid);
  const fallbackExecutables = ['pwsh', 'powershell.exe'];
  const fallbackDiagnostics = [];
  for (const executable of fallbackExecutables) {
    const fallbackResult = await runTerminationCommand(executable, [
      '-NoLogo',
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy',
      'Bypass',
      '-Command',
      fallbackCommand,
    ]);
    if (fallbackResult.exitCode === 0) {
      return null;
    }
    fallbackDiagnostics.push(
      formatTerminationCommandResult(`${executable} fallback`, fallbackResult),
    );
  }

  return [
    formatTerminationCommandResult(`taskkill.exe /PID ${rootPid} /T /F`, taskkillResult),
    ...fallbackDiagnostics,
  ].join(' ');
}

export function createCommandRunner(projectDirectory, platform = process.platform) {
  return (entry) => {
    let executable = entry.executable;
    let args = entry.args;
    const timeoutMs =
      Number.isSafeInteger(entry.timeoutMs) && entry.timeoutMs > 0
        ? entry.timeoutMs
        : defaultCommandTimeoutMs;

    if (platform === 'win32' && entry.executable === 'npm') {
      if (!process.env.npm_execpath) {
        return Promise.reject(
          Object.assign(new Error('Run the quality report through `npm run quality:report`.'), {
            code: 'ENOENT',
          }),
        );
      }
      executable = process.execPath;
      args = [process.env.npm_execpath, ...entry.args];
    } else if (platform === 'win32' && entry.executable === 'npx') {
      executable = process.execPath;
      args = [
        resolve(projectDirectory, 'node_modules', 'playwright', 'cli.js'),
        ...entry.args.slice(1),
      ];
    }

    return new Promise((resolveExecution) => {
      const startedAt = Date.now();
      const child = spawn(executable, args, {
        cwd: projectDirectory,
        env: { ...process.env, ...entry.env },
        detached: platform !== 'win32',
        shell: false,
        windowsHide: true,
      });
      let stdout = '';
      let stderr = '';
      let timedOut = false;
      let orphanedProcessTree = false;
      let terminationError = null;
      let cleanupAttempted = false;
      let cleanupVerified = false;
      let termination;
      let cleanupDeadline;
      let childClosed = false;
      let childExitCode = null;
      let settled = false;
      const rootPid = Number.isInteger(child.pid) ? child.pid : null;
      const trackedWindowsDescendants = new Map();
      let windowsExitSnapshot = Promise.resolve();
      const appendProcessTreeDiagnostic = (message) => {
        if (!message) {
          return;
        }
        stderr += `\nProcess-tree termination diagnostic: ${message}`;
      };
      const trackWindowsDescendants = async () => {
        if (platform !== 'win32' || !Number.isInteger(rootPid)) {
          return [];
        }
        const descendants = await probeWindowsDescendantProcesses(rootPid);
        descendants.forEach((descendant) => {
          trackedWindowsDescendants.set(windowsProcessIdentityKey(descendant), descendant);
        });
        return descendants;
      };
      const finish = (exitCode) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        clearTimeout(cleanupDeadline);
        resolveExecution({
          exitCode,
          stdout,
          stderr,
          durationMs: Date.now() - startedAt,
          ...(timedOut
            ? {
                timedOut: true,
                timeoutMs,
                error: `Command timed out after ${timeoutMs} ms.`,
                errorCode: 'ETIMEDOUT',
                ...(terminationError ? { terminationError } : {}),
              }
            : orphanedProcessTree
              ? {
                  orphanedProcessTree: true,
                  error:
                    'Command exited before the process tree completed; descendant cleanup was required.',
                  errorCode: 'EORPHANED',
                  cleanupAttempted,
                  cleanupVerified,
                  ...(terminationError ? { terminationError } : {}),
                }
              : {}),
        });
      };
      const timeout = setTimeout(() => {
        timedOut = true;
        cleanupDeadline = setTimeout(() => {
          terminationError ??= `Process output remained open after ${processTreeTerminationTimeoutMs + processTreeCloseGraceMs} ms of timeout cleanup.`;
          try {
            child.kill();
          } catch (error) {
            terminationError += ` Fallback root termination failed: ${errorText(error)}`;
          }
          child.stdout?.destroy();
          child.stderr?.destroy();
          if (terminationError) {
            appendProcessTreeDiagnostic(terminationError);
          }
          finish(Number.isInteger(childExitCode) ? childExitCode : child.exitCode);
        }, processTreeTerminationTimeoutMs + processTreeCloseGraceMs);
        termination = Promise.resolve()
          .then(() => terminateProcessTree(child, platform))
          .then((error) => {
            terminationError = error;
            if (error) {
              appendProcessTreeDiagnostic(error);
            }
          })
          .catch((error) => {
            terminationError = errorText(error);
            appendProcessTreeDiagnostic(terminationError);
          })
          .finally(() => {
            if (childClosed) finish(childExitCode);
          });
      }, timeoutMs);

      if (platform === 'win32' && Number.isInteger(rootPid)) {
        child.once('exit', (exitCode) => {
          childExitCode = Number.isInteger(exitCode) ? exitCode : childExitCode;
          windowsExitSnapshot = trackWindowsDescendants().catch((error) => {
            appendProcessTreeDiagnostic(
              `Could not snapshot Windows descendants at process exit: ${errorText(error)}`,
            );
          });
        });
      }

      child.stdout?.setEncoding('utf8').on('data', (chunk) => {
        stdout += chunk;
      });
      child.stderr?.setEncoding('utf8').on('data', (chunk) => {
        stderr += chunk;
      });
      child.once('error', (error) => {
        if (!timedOut) {
          settled = true;
          clearTimeout(timeout);
          resolveExecution({
            exitCode: null,
            errorCode: error.code,
            error: errorText(error),
            stdout,
            stderr,
            durationMs: Date.now() - startedAt,
          });
        } else {
          terminationError ??= errorText(error);
          finish(Number.isInteger(childExitCode) ? childExitCode : null);
        }
      });
      child.once('close', (exitCode) => {
        clearTimeout(timeout);
        childClosed = true;
        childExitCode = exitCode;
        if (!timedOut && platform === 'win32' && exitCode === 0 && Number.isInteger(rootPid)) {
          termination = Promise.resolve()
            .then(() => windowsExitSnapshot)
            .then(() => trackWindowsDescendants())
            .then(async () => {
              if (trackedWindowsDescendants.size === 0) {
                return;
              }

              const aliveDescendants = await collectAliveWindowsProcessIdentities([
                ...trackedWindowsDescendants.values(),
              ]);
              if (aliveDescendants.length === 0) {
                return;
              }

              orphanedProcessTree = true;
              const descendantDiagnostic = `Command root exited before process-tree completion but left live descendants running: ${aliveDescendants.map((identity) => windowsProcessIdentityKey(identity)).join(', ')}`;
              terminationError = descendantDiagnostic;
              appendProcessTreeDiagnostic(descendantDiagnostic);

              const cleanupResult = await terminateWindowsDescendantProcesses(aliveDescendants);
              cleanupAttempted = cleanupResult.cleanupAttempted;
              cleanupVerified = cleanupResult.cleanupVerified;

              if (!cleanupResult.cleanupVerified) {
                const cleanupDiagnostic = cleanupResult.diagnostic
                  ? `${descendantDiagnostic}. ${cleanupResult.diagnostic}`
                  : `${descendantDiagnostic}. Descendant cleanup could not be verified.`;
                terminationError = cleanupDiagnostic;
                if (cleanupResult.diagnostic) {
                  appendProcessTreeDiagnostic(cleanupResult.diagnostic);
                } else {
                  appendProcessTreeDiagnostic('Descendant cleanup could not be verified.');
                }
              } else if (cleanupResult.diagnostic) {
                appendProcessTreeDiagnostic(cleanupResult.diagnostic);
              }
            })
            .catch((error) => {
              const probeDiagnostic = `Could not verify Windows descendant cleanup after process exit: ${errorText(error)}`;
              orphanedProcessTree = true;
              terminationError = probeDiagnostic;
              appendProcessTreeDiagnostic(probeDiagnostic);
            });
        }

        if (termination) {
          termination.finally(() => finish(exitCode));
        } else {
          finish(exitCode);
        }
      });
    });
  };
}

function readGitSource(root, env = process.env) {
  const dirtyPaths =
    gitValue(root, ['status', '--porcelain'])?.split(/\r?\n/).filter(Boolean) ?? null;
  const testedCheckoutSha = gitValue(root, ['rev-parse', 'HEAD']);
  const eventName = env.GITHUB_EVENT_NAME ?? null;
  const pullRequestHeadSha =
    eventName === 'pull_request' ? env.CASEFORGE_PR_HEAD_SHA || null : null;
  const pushedCommitSha = eventName === 'push' ? env.GITHUB_SHA || null : null;
  const actionSha = env.GITHUB_SHA || null;
  const baseBranch = eventName === 'pull_request' ? env.GITHUB_BASE_REF || null : null;
  const sourceBranch =
    eventName === 'pull_request'
      ? env.GITHUB_HEAD_REF || null
      : eventName === 'push'
        ? env.GITHUB_REF_NAME || null
        : gitValue(root, ['branch', '--show-current']) || null;
  const testedCommitParents = testedCheckoutSha ? gitCommitParents(root, testedCheckoutSha) : [];
  const applicationSourceTreeSha256 = (() => {
    try {
      return getApplicationSourceTreeSha256(root);
    } catch {
      return null;
    }
  })();
  let identityStatus = 'not applicable';
  let identityReason = 'No GitHub event source identity is required for this local run.';

  if (eventName === 'pull_request') {
    if (!testedCheckoutSha || !actionSha || !pullRequestHeadSha || !baseBranch || !sourceBranch) {
      identityStatus = 'unavailable';
      identityReason =
        'Required checkout, action, PR-head, base-branch, or source-branch metadata is missing.';
    } else if (testedCheckoutSha === pullRequestHeadSha) {
      identityStatus = 'verified';
      identityReason = 'The tested checkout is the exact pull request head commit.';
    } else if (
      testedCheckoutSha === actionSha &&
      testedCommitParents.includes(pullRequestHeadSha)
    ) {
      identityStatus = 'verified';
      identityReason =
        'The tested checkout is the workflow commit and includes the exact pull request head as a parent.';
    } else {
      identityStatus = 'mismatch';
      identityReason =
        'The tested checkout is neither the exact pull request head nor its expected workflow merge commit.';
    }
  } else if (eventName === 'push') {
    if (!testedCheckoutSha || !actionSha || !pushedCommitSha || !sourceBranch) {
      identityStatus = 'unavailable';
      identityReason =
        'Required checkout, action, pushed-commit, or source-branch metadata is missing.';
    } else if (testedCheckoutSha !== actionSha || pushedCommitSha !== actionSha) {
      identityStatus = 'mismatch';
      identityReason = 'The tested checkout, GitHub action SHA, and pushed commit do not match.';
    } else {
      identityStatus = 'verified';
      identityReason = 'The tested checkout matches the exact pushed commit.';
    }
  }

  return {
    testedCheckoutSha,
    actionSha,
    eventName,
    pullRequestHeadSha,
    pushedCommitSha,
    identityStatus,
    identityReason,
    baseBranch,
    sourceBranch,
    dirty: dirtyPaths === null ? null : dirtyPaths.length > 0,
    dirtyPathCount: dirtyPaths?.length ?? null,
    applicationSourceTreeSha256,
  };
}

function optionalStatus(value, fallback) {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function optionalDuration(value) {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const duration = Number(value);
  return Number.isFinite(duration) && duration >= 0 ? duration : null;
}

async function readBaseline(path) {
  try {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- baseline path comes from the owner command line.
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    if (error?.code === 'ENOENT') return null;
    return {
      unavailableReason: `Could not read the recorded quality baseline: ${errorText(error)}`,
    };
  }
}

async function readCommandOutput(path, parser, check) {
  return readJsonReport(path, parser, check);
}

export async function generateQualityReport(options = {}) {
  const root = resolve(options.projectDirectory ?? projectRoot);
  const env = options.env ?? process.env;
  const generatedAt = options.generatedAt ?? new Date().toISOString();
  const commit = gitValue(root, ['rev-parse', 'HEAD']);
  const runToken = `${generatedAt.replaceAll(':', '-').replaceAll('.', '-')}-${randomUUID().slice(0, 8)}`;
  const outputDirectory = resolve(
    options.outputDirectory ??
      join(root, 'artifacts', 'quality', `${runToken}-${(commit ?? 'unknown').slice(0, 8)}`),
  );
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- run folder under artifacts, or one the owner passes.
  await mkdir(outputDirectory, { recursive: true });

  const platform = options.platform ?? process.platform;
  const commandList = createQualityCommands(outputDirectory, platform, env);
  const commands = await runCommands(
    commandList,
    options.runner ?? createCommandRunner(root, platform),
  );
  const unitCheck = commands.find((check) => check.name === 'unit');
  const e2eCheck = commands.find((check) => check.name === 'e2e');
  const buildCheck = commands.find((check) => check.name === 'build');
  const [unit, e2e, webAssets, installer, accessibility, loadedBaseline] = await Promise.all([
    readCommandOutput(join(outputDirectory, 'vitest-report.json'), parseVitestReport, unitCheck),
    readCommandOutput(
      join(outputDirectory, 'playwright-report.json'),
      parsePlaywrightReport,
      e2eCheck,
    ),
    buildCheck?.status === 'passed'
      ? measureBuildAssets(join(root, 'dist'))
      : Promise.resolve({
          status: 'unavailable',
          reason:
            'The current production build did not pass; existing dist files are not treated as current output.',
        }),
    measureInstaller(env.CASEFORGE_INSTALLER_PATH, {
      sourceCommit: env.CASEFORGE_INSTALLER_SOURCE_COMMIT ?? commit,
      workflowUrl: env.CASEFORGE_INSTALLER_WORKFLOW_URL,
      signatureStatus: env.CASEFORGE_INSTALLER_SIGNATURE_STATUS,
      buildStatus: env.CASEFORGE_DESKTOP_BUILD_STATUS,
      startupSmokeStatus: env.CASEFORGE_DESKTOP_STARTUP_SMOKE_STATUS,
    }),
    readAccessibilityScans(outputDirectory).catch((error) => ({
      status: 'unavailable',
      reason: errorText(error),
      scans: [],
      totals: { critical: 0, serious: 0, moderate: 0, minor: 0 },
    })),
    readBaseline(join(root, 'docs', 'QUALITY_BASELINE.json')),
  ]);
  const baseline = Object.hasOwn(options, 'baseline') ? options.baseline : loadedBaseline;
  const source = options.source ?? readGitSource(root, env);
  const uiSmokeCommand = commands.find((check) => check.name === 'desktop-ui');
  const desktopUiEvidence = await verifyDesktopUiEvidence(
    uiSmokeCommand ? join(outputDirectory, 'desktop-ui-evidence.json') : null,
    {
      installerPath: env.CASEFORGE_INSTALLER_PATH,
      installerSha256: installer.sha256,
      installedExecutablePath: env.CASEFORGE_APP_BINARY,
      installerSourceCommit: env.CASEFORGE_INSTALLER_SOURCE_COMMIT,
      installerApplicationTreeSha256: env.CASEFORGE_INSTALLER_APP_SOURCE_TREE_SHA256,
      testedCheckoutSha: source.testedCheckoutSha,
      testedApplicationTreeSha256: source.applicationSourceTreeSha256,
      hosted: env.GITHUB_ACTIONS === 'true',
      eventName: env.GITHUB_EVENT_NAME ?? null,
      runId: env.GITHUB_RUN_ID ?? null,
      workflowName: env.GITHUB_WORKFLOW ?? null,
      workflowUrl: githubRunUrl(env),
    },
  );
  const report = buildQualityReport({
    generatedAt,
    source,
    githubActionsRunUrl: options.githubActionsRunUrl ?? githubRunUrl(env),
    commands,
    tests: { unit, e2e },
    accessibility,
    webAssets,
    desktopBuildDurationMs: optionalDuration(env.CASEFORGE_DESKTOP_BUILD_DURATION_MS),
    installer,
    desktopBuildStatus: optionalStatus(
      env.CASEFORGE_DESKTOP_BUILD_STATUS,
      'not performed in this workflow',
    ),
    installerSmokeStatus: optionalStatus(
      env.CASEFORGE_INSTALLER_SMOKE_STATUS,
      'not performed in this workflow',
    ),
    desktopUiEvidence,
    hostedExecution: env.GITHUB_ACTIONS === 'true',
    windowsInstallerExpected: Boolean(env.CASEFORGE_INSTALLER_PATH),
    startupSmokeStatus: optionalStatus(
      env.CASEFORGE_DESKTOP_STARTUP_SMOKE_STATUS,
      'not performed in this workflow',
    ),
    rendererOfflineStatus: optionalStatus(
      env.CASEFORGE_RENDERER_OFFLINE_STATUS,
      'not performed in this workflow',
    ),
    ownerOfflineStatus: optionalStatus(env.CASEFORGE_OWNER_OFFLINE_STATUS, 'not verified'),
    baseline,
  });
  report.artifactDirectory = relative(root, outputDirectory).replaceAll('\\', '/');
  const jsonPath = join(outputDirectory, 'quality-report.json');
  const markdownPath = join(outputDirectory, 'quality-report.md');
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- fixed file names inside this run's output folder.
  await writeFile(jsonPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- fixed file names inside this run's output folder.
  await writeFile(markdownPath, renderMarkdown(report), 'utf8');

  return { report, jsonPath, markdownPath };
}

export function selectQualityExitStatus(report, args) {
  if (args.some((arg) => arg !== '--automation-only') || args.length > 1) {
    throw new Error('Unsupported quality report argument.');
  }
  return args[0] === '--automation-only' ? report.automationStatus : report.status;
}

async function main() {
  const args = process.argv.slice(2);
  const { report, jsonPath, markdownPath } = await generateQualityReport();
  console.log(`Quality report: ${markdownPath}`);
  console.log(`Machine-readable report: ${jsonPath}`);
  console.log(`Evaluation status: ${report.status}`);
  console.log(`Automated checks status: ${report.automationStatus}`);
  console.log(`Release readiness: ${report.releaseReadiness.status}`);
  const selectedStatus = selectQualityExitStatus(report, args);
  if (selectedStatus !== 'passed') {
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(`Quality report generation failed: ${errorText(error)}`);
    process.exitCode = 1;
  });
}
