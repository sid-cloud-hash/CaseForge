/** Builds the CaseForge quality report. The work is split across scripts/quality-report/. */
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { getApplicationSourceTreeSha256, verifyDesktopUiEvidence } from './desktop-ui-evidence.mjs';
import { buildQualityReport } from './quality-report/build-report.mjs';
import { createCommandRunner } from './quality-report/command-runner.mjs';
import { createQualityCommands, errorText, runCommands } from './quality-report/commands.mjs';
import { renderMarkdown } from './quality-report/markdown.mjs';
import {
  gitCommitParents,
  gitValue,
  githubRunUrl,
  measureBuildAssets,
  measureInstaller,
  readJsonReport,
} from './quality-report/measurements.mjs';
import { parsePlaywrightReport, parseVitestReport } from './quality-report/parsers.mjs';
import { readAccessibilityScans } from './quality-report/scorecard.mjs';

export { buildQualityReport } from './quality-report/build-report.mjs';
export { createCommandRunner } from './quality-report/command-runner.mjs';
export { createQualityCommands, runCommands } from './quality-report/commands.mjs';
export { renderMarkdown } from './quality-report/markdown.mjs';
export { measureBuildAssets, measureInstaller } from './quality-report/measurements.mjs';
export { parsePlaywrightReport, parseVitestReport } from './quality-report/parsers.mjs';
export { compareBaseline } from './quality-report/recommendations.mjs';

const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));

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
