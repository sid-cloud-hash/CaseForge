// @vitest-environment node

import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildQualityReport,
  compareBaseline,
  createCommandRunner,
  createQualityCommands,
  generateQualityReport,
  measureBuildAssets,
  measureInstaller,
  parsePlaywrightReport,
  parseVitestReport,
  renderMarkdown,
  runCommands,
  selectQualityExitStatus,
} from './quality-report.mjs';
import {
  desktopUiChecks,
  getApplicationSourceTreeSha256,
  isPathWithinDirectory,
  verifyDesktopUiEvidence,
  writeDesktopUiEvidence,
} from './desktop-ui-evidence.mjs';

const temporaryDirectories = [];
const gfmRenderContext = 'sid-cloud-hash/CaseForge';

function renderGitHubMarkdown(markdown) {
  return execFileSync('gh', ['api', 'markdown', '--input', '-'], {
    input: JSON.stringify({ text: markdown, mode: 'gfm', context: gfmRenderContext }),
    encoding: 'utf8',
  });
}

function githubMarkdownApiAvailable() {
  try {
    renderGitHubMarkdown('CaseForge markdown probe');
    return true;
  } catch {
    return false;
  }
}

const gfmIntegrationEnabled = process.env.CASEFORGE_GFM_INTEGRATION === 'true';
const itIfGitHubMarkdownApi = gfmIntegrationEnabled && githubMarkdownApiAvailable() ? it : it.skip;

function runFixtureGit(directory, args, options = {}) {
  return execFileSync('git', ['-c', 'commit.gpgsign=false', ...args], {
    cwd: directory,
    ...options,
  });
}

async function createTemporaryDirectory() {
  const directory = await mkdtemp(join(tmpdir(), 'caseforge-quality-report-'));
  temporaryDirectories.push(directory);
  return directory;
}

async function createGitProjectDirectory() {
  const directory = await createTemporaryDirectory();
  await writeFile(join(directory, 'fixture.txt'), 'quality-report test project');
  execFileSync('git', ['init', '--quiet'], { cwd: directory });
  execFileSync('git', ['config', 'user.name', 'CaseForge Tests'], { cwd: directory });
  execFileSync('git', ['config', 'user.email', 'caseforge-tests@example.invalid'], {
    cwd: directory,
  });
  execFileSync('git', ['config', 'commit.gpgsign', 'false'], { cwd: directory });
  execFileSync('git', ['add', 'fixture.txt'], { cwd: directory });
  runFixtureGit(directory, ['commit', '--quiet', '-m', 'quality report fixture']);
  return directory;
}

async function commitBuildAsset(projectDirectory) {
  const distDirectory = join(projectDirectory, 'dist');
  await mkdir(distDirectory, { recursive: true });
  await writeFile(join(distDirectory, 'index.html'), '<main>quality fixture</main>');
  execFileSync('git', ['add', 'dist/index.html'], { cwd: projectDirectory });
  runFixtureGit(projectDirectory, ['commit', '--quiet', '-m', 'add build asset fixture']);
}

async function checkoutPullRequestMerge(projectDirectory) {
  const pullRequestHeadSha = execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: projectDirectory,
    encoding: 'utf8',
  }).trim();
  const baseSha = execFileSync('git', ['rev-parse', 'HEAD^'], {
    cwd: projectDirectory,
    encoding: 'utf8',
  }).trim();
  const treeSha = execFileSync('git', ['rev-parse', `${pullRequestHeadSha}^{tree}`], {
    cwd: projectDirectory,
    encoding: 'utf8',
  }).trim();
  const mergeSha = runFixtureGit(projectDirectory, [
    'commit-tree',
    treeSha,
    '-p',
    baseSha,
    '-p',
    pullRequestHeadSha,
    '-m',
    'fixture PR merge',
  ])
    .toString('utf8')
    .trim();
  execFileSync('git', ['checkout', '--quiet', '--detach', mergeSha], { cwd: projectDirectory });
  await writeFile(join(projectDirectory, '.git', 'shallow'), `${mergeSha}\n`);
  return { pullRequestHeadSha, mergeSha };
}

async function generateSuccessfulReport(projectDirectory, outputDirectory, options = {}) {
  return generateQualityReport({
    projectDirectory,
    outputDirectory,
    runner: successfulRunnerFor(outputDirectory),
    platform: 'win32',
    env: {
      CASEFORGE_INSTALLER_PATH: join(outputDirectory, 'absent-installer.exe'),
      ...options.env,
    },
    generatedAt: '2026-10-31T17:31:00.000Z',
    baseline: options.baseline ?? { checks: { lint: 'failed' } },
  });
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

function nativeVitestReport() {
  return JSON.stringify({
    numTotalTestSuites: 2,
    numPassedTestSuites: 1,
    numFailedTestSuites: 1,
    numPendingTestSuites: 0,
    numTotalTests: 4,
    numPassedTests: 2,
    numFailedTests: 1,
    numPendingTests: 1,
    testResults: [
      {
        name: 'src/cases/case-001/case.test.ts',
        assertionResults: [
          { fullName: 'case evidence is present', status: 'passed' },
          { fullName: 'case answer is defensible', status: 'failed' },
        ],
      },
      {
        name: 'src/features/investigation/Investigation.test.tsx',
        assertionResults: [
          { fullName: 'opens the evidence review', status: 'passed' },
          { fullName: 'keeps feedback pending', status: 'pending' },
        ],
      },
    ],
  });
}

function passingNativeVitestReport() {
  return JSON.stringify({
    numTotalTestSuites: 1,
    numPassedTestSuites: 1,
    numFailedTestSuites: 0,
    numPendingTestSuites: 0,
    numTotalTests: 2,
    numPassedTests: 2,
    numFailedTests: 0,
    numPendingTests: 0,
    testResults: [
      {
        name: 'src/quality-report.test.mjs',
        assertionResults: [
          { fullName: 'quality report is generated', status: 'passed' },
          { fullName: 'manual reviews remain unverified', status: 'passed' },
        ],
      },
    ],
  });
}

function nativePlaywrightReport() {
  return JSON.stringify({
    stats: {
      startTime: '2026-10-31T12:00:00.000Z',
      duration: 125,
      expected: 2,
      skipped: 1,
      unexpected: 1,
      flaky: 0,
    },
    suites: [
      {
        title: 'app-shell.spec.ts',
        file: 'tests/e2e/app-shell.spec.ts',
        suites: [
          {
            title: 'CaseForge entry',
            specs: [
              {
                title: 'opens the first case',
                tests: [
                  {
                    expectedStatus: 'passed',
                    results: [{ status: 'passed' }],
                  },
                ],
              },
              {
                title: 'shows the case briefing',
                tests: [
                  {
                    expectedStatus: 'passed',
                    results: [{ status: 'failed' }],
                  },
                ],
              },
              {
                title: 'keeps the feedback review optional',
                tests: [
                  {
                    expectedStatus: 'skipped',
                    results: [{ status: 'skipped' }],
                  },
                ],
              },
              {
                title: 'returns to the overview after a retry',
                tests: [
                  {
                    expectedStatus: 'passed',
                    results: [{ status: 'failed' }, { status: 'passed' }],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  });
}

function passingNativePlaywrightReport() {
  return JSON.stringify({
    suites: [
      {
        title: 'app-shell.spec.ts',
        suites: [
          {
            title: 'CaseForge entry',
            specs: [
              {
                title: 'opens the first case',
                tests: [{ expectedStatus: 'passed', results: [{ status: 'passed' }] }],
              },
            ],
          },
        ],
      },
    ],
  });
}

function accessibilityScan() {
  return JSON.stringify({ state: 'overview', violations: [] });
}

async function waitForProcessTermination(pid, timeoutMs = 3000) {
  const deadline = Date.now() + timeoutMs;
  do {
    try {
      process.kill(pid, 0);
    } catch (error) {
      if (error.code === 'ESRCH') return;
      throw error;
    }

    if (process.platform === 'linux') {
      try {
        const stat = await readFile(`/proc/${pid}/stat`, 'utf8');
        if (/^\d+ \(.*\) Z /.test(stat)) return;
      } catch (error) {
        if (['ENOENT', 'ESRCH'].includes(error.code)) return;
        throw error;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  } while (Date.now() < deadline);
  throw new Error(`Timed-out child process ${pid} remained running.`);
}

async function readProcessIdentity(pid) {
  if (!Number.isInteger(pid) || pid <= 0) {
    return null;
  }

  if (process.platform === 'linux') {
    try {
      const stat = await readFile(`/proc/${pid}/stat`, 'utf8');
      const commEnd = stat.lastIndexOf(') ');
      if (commEnd === -1) return null;
      const fieldsAfterComm = stat
        .slice(commEnd + 2)
        .trim()
        .split(/\s+/);
      const startTicks = fieldsAfterComm[19];
      return typeof startTicks === 'string' && startTicks.length > 0
        ? { pid, token: `linux:${startTicks}` }
        : null;
    } catch (error) {
      if (['ENOENT', 'ESRCH'].includes(error.code)) return null;
      throw error;
    }
  }

  if (process.platform === 'win32') {
    const command = [
      '$ErrorActionPreference = "Stop"',
      `$process = Get-CimInstance Win32_Process -Filter "ProcessId = ${pid}" | Select-Object -First 1 ProcessId, CreationDate`,
      'if ($null -eq $process) { [Console]::Out.Write(""); exit 0 }',
      '$creationTime = $null',
      'if ($process.CreationDate -is [datetime]) {',
      '$creationTime = $process.CreationDate.ToUniversalTime().ToString("o")',
      '} elseif ($process.CreationDate) {',
      '$creationTime = ([System.Management.ManagementDateTimeConverter]::ToDateTime($process.CreationDate)).ToUniversalTime().ToString("o")',
      '}',
      '[Console]::Out.Write(([PSCustomObject]@{ pid = [int]$process.ProcessId; creationTime = $creationTime } | ConvertTo-Json -Compress))',
    ].join('; ');
    const executables = ['pwsh', 'powershell.exe'];
    for (const executable of executables) {
      try {
        const output = execFileSync(
          executable,
          [
            '-NoLogo',
            '-NoProfile',
            '-NonInteractive',
            '-ExecutionPolicy',
            'Bypass',
            '-Command',
            command,
          ],
          { encoding: 'utf8' },
        ).trim();
        if (!output) return null;
        const parsed = JSON.parse(output);
        if (!Number.isInteger(parsed.pid) || parsed.pid <= 0) return null;
        if (typeof parsed.creationTime !== 'string' || !parsed.creationTime.trim()) return null;
        return { pid: parsed.pid, token: `win32:${parsed.creationTime}` };
      } catch (error) {
        if (error?.code === 'ENOENT') {
          continue;
        }
        throw error;
      }
    }
    return null;
  }

  try {
    process.kill(pid, 0);
    return { pid, token: `pid:${pid}` };
  } catch (error) {
    if (error.code === 'ESRCH') return null;
    throw error;
  }
}

function processIdentityMatches(expected, observed) {
  return Boolean(
    expected && observed && expected.pid === observed.pid && expected.token === observed.token,
  );
}

function validQualityReportInput(overrides = {}) {
  const commands = [{ name: 'lint', command: 'npm run lint', status: 'passed', exitCode: 0 }];
  const tests = {
    unit: {
      status: 'available',
      total: 1,
      passed: 1,
      failed: 0,
      skipped: 0,
      suites: [],
      tests: [],
    },
    e2e: { status: 'available', total: 1, passed: 1, failed: 0, skipped: 0, flaky: 0, tests: [] },
  };
  const webAssets = {
    status: 'available',
    assets: [],
    totals: {
      html: { bytes: 100, gzipBytes: 40 },
      css: { bytes: 200, gzipBytes: 80 },
      js: { bytes: 300, gzipBytes: 120 },
    },
  };
  const accessibility = {
    status: 'available',
    scans: [],
    totals: { critical: 0, serious: 0, moderate: 0, minor: 0 },
  };
  const baseline = {
    sourceCommit: 'previous123',
    capturedAt: '2026-10-30T12:00:00.000Z',
    checks: { lint: 'failed' },
    tests: { unit: { passed: 1, total: 1 }, e2e: { passed: 1, total: 1 } },
    performance: {
      web: {
        totals: {
          html: { bytes: 100 },
          css: { bytes: 200 },
          js: { bytes: 300 },
        },
      },
    },
    accessibility: { axe: 'not measured' },
  };

  return {
    generatedAt: '2026-10-31T17:31:00.000Z',
    source: {
      testedCheckoutSha: '01b887a',
      sourceBranch: 'phase-7-ccie',
      dirty: false,
      dirtyPathCount: 0,
    },
    commands,
    tests,
    accessibility,
    webAssets,
    installer: { status: 'unavailable', reason: 'not supplied' },
    desktopBuildStatus: 'success',
    installerSmokeStatus: 'success',
    startupSmokeStatus: 'passed',
    rendererOfflineStatus: 'not performed in this workflow',
    baseline,
    ...overrides,
  };
}

async function createDesktopUiEvidenceFixture(options = {}) {
  const directory = await createTemporaryDirectory();
  const installerPath = join(directory, 'CaseForge-Setup-x64.exe');
  const installedExecutablePath = join(directory, 'caseforge.exe');
  const evidencePath = join(directory, 'desktop-ui-evidence.json');
  const installerBytes = Buffer.from('synthetic installer fixture');
  const executableBytes = Buffer.from('synthetic installed executable fixture');
  await writeFile(installerPath, installerBytes);
  await writeFile(installedExecutablePath, executableBytes);
  const installerSha256 = createHash('sha256').update(installerBytes).digest('hex');
  const installedExecutableSha256 = createHash('sha256').update(executableBytes).digest('hex');
  const applicationTreeSha256 = 'a'.repeat(64);
  const evidence = {
    schemaVersion: 1,
    result: 'passed',
    completedAt: '2026-11-06T20:00:00.000Z',
    source: {
      testedCheckoutSha: '1'.repeat(40),
      testedApplicationTreeSha256: applicationTreeSha256,
      installerSourceCommit: '2'.repeat(40),
      installerApplicationTreeSha256: applicationTreeSha256,
    },
    artifact: { installerSha256, installedExecutableSha256 },
    execution: {
      mode: options.mode ?? 'owner',
      eventName: options.mode === 'hosted' ? 'pull_request' : null,
      runId: options.mode === 'hosted' ? '123456789' : null,
      workflowName: options.mode === 'hosted' ? 'Windows installer' : null,
      workflowUrl:
        options.mode === 'hosted'
          ? 'https://github.com/sid-cloud-hash/CaseForge/actions/runs/123456789'
          : null,
    },
    checks: [...desktopUiChecks],
    network: { method: 'webview-resource-timing', externalHttpOriginCount: 0 },
  };
  await writeFile(evidencePath, `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');

  return {
    directory,
    evidencePath,
    evidence,
    installerPath,
    installedExecutablePath,
    installerSha256,
    applicationTreeSha256,
    expected: {
      installerPath,
      installerSha256,
      installedExecutablePath,
      installerSourceCommit: '2'.repeat(40),
      installerApplicationTreeSha256: applicationTreeSha256,
      testedCheckoutSha: '1'.repeat(40),
      testedApplicationTreeSha256: applicationTreeSha256,
      hosted: options.mode === 'hosted',
      eventName: options.mode === 'hosted' ? 'pull_request' : null,
      runId: options.mode === 'hosted' ? '123456789' : null,
      workflowName: options.mode === 'hosted' ? 'Windows installer' : null,
      workflowUrl:
        options.mode === 'hosted'
          ? 'https://github.com/sid-cloud-hash/CaseForge/actions/runs/123456789'
          : null,
    },
  };
}

async function writeNativeReports(outputDirectory, options = {}) {
  const vitest = options.vitest ?? passingNativeVitestReport();
  const playwright = options.playwright ?? passingNativePlaywrightReport();
  await writeFile(join(outputDirectory, 'vitest-report.json'), vitest, 'utf8');
  await writeFile(join(outputDirectory, 'playwright-report.json'), playwright, 'utf8');
  await writeFile(
    join(outputDirectory, 'accessibility-overview.json'),
    accessibilityScan(),
    'utf8',
  );
}

function successfulRunnerFor(outputDirectory, overrides = {}) {
  return async (descriptor) => {
    if (descriptor.name === 'unit' || descriptor.name === 'e2e') {
      await writeNativeReports(outputDirectory, overrides);
    }
    return {
      exitCode: 0,
      durationMs: 7,
      stdout: `${descriptor.name} completed`,
      stderr: '',
    };
  };
}

describe('createQualityCommands', () => {
  it('uses the supplied platform and report paths in default command descriptors', async () => {
    const outputDirectory = await createTemporaryDirectory();

    const linuxCommands = createQualityCommands(outputDirectory, 'linux');
    const installCommand = linuxCommands.find((entry) => entry.name === 'install');
    const unitCommand = linuxCommands.find((entry) => entry.name === 'unit');
    const e2eCommand = linuxCommands.find((entry) => entry.name === 'e2e');
    const browserInstall = linuxCommands.find((entry) => entry.name === 'browser-install');

    expect(unitCommand).toMatchObject({
      name: 'unit',
      label: 'npm run test',
      executable: 'npm',
      args: [
        'run',
        'test',
        '--',
        '--reporter=json',
        `--outputFile=${join(outputDirectory, 'vitest-report.json')}`,
      ],
    });
    expect(installCommand).toMatchObject({
      label: 'npm ci --include=dev',
      args: ['ci', '--include=dev'],
    });
    expect(e2eCommand.env).toEqual({
      PLAYWRIGHT_JSON_OUTPUT_NAME: join(outputDirectory, 'playwright-report.json'),
      CASEFORGE_QUALITY_OUTPUT_DIRECTORY: outputDirectory,
    });
    expect(browserInstall.args).toEqual(['playwright', 'install', 'chromium']);
    expect(linuxCommands.find((entry) => entry.name === 'browser-preflight')).toMatchObject({
      executable: 'node',
      args: ['scripts/linux-browser-preflight.mjs'],
    });
    expect(linuxCommands.findIndex((entry) => entry.name === 'browser-preflight')).toBeLessThan(
      linuxCommands.findIndex((entry) => entry.name === 'e2e'),
    );
    expect(
      createQualityCommands(outputDirectory, 'win32').some(
        (entry) => entry.name === 'browser-preflight',
      ),
    ).toBe(false);
    expect(
      createQualityCommands(outputDirectory, 'win32').find(
        (entry) => entry.name === 'browser-install',
      ).args,
    ).toEqual(['playwright', 'install', 'chromium']);
    expect(
      createQualityCommands(outputDirectory, 'win32', {
        CASEFORGE_DESKTOP_UI_SMOKE_STATUS: 'passed',
      }).some((entry) => entry.name === 'desktop-ui'),
    ).toBe(false);
    expect(
      createQualityCommands(outputDirectory, 'win32', {
        CASEFORGE_DESKTOP_UI_SMOKE_ENABLED: 'true',
      }).find((entry) => entry.name === 'desktop-ui'),
    ).toMatchObject({
      executable: 'node',
      args: ['scripts/desktop-ui-smoke.mjs'],
      env: {
        CASEFORGE_DESKTOP_UI_EVIDENCE_PATH: join(outputDirectory, 'desktop-ui-evidence.json'),
      },
    });
    expect(
      linuxCommands.every((entry) => Number.isSafeInteger(entry.timeoutMs) && entry.timeoutMs > 0),
    ).toBe(true);
    expect(unitCommand.timeoutMs).toBeGreaterThan(0);
  });

  it.each(['browser-install', 'browser-preflight'])(
    'keeps a failed %s non-passing even when E2E evidence passes',
    (name) => {
      const input = validQualityReportInput();
      input.tests.e2e = parsePlaywrightReport(passingNativePlaywrightReport());
      input.commands.push({ name, command: name, status: 'failed', exitCode: 1 });
      const report = buildQualityReport(input);
      expect(report.tests.e2e.status).toBe('passed');
      expect(report.automationStatus).toBe('failed');
      expect(report.status).toBe('failed');
    },
  );
});

describe('desktop UI evidence', () => {
  it('accepts only installed executables inside the fresh installer directory', async () => {
    const directory = await createTemporaryDirectory();
    const installDirectory = join(directory, 'CaseForge');
    const executablePath = join(installDirectory, 'CaseForge.exe');

    await mkdir(installDirectory, { recursive: true });

    expect(isPathWithinDirectory(executablePath, installDirectory)).toBe(true);
    expect(isPathWithinDirectory(directory, installDirectory)).toBe(false);
    expect(isPathWithinDirectory(join(directory, 'other.exe'), installDirectory)).toBe(false);
    expect(isPathWithinDirectory('', installDirectory)).toBe(false);
  });

  it('emits a path-free receipt only for a clean, matching application source tree', async () => {
    const directory = await createTemporaryDirectory();
    const projectDirectory = join(directory, 'repo');
    const sourceFile = join(projectDirectory, 'src', 'main.ts');
    const evidencePath = join(directory, 'desktop-ui-evidence.json');
    const installerPath = join(directory, 'installer.exe');
    const installedExecutablePath = join(directory, 'caseforge.exe');
    await mkdir(join(projectDirectory, 'src'), { recursive: true });
    await writeFile(sourceFile, 'export const trainingApp = true;\n');
    await writeFile(installerPath, 'synthetic installer bytes');
    await writeFile(installedExecutablePath, 'synthetic installed executable bytes');
    execFileSync('git', ['init', '--quiet'], { cwd: projectDirectory });
    execFileSync('git', ['config', 'user.name', 'CaseForge Tests'], { cwd: projectDirectory });
    execFileSync('git', ['config', 'user.email', 'caseforge-tests@example.invalid'], {
      cwd: projectDirectory,
    });
    execFileSync('git', ['add', 'src/main.ts'], { cwd: projectDirectory });
    runFixtureGit(projectDirectory, ['commit', '--quiet', '-m', 'application source fixture']);
    const applicationTreeSha256 = getApplicationSourceTreeSha256(projectDirectory);
    const installerSourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: projectDirectory,
      encoding: 'utf8',
    }).trim();
    const receipt = await writeDesktopUiEvidence({
      evidencePath,
      installerPath,
      installedExecutablePath,
      installerSourceCommit,
      installerApplicationTreeSha256: applicationTreeSha256,
      root: projectDirectory,
      env: {},
    });
    const serialized = await readFile(evidencePath, 'utf8');
    const verifiedReceipt = await verifyDesktopUiEvidence(evidencePath, {
      installerPath,
      installerSha256: createHash('sha256').update('synthetic installer bytes').digest('hex'),
      installedExecutablePath,
      installerSourceCommit,
      installerApplicationTreeSha256: applicationTreeSha256,
      testedCheckoutSha: installerSourceCommit,
      testedApplicationTreeSha256: applicationTreeSha256,
      hosted: false,
      eventName: null,
      runId: null,
      workflowName: null,
      workflowUrl: null,
    });

    expect(receipt.result).toBe('passed');
    expect(verifiedReceipt.status).toBe('verified');
    expect(receipt.checks).toEqual(desktopUiChecks);
    expect(receipt.execution).toEqual({
      mode: 'owner',
      eventName: null,
      runId: null,
      workflowName: null,
      workflowUrl: null,
    });
    expect(receipt.artifact.installedExecutableSha256).toBe(
      createHash('sha256').update('synthetic installed executable bytes').digest('hex'),
    );
    expect(serialized).not.toContain(directory);
    expect(JSON.parse(serialized)).not.toHaveProperty('path');
  });

  it('does not emit evidence when the source tree is dirty', async () => {
    const directory = await createTemporaryDirectory();
    const projectDirectory = join(directory, 'repo');
    const sourceFile = join(projectDirectory, 'src', 'main.ts');
    const evidencePath = join(directory, 'desktop-ui-evidence.json');
    const installerPath = join(directory, 'installer.exe');
    const installedExecutablePath = join(directory, 'caseforge.exe');
    await mkdir(join(projectDirectory, 'src'), { recursive: true });
    await writeFile(sourceFile, 'export const trainingApp = true;\n');
    await writeFile(installerPath, 'synthetic installer bytes');
    await writeFile(installedExecutablePath, 'synthetic installed executable bytes');
    execFileSync('git', ['init', '--quiet'], { cwd: projectDirectory });
    execFileSync('git', ['config', 'user.name', 'CaseForge Tests'], { cwd: projectDirectory });
    execFileSync('git', ['config', 'user.email', 'caseforge-tests@example.invalid'], {
      cwd: projectDirectory,
    });
    execFileSync('git', ['add', 'src/main.ts'], { cwd: projectDirectory });
    runFixtureGit(projectDirectory, ['commit', '--quiet', '-m', 'application source fixture']);
    const applicationTreeSha256 = getApplicationSourceTreeSha256(projectDirectory);
    await writeFile(sourceFile, 'export const trainingApp = false;\n');

    await expect(
      writeDesktopUiEvidence({
        evidencePath,
        installerPath,
        installedExecutablePath,
        installerSourceCommit: '2'.repeat(40),
        installerApplicationTreeSha256: applicationTreeSha256,
        root: projectDirectory,
        env: {},
      }),
    ).rejects.toThrow('dirty working tree');
    await expect(readFile(evidencePath, 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('validates owner evidence against the measured installer and installed executable', async () => {
    const fixture = await createDesktopUiEvidenceFixture();

    const result = await verifyDesktopUiEvidence(fixture.evidencePath, fixture.expected);

    expect(result).toMatchObject({
      status: 'verified',
      mode: 'owner',
      artifact: {
        installerSha256: fixture.installerSha256,
      },
      source: {
        testedCheckoutSha: '1'.repeat(40),
        testedApplicationTreeSha256: fixture.applicationTreeSha256,
      },
    });
  });

  it('rejects missing evidence files', async () => {
    const fixture = await createDesktopUiEvidenceFixture();

    const result = await verifyDesktopUiEvidence(
      join(fixture.directory, 'missing-evidence.json'),
      fixture.expected,
    );

    expect(result.status).toBe('invalid');
    expect(result.reason).toMatch(/did not produce/i);
  });

  it('rejects malformed or path-bearing evidence', async () => {
    const fixture = await createDesktopUiEvidenceFixture();
    await writeFile(fixture.evidencePath, '{invalid json');

    const malformedResult = await verifyDesktopUiEvidence(fixture.evidencePath, fixture.expected);

    expect(malformedResult.status).toBe('invalid');
    expect(malformedResult.reason).toMatch(/could not be parsed/i);

    fixture.evidence.localPath = 'C:\\Users\\learner\\report.md';
    await writeFile(fixture.evidencePath, JSON.stringify(fixture.evidence));
    const pathBearingResult = await verifyDesktopUiEvidence(fixture.evidencePath, fixture.expected);

    expect(pathBearingResult.status).toBe('invalid');
    expect(pathBearingResult.reason).toMatch(/unexpected fields/i);
  });

  it('rejects an installer hash mismatch', async () => {
    const fixture = await createDesktopUiEvidenceFixture();
    fixture.evidence.artifact.installerSha256 = 'f'.repeat(64);
    await writeFile(fixture.evidencePath, JSON.stringify(fixture.evidence));

    const result = await verifyDesktopUiEvidence(fixture.evidencePath, fixture.expected);

    expect(result.status).toBe('invalid');
    expect(result.reason).toMatch(/installer hash/i);
  });

  it('rejects an installed executable hash mismatch', async () => {
    const fixture = await createDesktopUiEvidenceFixture();
    fixture.evidence.artifact.installedExecutableSha256 = 'f'.repeat(64);
    await writeFile(fixture.evidencePath, JSON.stringify(fixture.evidence));

    const result = await verifyDesktopUiEvidence(fixture.evidencePath, fixture.expected);

    expect(result.status).toBe('invalid');
    expect(result.reason).toMatch(/executable hash/i);
  });

  it('rejects installer application-source and tested-checkout mismatches', async () => {
    const fixture = await createDesktopUiEvidenceFixture();
    fixture.evidence.source.installerApplicationTreeSha256 = 'b'.repeat(64);
    await writeFile(fixture.evidencePath, JSON.stringify(fixture.evidence));

    const sourceResult = await verifyDesktopUiEvidence(fixture.evidencePath, fixture.expected);

    expect(sourceResult.status).toBe('invalid');
    expect(sourceResult.reason).toMatch(/source tree/i);

    fixture.evidence.source.installerApplicationTreeSha256 = fixture.applicationTreeSha256;
    fixture.evidence.source.testedCheckoutSha = '3'.repeat(40);
    await writeFile(fixture.evidencePath, JSON.stringify(fixture.evidence));
    const checkoutResult = await verifyDesktopUiEvidence(fixture.evidencePath, fixture.expected);

    expect(checkoutResult.status).toBe('invalid');
    expect(checkoutResult.reason).toMatch(/tested source/i);
  });

  it('rejects an installer source commit mismatch', async () => {
    const fixture = await createDesktopUiEvidenceFixture();

    const result = await verifyDesktopUiEvidence(fixture.evidencePath, {
      ...fixture.expected,
      installerSourceCommit: '4'.repeat(40),
    });

    expect(result.status).toBe('invalid');
    expect(result.reason).toMatch(/source commit/i);
  });

  it('rejects owner evidence presented as a hosted workflow run', async () => {
    const fixture = await createDesktopUiEvidenceFixture();

    const result = await verifyDesktopUiEvidence(fixture.evidencePath, {
      ...fixture.expected,
      hosted: true,
      eventName: 'pull_request',
      runId: '123456789',
      workflowName: 'Windows installer',
      workflowUrl: 'https://github.com/sid-cloud-hash/CaseForge/actions/runs/123456789',
    });

    expect(result.status).toBe('invalid');
    expect(result.reason).toMatch(/run metadata/i);
  });

  it('rejects hosted evidence with missing run metadata', async () => {
    const fixture = await createDesktopUiEvidenceFixture({ mode: 'hosted' });
    fixture.evidence.execution.workflowUrl = null;
    await writeFile(fixture.evidencePath, JSON.stringify(fixture.evidence));

    const result = await verifyDesktopUiEvidence(fixture.evidencePath, {
      ...fixture.expected,
      workflowUrl: null,
    });

    expect(result.status).toBe('invalid');
    expect(result.reason).toMatch(/missing GitHub Actions run metadata/i);
  });

  it('accepts hosted evidence only for the matching GitHub Actions run', async () => {
    const fixture = await createDesktopUiEvidenceFixture({ mode: 'hosted' });

    const verified = await verifyDesktopUiEvidence(fixture.evidencePath, fixture.expected);
    const report = buildQualityReport(
      validQualityReportInput({
        commands: [
          { name: 'lint', command: 'npm run lint', status: 'passed', exitCode: 0 },
          {
            name: 'desktop-ui',
            command: 'node scripts/desktop-ui-smoke.mjs',
            status: 'passed',
            exitCode: 0,
          },
        ],
        installer: {
          status: 'available',
          filename: 'CaseForge-Setup-x64.exe',
          bytes: 42,
          sha256: fixture.installerSha256,
          signatureStatus: 'NotSigned',
          buildStatus: 'success',
          startupSmokeStatus: 'passed',
        },
        desktopUiEvidence: verified,
        hostedExecution: true,
      }),
    );

    expect(report.desktop.hostedUiSmokeStatus).toBe('passed');
    expect(report.desktop.ownerUiEvidenceStatus).toBe('not supplied');
  });

  it('does not report hosted UI success when a valid receipt accompanies a failed command', async () => {
    const fixture = await createDesktopUiEvidenceFixture({ mode: 'hosted' });
    const verified = await verifyDesktopUiEvidence(fixture.evidencePath, fixture.expected);
    const report = buildQualityReport(
      validQualityReportInput({
        commands: [
          {
            name: 'desktop-ui',
            command: 'node scripts/desktop-ui-smoke.mjs',
            status: 'failed',
            exitCode: 1,
          },
        ],
        installer: {
          status: 'available',
          filename: 'CaseForge-Setup-x64.exe',
          bytes: 42,
          sha256: fixture.installerSha256,
          signatureStatus: 'NotSigned',
          buildStatus: 'success',
          startupSmokeStatus: 'passed',
        },
        desktopUiEvidence: verified,
        hostedExecution: true,
      }),
    );

    expect(report.desktop.hostedUiSmokeStatus).toBe('failed');
    expect(report.status).toBe('failed');
  });
});

describe('runCommands', () => {
  it('passes full descriptors to the runner and records successful status, exit code, and diagnostics', async () => {
    const commands = [
      {
        name: 'typecheck',
        label: 'npm run typecheck',
        executable: 'npm',
        args: ['run', 'typecheck'],
        env: { CI: 'true' },
      },
    ];
    let receivedDescriptor;

    const results = await runCommands(commands, async (descriptor) => {
      receivedDescriptor = descriptor;
      return { exitCode: 0, durationMs: 12, stdout: 'types are valid', stderr: '' };
    });

    expect(receivedDescriptor).toBe(commands[0]);
    expect(results).toEqual([
      {
        name: 'typecheck',
        command: 'npm run typecheck',
        status: 'passed',
        exitCode: 0,
        durationMs: 12,
        stdout: 'types are valid',
        stderr: '',
      },
    ]);
  });

  it('records nonzero failures and continues running subsequent checks', async () => {
    const commands = [
      { name: 'unit', label: 'npm run test', executable: 'npm', args: ['run', 'test'], env: {} },
      { name: 'build', label: 'npm run build', executable: 'npm', args: ['run', 'build'], env: {} },
    ];
    const calls = [];

    const results = await runCommands(commands, async (descriptor) => {
      calls.push(descriptor.name);
      return descriptor.name === 'unit'
        ? {
            exitCode: 4,
            durationMs: 5,
            stdout: '1 test failed',
            stderr: 'AssertionError: expected 4',
          }
        : { exitCode: 0, durationMs: 8, stdout: 'build complete', stderr: '' };
    });

    expect(calls).toEqual(['unit', 'build']);
    expect(results).toEqual([
      {
        name: 'unit',
        command: 'npm run test',
        status: 'failed',
        exitCode: 4,
        durationMs: 5,
        stdout: '1 test failed',
        stderr: 'AssertionError: expected 4',
      },
      {
        name: 'build',
        command: 'npm run build',
        status: 'passed',
        exitCode: 0,
        durationMs: 8,
        stdout: 'build complete',
        stderr: '',
      },
    ]);
  });

  it('records runner exceptions as failures and continues the command sequence', async () => {
    const commands = [
      { name: 'lint', label: 'npm run lint', executable: 'npm', args: ['run', 'lint'], env: {} },
      {
        name: 'typecheck',
        label: 'npm run typecheck',
        executable: 'npm',
        args: ['run', 'typecheck'],
        env: {},
      },
    ];
    const calls = [];

    const results = await runCommands(commands, async (descriptor) => {
      calls.push(descriptor.name);
      if (descriptor.name === 'lint') {
        throw Object.assign(new Error('runner could not start'), { code: 'EACCES' });
      }
      return { exitCode: 0, durationMs: 3, stdout: 'ok', stderr: '' };
    });

    expect(calls).toEqual(['lint', 'typecheck']);
    expect(results[0]).toMatchObject({
      name: 'lint',
      status: 'failed',
      exitCode: null,
      errorCode: 'EACCES',
      error: 'Error: runner could not start',
    });
    expect(results[1]).toMatchObject({ name: 'typecheck', status: 'passed', exitCode: 0 });
  });

  it('marks a missing executable unavailable when the runner reports ENOENT', async () => {
    const command = {
      name: 'browser-install',
      label: 'npx playwright install chromium',
      executable: 'npx',
      args: ['playwright', 'install', 'chromium'],
      env: {},
    };

    const [result] = await runCommands([command], async () => {
      throw Object.assign(new Error('spawn npx ENOENT'), { code: 'ENOENT' });
    });

    expect(result).toMatchObject({
      name: 'browser-install',
      command: 'npx playwright install chromium',
      status: 'unavailable',
      exitCode: null,
      errorCode: 'ENOENT',
      error: 'Error: spawn npx ENOENT',
    });
  });

  it('preserves timeout termination diagnostics from the runner', async () => {
    const [result] = await runCommands(
      [{ name: 'timed-check', label: 'timed check', executable: 'node', args: [], env: {} }],
      async () => ({
        exitCode: 0,
        stdout: 'partial output',
        stderr: '',
        timedOut: true,
        timeoutMs: 250,
        errorCode: 'ETIMEDOUT',
        error: 'Command timed out after 250 ms.',
        terminationError: 'taskkill.exe exited with code 128',
      }),
    );

    expect(result).toMatchObject({
      status: 'failed',
      timedOut: true,
      timeoutMs: 250,
      errorCode: 'ETIMEDOUT',
      terminationError: 'taskkill.exe exited with code 128',
    });
  });

  it('marks orphaned-process cleanup diagnostics as failures even when the root exits with code 0', async () => {
    const [result] = await runCommands(
      [{ name: 'tree-check', label: 'tree check', executable: 'node', args: [], env: {} }],
      async () => ({
        exitCode: 0,
        stdout: 'root exited',
        stderr: '',
        orphanedProcessTree: true,
        errorCode: 'EORPHANED',
        error: 'Command exited before the process tree completed; descendant cleanup was required.',
        cleanupAttempted: true,
        cleanupVerified: true,
        terminationError:
          'Command root exited before process-tree completion but left live descendants running: 4242:2026-11-30T00:00:00.000Z',
      }),
    );

    expect(result).toMatchObject({
      status: 'failed',
      exitCode: 0,
      orphanedProcessTree: true,
      cleanupAttempted: true,
      cleanupVerified: true,
      errorCode: 'EORPHANED',
    });
  });

  it('does not treat a still-running process as terminated', async () => {
    await expect(waitForProcessTermination(process.pid, 50)).rejects.toThrow(
      `Timed-out child process ${process.pid} remained running.`,
    );
  });

  it('terminates a timed-out child tree, records diagnostics, and continues later checks', async () => {
    const childScript = [
      "const { spawn } = require('node:child_process');",
      "const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });",
      "console.log('grandchild=' + child.pid);",
      "console.error('child is waiting');",
      'setInterval(() => {}, 1000);',
    ].join('');
    const timeoutCommand = {
      name: 'hung-check',
      label: 'node timeout fixture',
      executable: process.execPath,
      args: ['-e', childScript],
      env: {},
      timeoutMs: 2000,
    };
    const calls = [];
    const runner = createCommandRunner(process.cwd(), process.platform);
    const results = await runCommands(
      [
        timeoutCommand,
        {
          name: 'later-check',
          label: 'later safe check',
          executable: process.execPath,
          args: [],
          env: {},
        },
      ],
      async (entry) => {
        calls.push(entry.name);
        if (entry.name === 'hung-check') {
          return runner(entry);
        }
        return { exitCode: 0, stdout: 'continued', stderr: '' };
      },
    );

    const grandchildPid = Number(results[0].stdout.match(/grandchild=(\d+)/)?.[1]);
    expect(calls).toEqual(['hung-check', 'later-check']);
    expect(results[0]).toMatchObject({
      name: 'hung-check',
      status: 'failed',
      timedOut: true,
      timeoutMs: 2000,
      errorCode: 'ETIMEDOUT',
      error: 'Command timed out after 2000 ms.',
      stdout: `grandchild=${grandchildPid}\n`,
      stderr: 'child is waiting\n',
    });
    expect(Number.isInteger(grandchildPid)).toBe(true);
    await waitForProcessTermination(grandchildPid);
    expect(results[1]).toMatchObject({
      name: 'later-check',
      status: 'passed',
      stdout: 'continued',
    });
  }, 10_000);

  it('cleans up descendants holding inherited pipes after the root exits', async () => {
    const markerDirectory = await createTemporaryDirectory();
    const markerPath = join(markerDirectory, 'descendant-lifecycle.log');
    const grandchildScript = [
      "const { appendFileSync } = require('node:fs');",
      `const markerPath = ${JSON.stringify(markerPath)};`,
      "const mark = (value) => { try { appendFileSync(markerPath, value + '\\n'); } catch {} };",
      "mark('started');",
      "if (process.send) process.send('ready');",
      "process.on('disconnect', () => { mark('disconnected'); });",
      "setInterval(() => { mark('alive'); }, 250);",
    ].join(' ');
    // On Windows, Node places non-detached children in a kill-on-close job object, so the
    // grandchild must break away and must not hold the root's output pipes to outlive it.
    const grandchildOptions =
      process.platform === 'win32'
        ? { detached: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc'] }
        : { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] };
    const childScript = [
      "const { spawn } = require('node:child_process');",
      `const child = spawn(process.execPath, ['-e', ${JSON.stringify(grandchildScript)}], ${JSON.stringify(grandchildOptions)});`,
      "child.once('error', (error) => {",
      "  console.error('grandchild-error=' + error.message);",
      '  process.exit(3);',
      '});',
      'const readyTimeout = setTimeout(() => {',
      "  console.error('grandchild-ready-timeout');",
      '  process.exit(2);',
      '}, 1_000);',
      "child.once('message', (message) => {",
      '  clearTimeout(readyTimeout);',
      "  if (message !== 'ready') {",
      "    console.error('grandchild-ready-invalid=' + String(message));",
      '    process.exit(4);',
      '  }',
      "  console.log('grandchild=' + child.pid);",
      '  process.exit(0);',
      '});',
    ].join('');
    const timeoutCommand = {
      name: 'exited-root-check',
      label: 'node inherited-pipe timeout fixture',
      executable: process.execPath,
      args: ['-e', childScript],
      env: {},
      timeoutMs: 2000,
    };
    const runner = createCommandRunner(process.cwd(), process.platform);
    const results = await runCommands(
      [
        timeoutCommand,
        {
          name: 'later-check',
          label: 'later safe check',
          executable: process.execPath,
          args: [],
          env: {},
        },
      ],
      async (entry) =>
        entry.name === 'exited-root-check'
          ? runner(entry)
          : { exitCode: 0, stdout: 'continued', stderr: '' },
    );
    const grandchildPid = Number(results[0].stdout.match(/grandchild=(\d+)/)?.[1]);
    const grandchildIdentity = Number.isInteger(grandchildPid)
      ? await readProcessIdentity(grandchildPid)
      : null;
    const descendantLifecycle = await readFile(markerPath, 'utf8').catch(() => '');
    const expectedPrimaryFailure =
      process.platform === 'win32'
        ? {
            status: 'failed',
            orphanedProcessTree: true,
            errorCode: 'EORPHANED',
          }
        : {
            status: 'failed',
            timedOut: true,
            timeoutMs: 2000,
            errorCode: 'ETIMEDOUT',
          };
    const cleanupErrors = [];
    const failureDiagnostic = JSON.stringify(
      {
        result: results[0],
        grandchildPid,
        grandchildIdentity,
        descendantLifecycle,
        hasGrandchildPid: Number.isInteger(grandchildPid),
        laterCheck: results[1],
      },
      null,
      2,
    );

    try {
      expect(results[0], failureDiagnostic).toMatchObject(expectedPrimaryFailure);
      expect(Number.isInteger(grandchildPid), failureDiagnostic).toBe(true);
      expect(descendantLifecycle, failureDiagnostic).toContain('disconnected');
      await waitForProcessTermination(grandchildPid);
      expect(results[1], failureDiagnostic).toMatchObject({
        status: 'passed',
        stdout: 'continued',
      });
    } finally {
      if (Number.isInteger(grandchildPid)) {
        const observedIdentity = await readProcessIdentity(grandchildPid);
        const canSafelyTerminate =
          grandchildIdentity === null
            ? observedIdentity !== null
            : processIdentityMatches(grandchildIdentity, observedIdentity);

        if (canSafelyTerminate) {
          try {
            process.kill(grandchildPid, 'SIGKILL');
          } catch (error) {
            if (error.code !== 'ESRCH') cleanupErrors.push(error);
          }
        }
      }
    }

    expect(cleanupErrors).toEqual([]);
  }, 15_000);
});

describe('parseVitestReport', () => {
  it('preserves exact native totals and nested suite and test names', () => {
    const report = parseVitestReport(nativeVitestReport());

    expect(report).toEqual({
      status: 'failed',
      total: 4,
      passed: 2,
      failed: 1,
      skipped: 1,
      suites: [
        {
          name: 'src/cases/case-001/case.test.ts',
          tests: [
            { name: 'case evidence is present', status: 'passed' },
            { name: 'case answer is defensible', status: 'failed' },
          ],
        },
        {
          name: 'src/features/investigation/Investigation.test.tsx',
          tests: [
            { name: 'opens the evidence review', status: 'passed' },
            { name: 'keeps feedback pending', status: 'skipped' },
          ],
        },
      ],
    });
  });

  it('rejects malformed, missing, and non-object JSON instead of producing success-shaped counts', () => {
    expect(() => parseVitestReport('{')).toThrow(/not valid JSON/);
    expect(() => parseVitestReport(undefined)).toThrow(/must be a JSON object/);
    expect(() => parseVitestReport('null')).toThrow(/must be a JSON object/);
  });

  it('rejects missing native structure and totals that do not reconcile with outcomes', () => {
    expect(() => parseVitestReport(JSON.stringify({ numTotalTests: 4 }))).toThrow(
      /non-negative integer|testResults/,
    );
    const inconsistent = JSON.parse(nativeVitestReport());
    inconsistent.numPassedTests = 3;
    expect(() => parseVitestReport(inconsistent)).toThrow(/do not add up/);
  });

  it('rejects unrecognized test outcomes instead of silently mapping them to success', () => {
    const report = JSON.parse(nativeVitestReport());
    report.testResults[0].assertionResults[0].status = 'todo';

    expect(() => parseVitestReport(report)).toThrow(/Unknown Vitest test outcome/);
  });

  it('maps the native skipped outcome to a skipped test', () => {
    const report = JSON.parse(nativeVitestReport());
    report.testResults[0].assertionResults[0].status = 'skipped';
    report.numPassedTests -= 1;
    report.numPendingTests += 1;

    const parsed = parseVitestReport(report);

    expect(parsed.skipped).toBe(report.numPendingTests);
    expect(parsed.suites[0].tests[0].status).toBe('skipped');
  });

  it('does not classify a valid zero-test report as passed', () => {
    const report = parseVitestReport({
      numTotalTests: 0,
      numPassedTests: 0,
      numFailedTests: 0,
      numPendingTests: 0,
      testResults: [],
    });

    expect(report).toEqual({
      status: 'incomplete',
      total: 0,
      passed: 0,
      failed: 0,
      skipped: 0,
      suites: [],
    });
  });
});

describe('parsePlaywrightReport', () => {
  it('preserves exact counts, fully qualified names, skipped status, and flaky retries', () => {
    const report = parsePlaywrightReport(nativePlaywrightReport());

    expect(report).toEqual({
      status: 'failed',
      total: 4,
      passed: 2,
      failed: 1,
      skipped: 1,
      flaky: 1,
      tests: [
        {
          name: 'app-shell.spec.ts › CaseForge entry › opens the first case',
          status: 'passed',
          flaky: false,
          attempts: [{ retry: 0, status: 'passed' }],
        },
        {
          name: 'app-shell.spec.ts › CaseForge entry › shows the case briefing',
          status: 'failed',
          flaky: false,
          attempts: [{ retry: 0, status: 'failed' }],
        },
        {
          name: 'app-shell.spec.ts › CaseForge entry › keeps the feedback review optional',
          status: 'skipped',
          flaky: false,
          attempts: [{ retry: 0, status: 'skipped' }],
        },
        {
          name: 'app-shell.spec.ts › CaseForge entry › returns to the overview after a retry',
          status: 'passed',
          flaky: true,
          attempts: [
            { retry: 0, status: 'failed' },
            { retry: 1, status: 'passed' },
          ],
        },
      ],
    });
  });

  it('counts a failed-then-passed browser test as flaky and incomplete', () => {
    const report = parsePlaywrightReport({
      suites: [
        {
          title: 'CaseForge entry',
          specs: [
            {
              title: 'returns to the overview after a retry',
              tests: [
                {
                  expectedStatus: 'passed',
                  results: [{ status: 'failed' }, { status: 'passed' }],
                },
              ],
            },
          ],
        },
      ],
    });

    expect(report).toEqual({
      status: 'incomplete',
      total: 1,
      passed: 1,
      failed: 0,
      skipped: 0,
      flaky: 1,
      tests: [
        {
          name: 'CaseForge entry › returns to the overview after a retry',
          status: 'passed',
          flaky: true,
          attempts: [
            { retry: 0, status: 'failed' },
            { retry: 1, status: 'passed' },
          ],
        },
      ],
    });
  });

  it('preserves multiple flaky tests and each retry outcome', () => {
    const report = parsePlaywrightReport({
      suites: [
        {
          title: 'suite',
          specs: [
            {
              title: 'recovers after two retries',
              tests: [
                {
                  expectedStatus: 'passed',
                  results: [
                    { retry: 0, status: 'failed' },
                    { retry: 1, status: 'timedOut' },
                    { retry: 2, status: 'passed' },
                  ],
                },
              ],
            },
            {
              title: 'recovers after one retry',
              tests: [
                {
                  expectedStatus: 'passed',
                  results: [
                    { retry: 0, status: 'failed' },
                    { retry: 1, status: 'passed' },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });

    expect(report).toMatchObject({
      status: 'incomplete',
      total: 2,
      passed: 2,
      failed: 0,
      skipped: 0,
      flaky: 2,
      tests: [
        {
          name: 'suite › recovers after two retries',
          flaky: true,
          attempts: [
            { retry: 0, status: 'failed' },
            { retry: 1, status: 'timedOut' },
            { retry: 2, status: 'passed' },
          ],
        },
        {
          name: 'suite › recovers after one retry',
          flaky: true,
          attempts: [
            { retry: 0, status: 'failed' },
            { retry: 1, status: 'passed' },
          ],
        },
      ],
    });
  });

  it('rejects malformed, missing, and non-object JSON instead of producing success-shaped counts', () => {
    expect(() => parsePlaywrightReport('{')).toThrow(/not valid JSON/);
    expect(() => parsePlaywrightReport(undefined)).toThrow(/must be a JSON object/);
    expect(() => parsePlaywrightReport('null')).toThrow(/must be a JSON object/);
  });

  it('rejects missing suites and reports containing no test results', () => {
    expect(() => parsePlaywrightReport({})).toThrow(/must contain suites/);
    expect(() => parsePlaywrightReport({ suites: [] })).toThrow(/contains no test results/);
  });

  it('marks a test with an unexpected final result as failed', () => {
    const report = parsePlaywrightReport({
      suites: [
        {
          title: 'suite',
          specs: [
            {
              title: 'unexpected pass',
              tests: [{ expectedStatus: 'failed', results: [{ status: 'passed' }] }],
            },
          ],
        },
      ],
    });

    expect(report).toMatchObject({
      status: 'failed',
      total: 1,
      passed: 0,
      failed: 1,
      skipped: 0,
      flaky: 0,
      tests: [{ name: 'suite › unexpected pass', status: 'failed', flaky: false }],
    });
  });

  it('includes tests attached directly to a root suite in the result and count', () => {
    const report = parsePlaywrightReport({
      suites: [
        {
          title: 'root suite',
          tests: [
            {
              title: 'runs root-level setup check',
              results: [{ status: 'passed' }],
            },
          ],
        },
      ],
    });

    expect(report).toEqual({
      status: 'passed',
      total: 1,
      passed: 1,
      failed: 0,
      skipped: 0,
      flaky: 0,
      tests: [
        {
          attempts: [{ retry: 0, status: 'passed' }],
          name: 'root suite › runs root-level setup check',
          status: 'passed',
          flaky: false,
        },
      ],
    });
  });

  it('counts an expected passing test with no results as failed rather than passing', () => {
    const report = parsePlaywrightReport({
      suites: [
        {
          title: 'suite',
          specs: [
            {
              title: 'has no recorded attempts',
              tests: [{ expectedStatus: 'passed', results: [] }],
            },
          ],
        },
      ],
    });

    expect(report).toMatchObject({
      status: 'failed',
      total: 1,
      passed: 0,
      failed: 1,
      skipped: 0,
      flaky: 0,
      tests: [
        {
          name: 'suite › has no recorded attempts',
          status: 'failed',
          flaky: false,
        },
      ],
    });
  });
});

describe('measureBuildAssets', () => {
  it('measures actual per-file bytes and gzip totals by HTML, CSS, and JavaScript type', async () => {
    const distDirectory = await createTemporaryDirectory();
    const contents = {
      'index.html': '<main>CaseForge</main>',
      'assets/app.css': 'main { color: #123456; }',
      'assets/app.js': 'export const answer = 42;',
      'assets/app.js.map': '{"ignored":true}',
    };
    await mkdir(join(distDirectory, 'assets'));
    for (const [file, content] of Object.entries(contents)) {
      await writeFile(join(distDirectory, file), content);
    }

    const result = await measureBuildAssets(distDirectory);

    const expectedAssets = [
      {
        name: 'index.html',
        type: 'html',
        bytes: Buffer.byteLength(contents['index.html']),
        gzipBytes: gzipSync(contents['index.html']).byteLength,
      },
      {
        name: 'assets/app.css',
        type: 'css',
        bytes: Buffer.byteLength(contents['assets/app.css']),
        gzipBytes: gzipSync(contents['assets/app.css']).byteLength,
      },
      {
        name: 'assets/app.js',
        type: 'js',
        bytes: Buffer.byteLength(contents['assets/app.js']),
        gzipBytes: gzipSync(contents['assets/app.js']).byteLength,
      },
    ].sort((left, right) => left.name.localeCompare(right.name));
    expect(result.status).toBe('available');
    expect(result.assets).toEqual(expectedAssets);
    expect(result.totals).toEqual({
      html: {
        bytes: expectedAssets.find((asset) => asset.type === 'html').bytes,
        gzipBytes: expectedAssets.find((asset) => asset.type === 'html').gzipBytes,
      },
      css: {
        bytes: expectedAssets.find((asset) => asset.type === 'css').bytes,
        gzipBytes: expectedAssets.find((asset) => asset.type === 'css').gzipBytes,
      },
      js: {
        bytes: expectedAssets.find((asset) => asset.type === 'js').bytes,
        gzipBytes: expectedAssets.find((asset) => asset.type === 'js').gzipBytes,
      },
    });
  });

  it('marks a missing build directory unavailable with an explicit reason', async () => {
    const parentDirectory = await createTemporaryDirectory();

    const result = await measureBuildAssets(join(parentDirectory, 'missing-dist'));

    expect(result.status).toBe('unavailable');
    expect(result.reason).toMatch(/Build directory was not found/);
    expect(result).not.toHaveProperty('assets');
  });

  it('marks an existing build directory with no measurable files unavailable', async () => {
    const emptyDistDirectory = await createTemporaryDirectory();
    await writeFile(join(emptyDistDirectory, 'bundle.wasm'), Buffer.from([0x00, 0x61]));

    const result = await measureBuildAssets(emptyDistDirectory);

    expect(result).toEqual({
      status: 'unavailable',
      reason: 'No HTML, CSS, or JavaScript build files were found.',
    });
  });
});

describe('measureInstaller', () => {
  it('marks an absent optional installer unavailable with a reason', async () => {
    const result = await measureInstaller();

    expect(result.status).toBe('unavailable');
    expect(result.reason).toMatch(/CASEFORGE_INSTALLER_PATH was not provided/);
  });

  it('reports exact installer filename, byte count, SHA-256, and supplied workflow metadata', async () => {
    const directory = await createTemporaryDirectory();
    const installerPath = join(directory, 'CaseForge-Setup.exe');
    const installerBytes = Buffer.from([0x4d, 0x5a, 0x00, 0x01, 0xff]);
    const metadata = {
      sourceCommit: '01b887a96f948bec58e3f8e431d6632735b83e15',
      workflowUrl: 'https://github.com/sid-cloud/CaseForge/actions/runs/42',
      signatureStatus: 'unsigned',
      buildStatus: 'success',
      startupSmokeStatus: 'passed',
    };
    await writeFile(installerPath, installerBytes);

    const result = await measureInstaller(installerPath, metadata);

    expect(result).toEqual({
      status: 'available',
      filename: 'CaseForge-Setup.exe',
      bytes: installerBytes.byteLength,
      sha256: createHash('sha256').update(installerBytes).digest('hex'),
      ...metadata,
    });
  });

  it('marks a configured but nonexistent installer unavailable rather than throwing', async () => {
    const directory = await createTemporaryDirectory();

    const result = await measureInstaller(join(directory, 'not-built.exe'));

    expect(result.status).toBe('unavailable');
    expect(result.reason).toMatch(/configured installer file does not exist/);
  });
});

describe('compareBaseline', () => {
  it('reports only changes evidenced by the current report and supplied baseline', () => {
    const current = {
      commands: [
        { name: 'lint', status: 'passed' },
        { name: 'unit', status: 'passed' },
      ],
      tests: {
        unit: { status: 'available', total: 4, passed: 4, skipped: 0 },
        e2e: { status: 'available', total: 2, passed: 2, skipped: 0 },
      },
      performance: {
        web: {
          status: 'available',
          totals: {
            html: { bytes: 100, gzipBytes: 40 },
            css: { bytes: 200, gzipBytes: 80 },
            js: { bytes: 300, gzipBytes: 120 },
          },
        },
      },
      accessibility: {
        status: 'available',
        scans: [],
        totals: { critical: 0, serious: 0, moderate: 0, minor: 0 },
      },
      desktop: { installer: { status: 'unavailable' } },
    };
    const baseline = {
      sourceCommit: 'previous123',
      capturedAt: '2026-10-30T12:00:00.000Z',
      checks: { lint: 'failed', typecheck: 'passed' },
      tests: {
        unit: { passed: 3, total: 4 },
        e2e: { passed: 2, total: 2 },
      },
      performance: {
        web: {
          totals: {
            html: { bytes: 90 },
            css: { bytes: 200 },
            js: { bytes: 280 },
          },
        },
      },
      accessibility: { axe: 'not measured' },
      desktop: { installerArtifact: 'not supplied in baseline run' },
    };

    const result = compareBaseline(current, baseline);

    expect(result.status).toBe('compared');
    expect(result.baselineCommit).toBe('previous123');
    expect(result.baselineCapturedAt).toBe('2026-10-30T12:00:00.000Z');
    expect(result.changes).toEqual([
      { area: 'lint', before: 'failed', after: 'passed' },
      { area: 'unit tests', before: '3/4 passed', after: '4/4 passed; 0 skipped' },
      { area: 'browser tests', before: '2/2 passed', after: '2/2 passed; 0 skipped' },
      { area: 'HTML bytes', before: 90, after: 100, delta: 10 },
      { area: 'CSS bytes', before: 200, after: 200, delta: 0 },
      { area: 'JS bytes', before: 280, after: 300, delta: 20 },
      {
        area: 'axe accessibility scans',
        before: 'not measured',
        after: '0 scans; 0 critical, 0 serious, 0 moderate, 0 minor violations',
      },
    ]);
    expect(result).not.toHaveProperty('score');
    expect(result.changes.some((change) => change.area === 'typecheck')).toBe(false);
  });

  it('marks a missing baseline unavailable without creating measurements or a score', () => {
    const result = compareBaseline({ commands: [], tests: {}, performance: {} }, undefined);

    expect(result).toEqual({
      status: 'unavailable',
      reason: 'No previous machine-readable baseline was provided.',
      changes: [],
    });
    expect(result).not.toHaveProperty('score');
  });

  it('reports no comparable measurements when supplied baseline evidence has no matching observations', () => {
    const result = compareBaseline(
      { commands: [], tests: {}, performance: {} },
      { sourceCommit: 'previous123', checks: {}, tests: {}, performance: {} },
    );

    expect(result.status).toBe('no comparable measurements');
    expect(result.changes).toEqual([]);
    expect(result).not.toHaveProperty('score');
  });

  it('preserves an explicit unavailable-baseline reason without fabricating changes', () => {
    const result = compareBaseline(
      { commands: [], tests: {}, performance: {} },
      { unavailableReason: 'Baseline JSON could not be parsed.' },
    );

    expect(result).toEqual({
      status: 'unavailable',
      reason: 'Baseline JSON could not be parsed.',
      changes: [],
    });
  });

  it('marks malformed baseline numeric values unavailable instead of displaying them', () => {
    const current = {
      commands: [{ name: 'lint', status: 'passed' }],
      tests: {
        unit: { status: 'available', total: 4, passed: 4, skipped: 0 },
      },
      performance: { web: { totals: { html: { bytes: 100 } } } },
      accessibility: { status: 'unavailable' },
      desktop: { installer: { status: 'unavailable' } },
    };
    const baseline = {
      sourceCommit: 'previous123',
      capturedAt: '2026-10-30T12:00:00.000Z',
      checks: { lint: 'failed' },
      tests: { unit: { passed: '42', total: 4 } },
      performance: { web: { totals: { html: { bytes: '<img src=x>' } } } },
    };

    const result = compareBaseline(current, baseline);

    expect(result.status).toBe('unavailable');
    expect(result.reason).toContain('Malformed baseline values were ignored');
    expect(result.reason).toContain('unit tests passed is invalid');
    expect(result.reason).toContain('HTML bytes is invalid');
    expect(result.baselineCommit).toBe('previous123');
    expect(result.baselineCapturedAt).toBe('2026-10-30T12:00:00.000Z');
    expect(result.changes).toEqual([]);
  });

  it('compares a supplied installer artifact against the prior not-supplied state', () => {
    const current = {
      commands: [],
      tests: {},
      performance: {},
      accessibility: { status: 'unavailable' },
      desktop: {
        installer: {
          status: 'available',
          filename: 'CaseForge-Setup.exe',
          bytes: 4096,
          sha256: 'abc123def456',
        },
      },
    };
    const baseline = {
      desktop: { installerArtifact: 'not supplied in baseline run' },
    };

    const result = compareBaseline(current, baseline);

    expect(result).toEqual({
      status: 'compared',
      baselineCommit: null,
      baselineCapturedAt: null,
      changes: [
        {
          area: 'Windows installer artifact',
          before: 'not supplied',
          after: '4096 bytes; abc123def456',
        },
      ],
    });
  });
});

describe('buildQualityReport', () => {
  it('orders recommendations by priority while preserving their evidence and stable order within each tier', () => {
    const report = buildQualityReport(
      validQualityReportInput({
        commands: [
          { name: 'audit', command: 'npm audit', status: 'failed', exitCode: 1 },
          { name: 'lint', command: 'npm run lint', status: 'failed', exitCode: 1 },
          {
            name: 'desktop-ui',
            command: 'node scripts/desktop-ui-smoke.mjs',
            status: 'failed',
            exitCode: 1,
          },
        ],
        tests: {
          unit: {
            status: 'incomplete',
            total: 1,
            passed: 1,
            failed: 0,
            skipped: 0,
            flaky: 1,
            suites: [],
            tests: [],
          },
          e2e: {
            status: 'available',
            total: 1,
            passed: 1,
            failed: 0,
            skipped: 0,
            flaky: 0,
            tests: [],
          },
        },
        source: {
          ...validQualityReportInput().source,
          dirty: true,
          dirtyPathCount: 2,
          identityStatus: 'mismatch',
        },
        installerSmokeStatus: 'failure',
        accessibility: {
          status: 'available',
          scans: [],
          totals: { critical: 0, serious: 1, moderate: 1, minor: 0 },
        },
      }),
    );

    const priorityRank = { critical: 0, high: 1, medium: 2, low: 3 };
    const priorities = report.recommendations.map((entry) => entry.priority);
    expect(priorities).toEqual(
      [...priorities].sort((left, right) => priorityRank[left] - priorityRank[right]),
    );
    expect(
      report.recommendations
        .filter((entry) => entry.priority === 'high')
        .map((entry) => entry.recommendation),
    ).toEqual([
      'Resolve or explicitly triage the failing dependency audit before merge.',
      'Fix the failing application check and rerun the complete evaluation.',
      'Investigate the installed WebView2 UI smoke failure before accepting the desktop artifact.',
      'Investigate the fresh Windows installer installation and startup smoke before accepting the desktop artifact.',
      'Review and correct serious or critical axe findings before accepting the change.',
    ]);
    expect(report.recommendations[0].evidence).toContain('npm audit');
    expect(report.recommendations[4].evidence).toBe('0 critical and 1 serious findings.');
    expect(
      report.recommendations.find((entry) =>
        entry.recommendation.includes('moderate and minor axe findings'),
      ).evidence,
    ).toBe('1 moderate and 0 minor findings.');
    expect(report.recommendations.some((entry) => entry.priority === 'critical')).toBe(false);
  });

  it('keeps unsupplied human reviews explicitly unverified and does not assign a numeric score', () => {
    const report = buildQualityReport({
      generatedAt: '2026-10-31T17:31:00.000Z',
      source: {
        testedCheckoutSha: '01b887a',
        sourceBranch: 'phase-7-ccie',
        dirty: false,
        dirtyPathCount: 0,
      },
      commands: [],
      tests: {
        unit: {
          status: 'available',
          total: 1,
          passed: 1,
          failed: 0,
          skipped: 0,
          suites: [],
          tests: [],
        },
        e2e: {
          status: 'available',
          total: 1,
          passed: 1,
          failed: 0,
          skipped: 0,
          flaky: 0,
          tests: [],
        },
      },
      accessibility: {
        status: 'available',
        scans: [],
        totals: { critical: 0, serious: 0, moderate: 0, minor: 0 },
      },
      webAssets: { status: 'unavailable', reason: 'not measured in this fixture' },
      installer: { status: 'unavailable', reason: 'not supplied' },
      desktopBuildStatus: 'not performed',
      startupSmokeStatus: 'not performed',
      rendererOfflineStatus: 'not performed in this workflow',
      baseline: undefined,
    });

    expect(
      report.scorecard.find((entry) => entry.area === 'Product completeness').evidence,
    ).toContain('case library to agent trace: not verified');
    expect(report.manualChecks).toEqual([
      {
        check: 'Qualified SOC practitioner review of included training cases',
        status: 'not verified',
      },
      { check: 'Manual screen-reader review', status: 'not verified' },
      { check: 'Owner visual review of installed Windows application', status: 'not verified' },
      {
        check: 'Hosted installed WebView2 UI smoke via Tauri W3C WebDriver',
        status: 'not run',
      },
      {
        check: 'Owner-run installed UI evidence for identical installer and executable',
        status: 'not supplied',
      },
      {
        check: 'Installed WebView2 renderer offline emulation',
        status: 'not performed in this workflow',
      },
      {
        check: 'Complete installed-app offline learner flow and report export',
        status: 'not verified',
      },
      { check: 'Voluntary external learner/instructor feedback', status: 'not collected' },
      { check: 'Firefox and WebKit browser verification', status: 'not run' },
    ]);
    expect(report.privacy.status).toBe('not verified');
    expect(report.scorecard).toHaveLength(13);
    expect(report.scorecard.map((entry) => entry.area)).toEqual([
      'Product completeness',
      'Functional correctness',
      'UX and visual quality',
      'Accessibility',
      'Security and privacy',
      'Training content accuracy',
      'Application performance',
      'Architecture and maintainability',
      'Offline reliability',
      'Installer reliability',
      'Testing and regression stability',
      'Documentation',
      'Genuine learner experience',
    ]);
    expect(report.scorecard.every((entry) => typeof entry.status === 'string')).toBe(true);
    expect(report).not.toHaveProperty('score');
  });

  it('fails and recommends action for serious axe findings even when commands pass', () => {
    const report = buildQualityReport(
      validQualityReportInput({
        accessibility: {
          status: 'available',
          scans: [{ state: 'overview', violations: [{ impact: 'serious', id: 'color-contrast' }] }],
          totals: { critical: 0, serious: 1, moderate: 0, minor: 0 },
        },
      }),
    );

    expect(report.status).toBe('failed');
    expect(report.commands.every((command) => command.status === 'passed')).toBe(true);
    expect(report.recommendations.filter((entry) => entry.priority === 'high')).toEqual([
      {
        priority: 'high',
        recommendation:
          'Review and correct serious or critical axe findings before accepting the change.',
        evidence: '0 critical and 1 serious findings.',
      },
    ]);
  });

  it('reports flaky browser retries as incomplete with a warning instead of a hard failure', () => {
    const input = validQualityReportInput();
    input.tests.e2e = {
      status: 'incomplete',
      total: 1,
      passed: 1,
      failed: 0,
      skipped: 0,
      flaky: 1,
      tests: [
        {
          name: 'CaseForge entry › returns to the overview after a retry',
          status: 'passed',
          flaky: true,
          attempts: [
            { retry: 0, status: 'failed', error: 'temporary assertion mismatch' },
            { retry: 1, status: 'passed' },
          ],
        },
      ],
    };

    const report = buildQualityReport(input);

    expect(report.tests.e2e).toMatchObject({
      status: 'incomplete',
      total: 1,
      passed: 1,
      failed: 0,
      skipped: 0,
      flaky: 1,
    });
    expect(report.status).toBe('incomplete');
    expect(report.scorecard.find((entry) => entry.area === 'Functional correctness').status).toBe(
      'incomplete',
    );
    const flakyRecommendation = report.recommendations.find((entry) =>
      /flaky/i.test(entry.recommendation),
    );
    expect(flakyRecommendation).toMatchObject({ priority: 'medium' });
    expect(flakyRecommendation.evidence).toMatch(/1 flaky/i);
    expect(report.recommendations.filter((entry) => entry.priority === 'high')).toEqual([]);
    expect(renderMarkdown(report)).toContain(
      'CaseForge entry › returns to the overview after a retry (passed; flaky retries: retry 0: failed, retry 1: passed)',
    );
  });

  it.each(['unit', 'e2e'])(
    'marks a passed %s summary with inconsistent test counts incomplete at report level',
    (testArea) => {
      const input = validQualityReportInput();
      input.tests[testArea] = {
        status: 'passed',
        total: 2,
        passed: 1,
        failed: 0,
        skipped: 0,
        flaky: 0,
      };

      const report = buildQualityReport(input);

      expect(report.status).toBe('incomplete');
      expect(report.scorecard.find((entry) => entry.area === 'Functional correctness').status).toBe(
        'incomplete',
      );
    },
  );

  it.each([
    [
      'unit-unavailable',
      'unit',
      { status: 'unavailable', reason: 'report missing' },
      'incomplete',
      'unavailable',
    ],
    [
      'unit-incomplete',
      'unit',
      { status: 'incomplete', total: 1, passed: 1, failed: 0, skipped: 0 },
      'incomplete',
      'incomplete',
    ],
    [
      'unit-failed',
      'unit',
      { status: 'available', total: 1, passed: 0, failed: 1, skipped: 0 },
      'failed',
      'needs attention',
    ],
    [
      'unit-skipped',
      'unit',
      { status: 'available', total: 1, passed: 0, failed: 0, skipped: 1 },
      'incomplete',
      'incomplete',
    ],
    [
      'e2e-unavailable',
      'e2e',
      { status: 'unavailable', reason: 'report missing' },
      'incomplete',
      'unavailable',
    ],
    [
      'e2e-incomplete',
      'e2e',
      { status: 'incomplete', total: 1, passed: 1, failed: 0, skipped: 0, flaky: 0 },
      'incomplete',
      'incomplete',
    ],
    [
      'e2e-failed',
      'e2e',
      { status: 'available', total: 1, passed: 0, failed: 1, skipped: 0, flaky: 0 },
      'failed',
      'needs attention',
    ],
    [
      'e2e-skipped',
      'e2e',
      { status: 'available', total: 1, passed: 0, failed: 0, skipped: 1, flaky: 0 },
      'incomplete',
      'incomplete',
    ],
  ])(
    'does not mark Functional correctness positive for %s evidence',
    (_caseId, testArea, summary, expectedReportStatus, expectedFunctionalStatus) => {
      const input = validQualityReportInput();
      input.tests[testArea] = summary;

      const report = buildQualityReport(input);
      const functionalCorrectness = report.scorecard.find(
        (entry) => entry.area === 'Functional correctness',
      );

      expect(functionalCorrectness.status).toBe(expectedFunctionalStatus);
      expect(report.status).toBe(expectedReportStatus);
    },
  );

  it.each([
    [
      'moderate',
      { critical: 0, serious: 0, moderate: 1, minor: 0 },
      '1 moderate and 0 minor findings.',
    ],
    [
      'minor',
      { critical: 0, serious: 0, moderate: 0, minor: 1 },
      '0 moderate and 1 minor findings.',
    ],
  ])(
    'adds the medium accessibility recommendation for %s-only findings',
    (_impact, totals, evidence) => {
      const report = buildQualityReport(
        validQualityReportInput({
          accessibility: {
            status: 'available',
            scans: [],
            totals,
          },
        }),
      );

      expect(report.status).toBe('passed');
      expect(report.recommendations).toContainEqual({
        priority: 'medium',
        recommendation:
          'Review moderate and minor axe findings and decide whether each is a real learner barrier.',
        evidence,
      });
      expect(report.recommendations.filter((entry) => entry.priority === 'high')).toEqual([]);
    },
  );

  it('fails the report when the desktop build fails', () => {
    const report = buildQualityReport(validQualityReportInput({ desktopBuildStatus: 'failed' }));

    expect(report.status).toBe('failed');
    expect(report.desktop.buildStatus).toBe('failed');
  });

  it('marks a skipped desktop startup smoke check incomplete', () => {
    const report = buildQualityReport(validQualityReportInput({ startupSmokeStatus: 'skipped' }));

    expect(report.status).toBe('incomplete');
    expect(report.desktop.startupSmokeStatus).toBe('skipped');
  });

  it('fails when the installed WebView2 UI smoke command fails', () => {
    const report = buildQualityReport(
      validQualityReportInput({
        commands: [
          { name: 'lint', command: 'npm run lint', status: 'passed', exitCode: 0 },
          {
            name: 'desktop-ui',
            command: 'node scripts/desktop-ui-smoke.mjs',
            status: 'failed',
            exitCode: 1,
          },
        ],
      }),
    );

    expect(report.status).toBe('failed');
    expect(report.desktop.ownerUiEvidenceStatus).toBe('failed');
  });

  it('marks an available Windows installer report incomplete until installed UI evidence passes', () => {
    const report = buildQualityReport(
      validQualityReportInput({
        installer: {
          status: 'available',
          filename: 'CaseForge-Setup-x64.exe',
          path: 'artifacts/CaseForge-Setup-x64.exe',
          bytes: 1024,
          sha256: 'synthetic-test-hash',
          signatureStatus: 'NotSigned',
          sourceCommit: '01b887a',
          workflowUrl: null,
          buildStatus: 'success',
          installerSmokeStatus: 'success',
          startupSmokeStatus: 'passed',
        },
        installerSmokeStatus: 'success',
      }),
    );

    expect(report.desktop.hostedUiSmokeStatus).toBe('not run');
    expect(report.desktop.ownerUiEvidenceStatus).toBe('not supplied');
    expect(report.status).toBe('incomplete');
    expect(report.automationStatus).toBe('passed');
    expect(report.releaseReadiness.status).toBe('blocked');
    expect(report.desktop.offlineStatus).toBe('not verified');
    expect(renderMarkdown(report)).toContain('**Release readiness:** BLOCKED');
    expect(selectQualityExitStatus(report, [])).toBe('incomplete');
    expect(selectQualityExitStatus(report, ['--automation-only'])).toBe('passed');
  });

  it('keeps automation incomplete when the requested installer is missing', () => {
    const report = buildQualityReport(validQualityReportInput({ windowsInstallerExpected: true }));

    expect(report.automationStatus).toBe('incomplete');
    expect(report.status).toBe('incomplete');
    expect(report.releaseReadiness.status).toBe('blocked');
  });

  it('rejects unknown or repeated quality report exit modes', () => {
    const report = buildQualityReport(validQualityReportInput());
    expect(() => selectQualityExitStatus(report, ['--unknown'])).toThrow(
      'Unsupported quality report argument.',
    );
    expect(() =>
      selectQualityExitStatus(report, ['--automation-only', '--automation-only']),
    ).toThrow('Unsupported quality report argument.');
  });

  it('accepts verified owner evidence without labeling it as hosted UI success', async () => {
    const fixture = await createDesktopUiEvidenceFixture();
    const desktopUiEvidence = await verifyDesktopUiEvidence(fixture.evidencePath, fixture.expected);
    const input = validQualityReportInput({
      source: {
        testedCheckoutSha: fixture.expected.testedCheckoutSha,
        applicationSourceTreeSha256: fixture.applicationTreeSha256,
        sourceBranch: 'phase-8-owner-evidence',
        dirty: false,
        identityStatus: 'not applicable',
      },
      installer: {
        status: 'available',
        filename: 'CaseForge-Setup-x64.exe',
        bytes: 42,
        sha256: fixture.installerSha256,
        signatureStatus: 'NotSigned',
        buildStatus: 'success',
        startupSmokeStatus: 'passed',
      },
      desktopUiEvidence,
      hostedExecution: true,
    });

    const report = buildQualityReport(input);

    expect(report.desktop.ownerUiEvidenceStatus).toBe(
      'owner-run evidence passed for identical binary',
    );
    expect(report.desktop.hostedUiSmokeStatus).toBe('not run');
    expect(report.desktop.uiEvidence.artifact.installedExecutableSha256).toBe(
      fixture.evidence.artifact.installedExecutableSha256,
    );
    expect(report.status).toBe('incomplete');
  });

  it('does not let owner evidence override a failed hosted UI smoke', async () => {
    const fixture = await createDesktopUiEvidenceFixture();
    const desktopUiEvidence = await verifyDesktopUiEvidence(fixture.evidencePath, fixture.expected);
    const report = buildQualityReport(
      validQualityReportInput({
        commands: [
          { name: 'lint', command: 'npm run lint', status: 'passed', exitCode: 0 },
          {
            name: 'desktop-ui',
            command: 'node scripts/desktop-ui-smoke.mjs',
            status: 'failed',
            exitCode: 1,
          },
        ],
        installer: {
          status: 'available',
          filename: 'CaseForge-Setup-x64.exe',
          bytes: 42,
          sha256: fixture.installerSha256,
          signatureStatus: 'NotSigned',
          buildStatus: 'success',
          startupSmokeStatus: 'passed',
        },
        desktopUiEvidence,
        hostedExecution: true,
      }),
    );

    expect(report.desktop.ownerUiEvidenceStatus).toBe(
      'owner-run evidence passed for identical binary',
    );
    expect(report.desktop.hostedUiSmokeStatus).toBe('failed');
    expect(report.status).toBe('failed');
    expect(report.automationStatus).toBe('failed');
    expect(selectQualityExitStatus(report, ['--automation-only'])).toBe('failed');
  });

  it('does not trust an arbitrary passed UI status string', () => {
    const report = buildQualityReport(
      validQualityReportInput({
        installer: {
          status: 'available',
          filename: 'CaseForge-Setup-x64.exe',
          bytes: 1024,
          sha256: 'synthetic-test-hash',
          signatureStatus: 'NotSigned',
          buildStatus: 'success',
          startupSmokeStatus: 'passed',
        },
        desktopUiSmokeStatus: 'passed',
      }),
    );

    expect(report.desktop.ownerUiEvidenceStatus).toBe('not supplied');
    expect(report.desktop.hostedUiSmokeStatus).toBe('not run');
    expect(report.desktop.uiEvidence.status).toBe('not run');
    expect(report.status).toBe('incomplete');
  });

  it('keeps the quality evaluation incomplete for malformed evidence', async () => {
    const fixture = await createDesktopUiEvidenceFixture();
    await writeFile(fixture.evidencePath, '{invalid json');
    const desktopUiEvidence = await verifyDesktopUiEvidence(fixture.evidencePath, fixture.expected);
    const report = buildQualityReport(
      validQualityReportInput({
        installer: {
          status: 'available',
          filename: 'CaseForge-Setup-x64.exe',
          bytes: 42,
          sha256: fixture.installerSha256,
          signatureStatus: 'NotSigned',
          buildStatus: 'success',
          startupSmokeStatus: 'passed',
        },
        desktopUiEvidence,
      }),
    );

    expect(report.desktop.uiEvidence.status).toBe('invalid');
    expect(report.status).toBe('incomplete');
    expect(report.automationStatus).toBe('incomplete');
  });

  it('fails when the fresh installer installation/startup step fails', () => {
    const report = buildQualityReport(
      validQualityReportInput({
        installerSmokeStatus: 'failure',
        startupSmokeStatus: 'not run',
      }),
    );

    expect(report.status).toBe('failed');
    expect(report.desktop.installerSmokeStatus).toBe('failure');
    expect(
      report.recommendations.some((entry) => /fresh Windows installer/i.test(entry.recommendation)),
    ).toBe(true);
  });

  it('does not treat renderer offline emulation as owner-verified OS-level offline evidence', () => {
    const report = buildQualityReport(
      validQualityReportInput({
        rendererOfflineStatus: 'renderer-network-emulation-passed',
      }),
    );

    expect(report.desktop.rendererOfflineStatus).toBe('renderer-network-emulation-passed');
    expect(report.desktop.offlineStatus).toBe('not verified');
    expect(report.scorecard.find((entry) => entry.area === 'Offline reliability').status).toBe(
      'not verified',
    );
    expect(
      report.manualChecks.find(
        (check) => check.check === 'Complete installed-app offline learner flow and report export',
      ).status,
    ).toBe('not verified');
  });

  it('marks unavailable accessibility evidence incomplete rather than treating zero findings as verified', () => {
    const report = buildQualityReport(
      validQualityReportInput({
        accessibility: {
          status: 'unavailable',
          reason: 'No axe scan outputs were produced.',
          scans: [],
          totals: { critical: 0, serious: 0, moderate: 0, minor: 0 },
        },
      }),
    );

    expect(report.status).toBe('incomplete');
    expect(report.accessibility).toMatchObject({
      status: 'unavailable',
      reason: 'No axe scan outputs were produced.',
      totals: { critical: 0, serious: 0, moderate: 0, minor: 0 },
    });
    expect(report.scorecard.find((entry) => entry.area === 'Accessibility').status).toBe(
      'unavailable',
    );
  });

  it('fails the overall report when an important command failed or serious accessibility findings exist', () => {
    const report = buildQualityReport({
      generatedAt: '2026-10-31T17:31:00.000Z',
      source: {
        testedCheckoutSha: '01b887a',
        sourceBranch: 'phase-7-ccie',
        dirty: false,
        dirtyPathCount: 0,
      },
      commands: [
        {
          name: 'unit',
          command: 'npm run test',
          status: 'failed',
          exitCode: 2,
          durationMs: 12,
          stdout: '',
          stderr: 'failed',
        },
      ],
      tests: {
        unit: {
          status: 'available',
          total: 1,
          passed: 0,
          failed: 1,
          skipped: 0,
          suites: [],
          tests: [],
        },
        e2e: {
          status: 'available',
          total: 1,
          passed: 1,
          failed: 0,
          skipped: 0,
          flaky: 0,
          tests: [],
        },
      },
      accessibility: {
        status: 'available',
        scans: [{ state: 'overview', violations: [{ impact: 'serious', id: 'color-contrast' }] }],
        totals: { critical: 0, serious: 1, moderate: 0, minor: 0 },
      },
      webAssets: { status: 'unavailable', reason: 'not measured in this fixture' },
      installer: { status: 'unavailable', reason: 'not supplied' },
      desktopBuildStatus: 'success',
      startupSmokeStatus: 'passed',
      rendererOfflineStatus: 'not performed in this workflow',
      baseline: null,
    });

    expect(report.status).toBe('failed');
    expect(report.recommendations.some((entry) => entry.priority === 'high')).toBe(true);
    expect(report.baselineComparison.status).toBe('unavailable');
  });
});

describe('renderMarkdown', () => {
  it('renders source identity, actual diagnostics, measurements, and unverified manual checks', () => {
    const report = buildQualityReport({
      generatedAt: '2026-10-31T17:31:00.000Z',
      source: {
        testedCheckoutSha: '01b887a',
        sourceBranch: 'phase-7-ccie',
        dirty: false,
        dirtyPathCount: 0,
      },
      githubActionsRunUrl: 'https://github.com/sid-cloud/CaseForge/actions/runs/42',
      commands: [
        {
          name: 'unit',
          command: 'npm run test',
          status: 'failed',
          exitCode: 2,
          durationMs: 25,
          stdout: '',
          stderr: 'AssertionError: expected 4',
        },
      ],
      tests: {
        unit: {
          status: 'available',
          total: 1,
          passed: 0,
          failed: 1,
          skipped: 0,
          suites: [],
          tests: [],
        },
        e2e: {
          status: 'available',
          total: 1,
          passed: 1,
          failed: 0,
          skipped: 0,
          flaky: 0,
          tests: [{ name: 'app › case › opens', status: 'passed', flaky: false }],
        },
      },
      accessibility: {
        status: 'unavailable',
        reason: 'no scan files',
        scans: [],
        totals: { critical: 0, serious: 0, moderate: 0, minor: 0 },
      },
      webAssets: {
        status: 'available',
        assets: [],
        totals: {
          html: { bytes: 100, gzipBytes: 40 },
          css: { bytes: 200, gzipBytes: 80 },
          js: { bytes: 300, gzipBytes: 120 },
        },
      },
      installer: { status: 'unavailable', reason: 'not supplied' },
      desktopBuildStatus: 'not performed',
      startupSmokeStatus: 'not performed',
      rendererOfflineStatus: 'not performed in this workflow',
      baseline: null,
    });

    const markdown = renderMarkdown(report);

    expect(markdown).toContain('01b887a');
    expect(markdown).toContain('phase-7-ccie');
    expect(markdown).toContain('2026-10-31T17:31:00.000Z');
    expect(markdown).toContain('npm run test — failed (exit 2, 25 ms)');
    expect(markdown).toContain('AssertionError: expected 4');
    expect(markdown).toContain('| HTML | 100 bytes | 40 bytes |');
    expect(markdown).toContain('Manual screen-reader review:** not verified');
    expect(markdown.toLowerCase()).toContain('no arbitrary numeric score is assigned.');
  });

  it('escapes attacker-controlled HTML and markdown metacharacters across report contexts', () => {
    const summaryPayload = '</summary><img src=x onerror=alert(1)>';
    const prePayload = '</pre><svg onload=alert(1)>';
    const report = buildQualityReport(validQualityReportInput({ baseline: null }));

    report.generatedAt = '<img src=x onerror=alert(1)>';
    report.source.testedCheckoutSha = 'abc`def\nline2';
    report.source.sourceBranch = summaryPayload;
    report.source.identityStatus = summaryPayload;
    report.source.identityReason = summaryPayload;
    report.source.baseBranch = 'main|stable';
    report.commands = [
      {
        name: 'lint',
        command: summaryPayload,
        status: summaryPayload,
        exitCode: 2,
        durationMs: 25,
        timedOut: true,
        timeoutMs: 1200,
        orphanedProcessTree: true,
        stdout: prePayload,
        stderr: `& < > " ' \` | \\\nsecond line`,
        error: '',
        terminationError: '',
      },
    ];
    report.tests.unit.suites = [
      {
        name: summaryPayload,
        tests: [{ name: 'unit|name\\\n`tick', status: summaryPayload }],
      },
    ];
    report.tests.e2e.tests = [
      {
        name: summaryPayload,
        status: 'failed',
        flaky: true,
        attempts: [{ retry: 0, status: summaryPayload }],
      },
    ];
    report.accessibility = {
      status: 'available',
      scans: [{ state: summaryPayload, violations: [{ impact: 'serious', id: summaryPayload }] }],
      totals: { critical: 0, serious: 1, moderate: 0, minor: 0 },
    };
    report.desktop.installer = {
      status: 'available',
      filename: summaryPayload,
      bytes: 42,
      sha256: 'hash`one\nline',
      signatureStatus: summaryPayload,
      buildStatus: summaryPayload,
      startupSmokeStatus: summaryPayload,
    };
    report.desktop.buildStatus = summaryPayload;
    report.desktop.installerSmokeStatus = summaryPayload;
    report.desktop.startupSmokeStatus = summaryPayload;
    report.desktop.hostedUiSmokeStatus = summaryPayload;
    report.desktop.ownerUiEvidenceStatus = summaryPayload;
    report.desktop.rendererOfflineStatus = summaryPayload;
    report.desktop.offlineStatus = summaryPayload;
    report.desktop.uiEvidence = {
      status: summaryPayload,
      reason: summaryPayload,
      artifact: {
        installerSha256: 'installer`hash',
        installedExecutableSha256: 'installed`hash',
      },
      source: { installerApplicationTreeSha256: 'tree`hash' },
    };
    report.privacy.status = summaryPayload;
    report.privacy.evidenceTest = summaryPayload;
    report.privacy.note = summaryPayload;
    report.scorecard = [
      {
        area: summaryPayload,
        status: summaryPayload,
        evidence: 'before|after\\\nvalue',
        remaining: summaryPayload,
      },
    ];
    report.recommendations = [
      {
        priority: 'high',
        recommendation: summaryPayload,
        evidence: summaryPayload,
      },
    ];
    report.manualChecks = [{ check: summaryPayload, status: summaryPayload }];
    report.baselineComparison = {
      status: summaryPayload,
      baselineCommit: 'base`commit',
      baselineCapturedAt: summaryPayload,
      changes: [{ area: summaryPayload, before: 'before|value', after: 'after\\\nvalue' }],
    };

    const markdown = renderMarkdown(report);

    expect(markdown).toContain('<details><summary>');
    expect(markdown).toContain('<pre>');
    expect(markdown).not.toContain(`<details><summary>${summaryPayload}`);
    expect(markdown).not.toContain(prePayload);
    expect(markdown).not.toContain('- **Generated:** <img src=x onerror=alert(1)>');
    expect(markdown).toContain('&lt;/summary&gt;&lt;img src=x onerror=alert(1)&gt;');
    expect(markdown).toContain('&lt;/pre&gt;&lt;svg onload=alert(1)&gt;');
    expect(markdown).toContain('- **Source branch:** `</summary><img src=x onerror=alert(1)>`');
    expect(markdown).toContain('&amp; &lt; &gt; &quot; &#39; ` | \\');
    expect(markdown).toContain('``abc`def line2``');
    expect(markdown).toContain('before\\|value');
    expect(markdown).toContain('after\\\\<br>value');
  });

  it('neutralizes GFM formatting and autolinks without inserting zero-width characters', () => {
    const markdownPayload =
      '~~pass~~ https://example.invalid https://example.invalid/path?a=1&b=2 www.example.invalid user@example.c user@example.com user@a.b analyst+case@example.org foo_bar@example.org _foo@example.org foo__bar@example.org [click](https://example.invalid) ![image](https://example.invalid/image.png) # injected heading';
    const report = buildQualityReport(validQualityReportInput({ baseline: null }));

    report.generatedAt = markdownPayload;
    report.source.identityReason = markdownPayload;
    report.source.sourceBranch = markdownPayload;
    report.tests.unit.suites = [
      { name: markdownPayload, tests: [{ name: markdownPayload, status: 'passed' }] },
    ];
    report.accessibility = {
      status: 'available',
      scans: [{ state: markdownPayload, violations: [{ impact: 'serious', id: markdownPayload }] }],
      totals: { critical: 0, serious: 1, moderate: 0, minor: 0 },
    };
    report.scorecard = [
      {
        area: markdownPayload,
        status: markdownPayload,
        evidence: markdownPayload,
        remaining: markdownPayload,
      },
    ];
    report.recommendations = [
      { priority: 'high', recommendation: markdownPayload, evidence: markdownPayload },
    ];
    report.baselineComparison = {
      status: 'compared',
      baselineCommit: 'abc123',
      baselineCapturedAt: markdownPayload,
      changes: [{ area: markdownPayload, before: markdownPayload, after: markdownPayload }],
    };

    const markdown = renderMarkdown(report);

    expect(markdown).toContain('\\~\\~pass\\~\\~');
    expect(markdown).toContain('`https://example.invalid`');
    expect(markdown).toContain('`https://example.invalid/path?a=1&b=2`');
    expect(markdown).toContain('`www.example.invalid`');
    expect(markdown).toContain('`user@example.c`');
    expect(markdown).toContain('`user@example.com`');
    expect(markdown).toContain('`user@a.b`');
    expect(markdown).toContain('`analyst+case@example.org`');
    expect(markdown).toContain('`foo_bar@example.org`');
    expect(markdown).toContain('`_foo@example.org`');
    expect(markdown).toContain('`foo__bar@example.org`');
    expect(markdown).toContain('\\[click\\](`https://example.invalid`)');
    expect(markdown).toContain('!\\[image\\](`https://example.invalid/image.png`)');
    expect(markdown).toContain('# injected heading');
    expect(markdown).not.toContain('\u200B');
  });

  itIfGitHubMarkdownApi(
    'prevents unintended rendered GFM links/images and preserves visible text',
    () => {
      const values = [
        '~~pass~~ https://example.invalid',
        'https://example.invalid/path?a=1&b=2',
        'www.example.invalid',
        'user@example.c',
        'user@example.com',
        'user@a.b',
        'analyst+case@example.org',
        'foo_bar@example.org',
        '_foo@example.org',
        'foo__bar@example.org',
        '[click](https://example.invalid)',
        '![image](https://example.invalid/image.png)',
        '# injected heading',
        'pipe\\|value',
        'backtick `value`',
      ];
      const report = buildQualityReport(validQualityReportInput({ baseline: null }));

      report.manualChecks = values.map((value, index) => ({
        check: `marker-${index} ${value}`,
        status: 'ok',
      }));

      const rendered = renderGitHubMarkdown(renderMarkdown(report));
      const renderedText = rendered
        .replace(/<[^>]+>/g, '')
        .replaceAll('&amp;', '&')
        .replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>')
        .replaceAll('&quot;', '"')
        .replaceAll('&#39;', "'")
        .replaceAll('&#64;', '@');

      expect(rendered).not.toContain('<del>');
      expect(rendered).not.toContain('<img src="https://example.invalid/image.png"');
      expect(rendered).not.toContain('href="https://example.invalid"');
      expect(rendered).not.toContain('href="http://www.example.invalid"');
      expect(rendered).not.toContain('href="mailto:user@example.c"');
      expect(rendered).not.toContain('href="mailto:user@example.com"');
      expect(rendered).not.toContain('href="mailto:user@a.b"');
      expect(rendered).not.toContain('href="mailto:analyst+case@example.org"');
      expect(rendered).not.toContain('href="mailto:foo_bar@example.org"');
      expect(rendered).not.toContain('href="mailto:_foo@example.org"');
      expect(rendered).not.toContain('href="mailto:foo__bar@example.org"');
      expect(rendered).not.toContain('>injected heading</h1>');
      expect(rendered).not.toContain('>injected heading</h2>');

      for (const [index, value] of values.entries()) {
        const marker = `marker-${index} ${value}: ok.`;
        expect(renderedText).toContain(marker);
      }

      expect(rendered).not.toContain('\u200B');
      expect(renderedText).not.toContain('\u200B');
    },
  );

  it('preserves inline-code display fidelity for special characters and edge cases', () => {
    const report = buildQualityReport(validQualityReportInput({ baseline: null }));

    report.source.testedCheckoutSha = 'hash`value';
    report.source.applicationSourceTreeSha256 = 'a``b```c';
    report.source.actionSha = '`leading';
    report.source.eventName = 'trailing`';
    report.source.pullRequestHeadSha = 'line1\r\nline2';
    report.source.pushedCommitSha = '';
    report.source.baseBranch = '  spaced  ';
    report.source.sourceBranch = 'release&fix';
    report.desktop.uiEvidence.artifact = {
      installerSha256: 'branch<test>',
      installedExecutableSha256: null,
    };
    report.desktop.uiEvidence.source = {
      installerApplicationTreeSha256: undefined,
    };

    const markdown = renderMarkdown(report);

    expect(markdown).toContain('- **Source branch:** `release&fix`');
    expect(markdown).toContain('UI evidence installer SHA-256: `branch<test>`.');
    expect(markdown).toContain('- **Tested checkout SHA:** ``hash`value``');
    expect(markdown).toContain('- **Application source-tree SHA-256:** ````a``b```c````');
    expect(markdown).toContain('- **GitHub action SHA:** `` `leading ``');
    expect(markdown).toContain('- **GitHub Actions event:** `` trailing` ``');
    expect(markdown).toContain('- **PR head SHA:** `line1 line2`');
    expect(markdown).toContain('- **Pushed commit SHA:** `(empty)`');
    expect(markdown).toContain('- **Base branch:** `   spaced   `');
    expect(markdown).toContain('- UI evidence installed executable SHA-256: `not available`.');
    expect(markdown).toContain(
      '- UI evidence installer application-tree SHA-256: `not available`.',
    );
  });

  it('preserves whitespace-only inline-code values without adding padding', () => {
    const report = buildQualityReport(validQualityReportInput({ baseline: null }));

    report.source.testedCheckoutSha = ' ';
    report.source.applicationSourceTreeSha256 = '  ';
    report.source.actionSha = '   ';
    report.source.eventName = '';

    const markdown = renderMarkdown(report);

    expect(markdown).toContain('- **Tested checkout SHA:** ` `');
    expect(markdown).toContain('- **Application source-tree SHA-256:** `  `');
    expect(markdown).toContain('- **GitHub action SHA:** `   `');
    expect(markdown).toContain('- **GitHub Actions event:** `(empty)`');
  });

  itIfGitHubMarkdownApi('renders inline-code values without entity corruption', () => {
    const report = buildQualityReport(validQualityReportInput({ baseline: null }));

    report.source.testedCheckoutSha = 'release&fix';
    report.source.sourceBranch = 'branch<test>';
    report.source.baseBranch = 'hash`value';

    const rendered = renderGitHubMarkdown(renderMarkdown(report));

    expect(rendered).toContain('<code class="notranslate">release&amp;fix</code>');
    expect(rendered).toContain('<code class="notranslate">branch&lt;test&gt;</code>');
    expect(rendered).toContain('<code class="notranslate">hash`value</code>');
    expect(rendered).not.toContain('&amp;amp;');
    expect(rendered).not.toContain('&amp;lt;');
  });

  it('uses deterministic safe fallbacks for malformed scalar and numeric values', () => {
    const report = buildQualityReport(validQualityReportInput({ baseline: null }));
    const payload = '<img src=x onerror=alert(1)>';

    report.status = payload;
    report.automationStatus = payload;
    report.releaseReadiness.status = payload;
    report.tests.unit = {
      status: payload,
      total: payload,
      passed: Number.MAX_SAFE_INTEGER + 1,
      failed: payload,
      skipped: payload,
      suites: payload,
      tests: payload,
    };
    report.tests.e2e = {
      status: payload,
      total: Number.NaN,
      passed: Number.POSITIVE_INFINITY,
      failed: -1,
      skipped: 1.5,
      flaky: {},
      tests: payload,
    };
    report.accessibility = {
      status: 'available',
      scans: payload,
      totals: {
        critical: payload,
        serious: -1,
        moderate: Number.NaN,
        minor: Number.POSITIVE_INFINITY,
      },
    };
    report.performance = {
      web: {
        status: 'available',
        totals: {
          html: { bytes: payload, gzipBytes: payload },
          css: { bytes: -1, gzipBytes: Number.NaN },
          js: { bytes: Number.POSITIVE_INFINITY, gzipBytes: 1.25 },
        },
      },
      buildDurationMs: payload,
      desktopBuildDurationMs: payload,
    };
    report.desktop.installer = {
      status: 'available',
      filename: 'CaseForge.exe',
      bytes: payload,
      sha256: 'abc',
      signatureStatus: 'valid',
      buildStatus: 'valid',
      startupSmokeStatus: 'valid',
    };
    report.source.dirtyPathCount = payload;
    report.recommendations = [{ priority: payload, recommendation: 'x', evidence: 'y' }];

    const markdown = renderMarkdown(report);

    expect(markdown).toContain('- **Evaluation:** UNKNOWN');
    expect(markdown).toContain('- **Automated checks:** UNKNOWN');
    expect(markdown).toContain('- **Release readiness:** UNKNOWN');
    expect(markdown).toContain(
      '- Unit/component: unavailable — unknown/unknown passed, unknown failed, unknown skipped across unknown suites.',
    );
    expect(markdown).toContain(
      '- Browser E2E: unavailable — unknown/unknown passed, unknown failed, unknown skipped; unknown flaky.',
    );
    expect(markdown).toContain('- Build command: unavailable; duration unavailable ms.');
    expect(markdown).toContain('| HTML | unavailable | unavailable |');
    expect(markdown).toContain('| CSS | unavailable | unavailable |');
    expect(markdown).toContain('| JS | unavailable | unavailable |');
    expect(markdown).toContain('Installer: **CaseForge.exe** — unavailable; SHA-256 `abc`');
    expect(markdown).toContain('- Desktop installer build duration: unavailable ms.');
    expect(markdown).toContain('- **Working tree dirty:** no');
    expect(markdown).not.toContain('- **Evaluation:** <img src=x onerror=alert(1)>');
    expect(markdown).not.toContain('- **Release readiness:** <img src=x onerror=alert(1)>');
    expect(markdown).not.toContain('- Unit/component: <img src=x onerror=alert(1)>');
    expect(markdown).not.toContain('<img src=x onerror=alert(1)>');
    expect(markdown).not.toContain('\n# ');
    expect(markdown).not.toContain('\n- <img src=x onerror=alert(1)>');
  });

  it('does not claim clean states when booleans or scan collections are missing or malformed', () => {
    const report = buildQualityReport(validQualityReportInput({ baseline: null }));

    report.source.dirty = undefined;
    report.source.dirtyPathCount = 5;
    report.accessibility = {
      status: 'available',
      scans: undefined,
      totals: { critical: 0, serious: 0, moderate: 0, minor: 0 },
    };
    report.commands = [
      {
        name: 'build',
        command: 'npm run build',
        status: 'passed',
        exitCode: 0,
        durationMs: 120,
        timedOut: 'false',
        timeoutMs: 120,
        orphanedProcessTree: 'false',
      },
    ];

    const markdown = renderMarkdown(report);

    expect(markdown).toContain('- **Working tree dirty:** not verified');
    expect(markdown).toContain(
      'Automated accessibility results unavailable: scan records are missing or malformed',
    );
    expect(markdown).toContain(
      '<details><summary>npm run build — passed (exit 0, 120 ms)</summary>',
    );
    expect(markdown).not.toContain('timed out after');
    expect(markdown).not.toContain('orphaned descendants detected');
  });

  it('preserves diagnostic fidelity while escaping HTML-sensitive content', () => {
    const report = buildQualityReport(validQualityReportInput({ baseline: null }));

    report.commands = [
      {
        name: 'lint',
        command: 'npm run lint',
        status: 'failed',
        exitCode: 1,
        durationMs: 200,
        stdout: 'line 1\r\nline 2\ronly-cr',
        stderr: `line 3\nline 4 & < > " ' </pre><svg onload=alert(1)>`,
      },
    ];

    const markdown = renderMarkdown(report);

    expect(markdown).toContain(
      '<pre>line 1\nline 2\nonly-cr\nline 3\nline 4 &amp; &lt; &gt; &quot; &#39; &lt;/pre&gt;&lt;svg onload=alert(1)&gt;</pre>',
    );
    expect(markdown).not.toContain('</pre><svg onload=alert(1)>');
  });

  it('renders long, empty, and missing dynamic values without throwing or markdown injection', () => {
    const longValue = `prefix-${'x'.repeat(4096)}-|-\`-\\\\-\nline`;
    const report = buildQualityReport(validQualityReportInput({ baseline: null }));

    report.source.testedCheckoutSha = null;
    report.source.applicationSourceTreeSha256 = undefined;
    report.source.baseBranch = null;
    report.source.sourceBranch = undefined;
    report.source.identityReason = '';
    report.githubActionsRunUrl = null;
    report.artifactDirectory = '';
    report.commands = [
      {
        name: 'lint',
        command: '',
        status: 'failed',
        exitCode: null,
        durationMs: null,
        stdout: '',
        stderr: '',
      },
    ];
    report.recommendations = [{ priority: 'medium', recommendation: longValue, evidence: '' }];
    report.manualChecks = [{ check: longValue, status: '' }];

    const markdown = renderMarkdown(report);

    expect(markdown).toContain('**Tested checkout SHA:** `unavailable`');
    expect(markdown).toContain('**GitHub Actions run:** not available for this run');
    expect(markdown).toContain('**Source branch:** `unavailable`');
    expect(markdown).toContain(`${'x'.repeat(256)}`);
    expect(markdown).toContain('\\|-\\`-\\\\\\\\-<br>line');
  });
});

describe('generateQualityReport', () => {
  it('writes separate automation and release statuses for a hosted installer without a UI run', async () => {
    const projectDirectory = await createGitProjectDirectory();
    const outputDirectory = join(projectDirectory, 'quality-output');
    await mkdir(outputDirectory);
    await mkdir(join(projectDirectory, 'dist'));
    await writeFile(join(projectDirectory, 'dist', 'index.html'), '<main>fixture</main>');
    const installerPath = join(outputDirectory, 'CaseForge-Setup-x64.exe');
    await writeFile(installerPath, 'synthetic installer');

    const { jsonPath, markdownPath } = await generateQualityReport({
      projectDirectory,
      outputDirectory,
      runner: successfulRunnerFor(outputDirectory),
      platform: 'win32',
      env: {
        GITHUB_ACTIONS: 'true',
        CASEFORGE_INSTALLER_PATH: installerPath,
        CASEFORGE_DESKTOP_BUILD_STATUS: 'success',
        CASEFORGE_INSTALLER_SMOKE_STATUS: 'success',
        CASEFORGE_DESKTOP_STARTUP_SMOKE_STATUS: 'passed',
      },
      source: {
        testedCheckoutSha: '1'.repeat(40),
        sourceBranch: 'phase-8',
        dirty: false,
        identityStatus: 'verified',
      },
      baseline: { checks: { lint: 'failed' } },
    });
    const report = JSON.parse(await readFile(jsonPath, 'utf8'));
    const markdown = await readFile(markdownPath, 'utf8');

    expect(report.automationStatus).toBe('passed');
    expect(report.status).toBe('incomplete');
    expect(report.releaseReadiness.status).toBe('blocked');
    expect(report.desktop.hostedUiSmokeStatus).toBe('not run');
    expect(report.desktop.ownerUiEvidenceStatus).toBe('not supplied');
    expect(report.desktop.offlineStatus).toBe('not verified');
    expect(markdown).toContain('**Automated checks:** PASSED');
    expect(markdown).toContain('**Evaluation:** INCOMPLETE');
    expect(markdown).toContain('**Release readiness:** BLOCKED');
  }, 15_000);

  it('runs the enabled UI evidence command and validates its receipt against measured files', async () => {
    const projectDirectory = await createGitProjectDirectory();
    const outputDirectory = join(await createTemporaryDirectory(), 'quality-output');
    await mkdir(outputDirectory, { recursive: true });
    const installerPath = join(outputDirectory, 'CaseForge-Setup-x64.exe');
    const installedExecutablePath = join(outputDirectory, 'caseforge.exe');
    await writeFile(installerPath, 'synthetic installer bytes');
    await writeFile(installedExecutablePath, 'synthetic installed executable bytes');
    const installerSourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: projectDirectory,
      encoding: 'utf8',
    }).trim();
    const applicationTreeSha256 = getApplicationSourceTreeSha256(projectDirectory);
    const baseline = validQualityReportInput().baseline;

    const runner = async (descriptor) => {
      if (descriptor.name === 'unit' || descriptor.name === 'e2e') {
        await writeNativeReports(outputDirectory);
      }
      if (descriptor.name === 'desktop-ui') {
        await writeDesktopUiEvidence({
          evidencePath: descriptor.env.CASEFORGE_DESKTOP_UI_EVIDENCE_PATH,
          installerPath,
          installedExecutablePath,
          installerSourceCommit,
          installerApplicationTreeSha256: applicationTreeSha256,
          root: projectDirectory,
          env: {},
        });
      }
      return {
        exitCode: 0,
        durationMs: 5,
        stdout: `${descriptor.name} completed`,
        stderr: '',
      };
    };

    const { report } = await generateQualityReport({
      projectDirectory,
      outputDirectory,
      runner,
      platform: 'win32',
      env: {
        CASEFORGE_DESKTOP_UI_SMOKE_ENABLED: 'true',
        CASEFORGE_INSTALLER_PATH: installerPath,
        CASEFORGE_APP_BINARY: installedExecutablePath,
        CASEFORGE_INSTALLER_SOURCE_COMMIT: installerSourceCommit,
        CASEFORGE_INSTALLER_APP_SOURCE_TREE_SHA256: applicationTreeSha256,
      },
      generatedAt: '2026-11-06T20:00:00.000Z',
      baseline,
    });

    expect(report.commands.find((entry) => entry.name === 'desktop-ui').status).toBe('passed');
    expect(report.desktop.ownerUiEvidenceStatus).toBe(
      'owner-run evidence passed for identical binary',
    );
    expect(report.desktop.hostedUiSmokeStatus).toBe('not run');
    expect(report.desktop.uiEvidence.artifact.installedExecutableSha256).toBe(
      createHash('sha256').update('synthetic installed executable bytes').digest('hex'),
    );
    expect(report.status).toBe('passed');
  });

  it('ignores a passed desktop UI status string without structured evidence', async () => {
    const projectDirectory = await createGitProjectDirectory();
    const outputDirectory = join(projectDirectory, 'quality-output');
    const previousUiStatus = process.env.CASEFORGE_DESKTOP_UI_SMOKE_STATUS;
    process.env.CASEFORGE_DESKTOP_UI_SMOKE_STATUS = 'passed';

    try {
      const { report } = await generateQualityReport({
        projectDirectory,
        outputDirectory,
        runner: successfulRunnerFor(outputDirectory),
        platform: 'win32',
        env: { CASEFORGE_INSTALLER_PATH: join(outputDirectory, 'absent-installer.exe') },
        generatedAt: '2026-10-31T17:31:00.000Z',
        source: {
          testedCheckoutSha: '01b887a',
          sourceBranch: 'phase-7-ccie',
          dirty: false,
          dirtyPathCount: 0,
        },
        baseline: null,
      });

      expect(report.desktop.ownerUiEvidenceStatus).toBe('not supplied');
      expect(report.desktop.hostedUiSmokeStatus).toBe('not run');
      expect(report.desktop.uiEvidence.status).toBe('not run');
      expect(report.status).toBe('incomplete');
    } finally {
      if (previousUiStatus === undefined) {
        delete process.env.CASEFORGE_DESKTOP_UI_SMOKE_STATUS;
      } else {
        process.env.CASEFORGE_DESKTOP_UI_SMOKE_STATUS = previousUiStatus;
      }
    }
  }, 15_000);

  it('writes structured JSON and Markdown with supplied source identity, test evidence, and optional installer state', async () => {
    const projectDirectory = await createGitProjectDirectory();
    const outputDirectory = join(projectDirectory, 'quality-output');
    const distDirectory = join(projectDirectory, 'dist');
    const source = {
      testedCheckoutSha: '01b887a96f948bec58e3f8e431d6632735b83e15',
      sourceBranch: 'phase-7-ccie',
      baseBranch: null,
      pullRequestHeadSha: null,
      pushedCommitSha: null,
      actionSha: null,
      eventName: null,
      identityStatus: 'not applicable',
      dirty: false,
      dirtyPathCount: 0,
    };
    await mkdir(distDirectory);
    await writeFile(join(distDirectory, 'index.html'), '<main>quality fixture</main>');
    const runner = successfulRunnerFor(outputDirectory);

    const { report, jsonPath, markdownPath } = await generateQualityReport({
      projectDirectory,
      outputDirectory,
      runner,
      platform: 'win32',
      env: { CASEFORGE_INSTALLER_PATH: join(outputDirectory, 'absent-installer.exe') },
      generatedAt: '2026-10-31T17:31:00.000Z',
      source,
      baseline: {
        checks: { install: 'failed' },
        tests: {
          unit: { passed: 1, total: 2 },
          e2e: { passed: 1, total: 1 },
        },
        performance: { web: { totals: { html: { bytes: 10 } } } },
      },
    });
    const savedReport = JSON.parse(await readFile(jsonPath, 'utf8'));
    const markdown = await readFile(markdownPath, 'utf8');

    expect((await stat(jsonPath)).isFile()).toBe(true);
    expect((await stat(markdownPath)).isFile()).toBe(true);
    expect(savedReport.source).toEqual(source);
    expect(savedReport.generatedAt).toBe('2026-10-31T17:31:00.000Z');
    expect(savedReport.tests.unit).toMatchObject({
      status: 'passed',
      total: 2,
      passed: 2,
      failed: 0,
      skipped: 0,
    });
    expect(savedReport.tests.e2e).toMatchObject({
      status: 'passed',
      total: 1,
      passed: 1,
      failed: 0,
    });
    expect(savedReport.performance.web.totals.html.bytes).toBe(
      Buffer.byteLength('<main>quality fixture</main>'),
    );
    expect(savedReport.desktop.installer.status).toBe('unavailable');
    expect(
      savedReport.manualChecks.find(
        (check) => check.check === 'Qualified SOC practitioner review of included training cases',
      ).status,
    ).toBe('not verified');
    expect(savedReport.status).toBe('incomplete');
    expect(savedReport.automationStatus).toBe('incomplete');
    expect(savedReport.releaseReadiness.status).toBe('blocked');
    expect(report).toEqual(savedReport);
    expect(markdown).toContain(source.testedCheckoutSha);
    expect(markdown).toContain(source.sourceBranch);
    expect(markdown).toContain('**Base branch:** `not applicable`');
    expect(markdown).toContain('**Source branch:** `phase-7-ccie`');
    expect(markdown).toContain('2026-10-31T17:31:00.000Z');
    expect(markdown).toContain('installer file does not exist');
  }, 15_000);

  it('runs later default commands after a failure, records diagnostics, writes both reports, and marks evaluation failed', async () => {
    const projectDirectory = await createGitProjectDirectory();
    const outputDirectory = join(projectDirectory, 'quality-output');
    const calls = [];
    const runner = async (descriptor) => {
      calls.push(descriptor.name);
      if (descriptor.name === 'unit' || descriptor.name === 'e2e') {
        await writeNativeReports(outputDirectory);
      }
      return descriptor.name === 'typecheck'
        ? {
            exitCode: 7,
            durationMs: 11,
            stdout: 'typecheck output',
            stderr: 'TypeScript error TS2322',
          }
        : { exitCode: 0, durationMs: 2, stdout: `${descriptor.name} ok`, stderr: '' };
    };

    const result = await generateQualityReport({
      projectDirectory,
      outputDirectory,
      runner,
      platform: 'win32',
      env: { CASEFORGE_INSTALLER_PATH: join(outputDirectory, 'absent-installer.exe') },
      generatedAt: '2026-10-31T17:31:00.000Z',
      source: {
        testedCheckoutSha: '01b887a',
        sourceBranch: 'phase-7-ccie',
        dirty: false,
        dirtyPathCount: 0,
      },
      baseline: null,
    });
    const savedReport = JSON.parse(await readFile(result.jsonPath, 'utf8'));
    const markdown = await readFile(result.markdownPath, 'utf8');
    const typecheck = savedReport.commands.find((entry) => entry.name === 'typecheck');

    expect(calls.length).toBeGreaterThan(1);
    expect(calls.at(-1)).toBe('cargo-metadata');
    expect(typecheck).toEqual({
      name: 'typecheck',
      command: 'npm run typecheck',
      status: 'failed',
      exitCode: 7,
      durationMs: 11,
      stdout: 'typecheck output',
      stderr: 'TypeScript error TS2322',
    });
    expect(savedReport.commands).toHaveLength(
      createQualityCommands(outputDirectory, 'win32', {}).length,
    );
    expect(savedReport.status).toBe('failed');
    expect(await stat(result.jsonPath)).toBeDefined();
    expect(await stat(result.markdownPath)).toBeDefined();
    expect(markdown).toContain('TypeScript error TS2322');
  }, 15_000);

  it('does not turn a missing test result artifact into a successful test summary', async () => {
    const projectDirectory = await createGitProjectDirectory();
    const outputDirectory = join(projectDirectory, 'quality-output');
    const runner = async (descriptor) => {
      if (descriptor.name === 'e2e') {
        await writeFile(
          join(outputDirectory, 'playwright-report.json'),
          passingNativePlaywrightReport(),
        );
        await writeFile(join(outputDirectory, 'accessibility-overview.json'), accessibilityScan());
      }
      return { exitCode: 0, durationMs: 1, stdout: '', stderr: '' };
    };

    const { report } = await generateQualityReport({
      projectDirectory,
      outputDirectory,
      runner,
      platform: 'win32',
      env: { CASEFORGE_INSTALLER_PATH: join(outputDirectory, 'absent-installer.exe') },
      generatedAt: '2026-10-31T17:31:00.000Z',
      source: {
        testedCheckoutSha: '01b887a',
        sourceBranch: 'phase-7-ccie',
        dirty: false,
        dirtyPathCount: 0,
      },
      baseline: null,
    });

    expect(report.tests.unit.status).toBe('unavailable');
    expect(report.tests.unit.reason).toBe('Native test reporter output was not created.');
    expect(report.status).toBe('incomplete');
  }, 15_000);

  it('marks malformed native reporter JSON unavailable and the final report incomplete', async () => {
    const projectDirectory = await createGitProjectDirectory();
    const outputDirectory = join(projectDirectory, 'quality-output');
    const runner = async (descriptor) => {
      if (descriptor.name === 'unit') {
        await writeFile(join(outputDirectory, 'vitest-report.json'), '{ malformed', 'utf8');
      }
      if (descriptor.name === 'e2e') {
        await writeFile(
          join(outputDirectory, 'playwright-report.json'),
          passingNativePlaywrightReport(),
          'utf8',
        );
        await writeFile(join(outputDirectory, 'accessibility-overview.json'), accessibilityScan());
      }
      return { exitCode: 0, durationMs: 1, stdout: '', stderr: '' };
    };

    const { report } = await generateQualityReport({
      projectDirectory,
      outputDirectory,
      runner,
      platform: 'win32',
      env: { CASEFORGE_INSTALLER_PATH: join(outputDirectory, 'absent-installer.exe') },
      generatedAt: '2026-10-31T17:31:00.000Z',
      source: {
        testedCheckoutSha: '01b887a',
        sourceBranch: 'phase-7-ccie',
        dirty: false,
        dirtyPathCount: 0,
      },
      baseline: null,
    });

    expect(report.tests.unit.status).toBe('unavailable');
    expect(report.tests.unit.reason).toMatch(/not valid JSON/);
    expect(report.status).toBe('incomplete');
  }, 15_000);

  it('records dirty source metadata and prevents a clean reproducible evaluation', async () => {
    const projectDirectory = await createGitProjectDirectory();
    await commitBuildAsset(projectDirectory);
    await writeFile(join(projectDirectory, 'fixture.txt'), 'modified after the tested commit');
    const outputDirectory = await createTemporaryDirectory();

    const { report } = await generateSuccessfulReport(projectDirectory, outputDirectory);

    expect(report.source.dirty).toBe(true);
    expect(report.source.dirtyPathCount).toBe(1);
    expect(report.status).toBe('incomplete');
    expect(report.scorecard.find((entry) => entry.area === 'Functional correctness').status).toBe(
      'incomplete',
    );
  }, 15_000);

  it('marks functional correctness incomplete when CI source identity is missing or mismatched', () => {
    for (const identityStatus of ['unavailable', 'mismatch', undefined]) {
      const report = buildQualityReport(
        validQualityReportInput({
          source: {
            testedCheckoutSha: '01b887a',
            sourceBranch: 'feature/quality-report',
            eventName: 'pull_request',
            identityStatus,
            dirty: false,
          },
        }),
      );

      expect(report.status).toBe('incomplete');
      expect(report.scorecard.find((entry) => entry.area === 'Functional correctness').status).toBe(
        'incomplete',
      );
    }
  });

  it('reports the tested checkout SHA separately from the pull request source head SHA', async () => {
    const projectDirectory = await createGitProjectDirectory();
    await commitBuildAsset(projectDirectory);
    const { pullRequestHeadSha, mergeSha } = await checkoutPullRequestMerge(projectDirectory);
    const eventDirectory = await createTemporaryDirectory();
    const eventPath = join(eventDirectory, 'pull-request-event.json');
    await writeFile(
      eventPath,
      JSON.stringify({ pull_request: { head: { sha: pullRequestHeadSha } } }),
      'utf8',
    );
    const outputDirectory = await createTemporaryDirectory();

    const { report, markdownPath } = await generateSuccessfulReport(
      projectDirectory,
      outputDirectory,
      {
        env: {
          GITHUB_EVENT_NAME: 'pull_request',
          GITHUB_EVENT_PATH: eventPath,
          GITHUB_SHA: mergeSha,
          CASEFORGE_PR_HEAD_SHA: pullRequestHeadSha,
          GITHUB_BASE_REF: 'main',
          GITHUB_HEAD_REF: 'feature/quality-report',
        },
      },
    );

    expect(report.source.testedCheckoutSha).toBe(mergeSha);
    expect(report.source.pullRequestHeadSha).toBe(pullRequestHeadSha);
    expect(report.source.actionSha).toBe(mergeSha);
    expect(report.source.baseBranch).toBe('main');
    expect(report.source.sourceBranch).toBe('feature/quality-report');
    expect(report.source.eventName).toBe('pull_request');
    expect(report.source.identityStatus).toBe('verified');
    expect(report.source.identityReason).toMatch(/exact pull request head as a parent/);
    expect(report.source.dirty).toBe(false);
    const markdown = await readFile(markdownPath, 'utf8');
    expect(markdown).toContain(`**Tested checkout SHA:** \`${mergeSha}\``);
    expect(markdown).toContain(`**GitHub action SHA:** \`${mergeSha}\``);
    expect(markdown).toContain(`**PR head SHA:** \`${pullRequestHeadSha}\``);
    expect(markdown).toContain('**Base branch:** `main`');
    expect(markdown).toContain('**Source branch:** `feature/quality-report`');
    expect(markdown).toContain('**GitHub Actions event:** `pull_request`');
    expect(markdown).toContain('**CI source identity:** verified');
    expect(markdown).toContain(
      '**Source identity evidence:** The tested checkout is the workflow commit',
    );
  }, 15_000);

  it('verifies a direct checkout of the exact PR head', async () => {
    const projectDirectory = await createGitProjectDirectory();
    await commitBuildAsset(projectDirectory);
    const { pullRequestHeadSha, mergeSha } = await checkoutPullRequestMerge(projectDirectory);
    execFileSync('git', ['checkout', '--quiet', '--detach', pullRequestHeadSha], {
      cwd: projectDirectory,
    });
    const outputDirectory = await createTemporaryDirectory();

    const { report } = await generateSuccessfulReport(projectDirectory, outputDirectory, {
      env: {
        GITHUB_EVENT_NAME: 'pull_request',
        GITHUB_SHA: mergeSha,
        CASEFORGE_PR_HEAD_SHA: pullRequestHeadSha,
        GITHUB_BASE_REF: 'main',
        GITHUB_HEAD_REF: 'feature/quality-report',
      },
    });

    expect(report.source.testedCheckoutSha).toBe(pullRequestHeadSha);
    expect(report.source.identityStatus).toBe('verified');
    expect(report.source.identityReason).toBe(
      'The tested checkout is the exact pull request head commit.',
    );
  }, 15_000);

  it('marks a mismatched GitHub action SHA as incomplete', async () => {
    const projectDirectory = await createGitProjectDirectory();
    await commitBuildAsset(projectDirectory);
    const checkoutSha = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: projectDirectory,
      encoding: 'utf8',
    }).trim();
    const outputDirectory = await createTemporaryDirectory();

    const { report } = await generateSuccessfulReport(projectDirectory, outputDirectory, {
      env: {
        GITHUB_EVENT_NAME: 'pull_request',
        GITHUB_SHA: checkoutSha,
        CASEFORGE_PR_HEAD_SHA: 'a'.repeat(40),
        GITHUB_BASE_REF: 'main',
        GITHUB_HEAD_REF: 'feature/quality-report',
      },
    });

    expect(report.source.testedCheckoutSha).toBe(checkoutSha);
    expect(report.source.identityStatus).toBe('mismatch');
    expect(report.source.identityReason).toMatch(/neither the exact pull request head/);
    expect(report.status).toBe('incomplete');
    expect(report.recommendations.some((entry) => /source SHA/i.test(entry.recommendation))).toBe(
      true,
    );
  }, 15_000);

  it('marks a missing pull request source SHA as unavailable and incomplete', async () => {
    const projectDirectory = await createGitProjectDirectory();
    await commitBuildAsset(projectDirectory);
    const checkoutSha = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: projectDirectory,
      encoding: 'utf8',
    }).trim();
    const outputDirectory = await createTemporaryDirectory();

    const { report } = await generateSuccessfulReport(projectDirectory, outputDirectory, {
      env: {
        GITHUB_EVENT_NAME: 'pull_request',
        GITHUB_SHA: checkoutSha,
      },
    });

    expect(report.source.identityStatus).toBe('unavailable');
    expect(report.status).toBe('incomplete');
  }, 15_000);

  it('reports the pushed commit SHA for push-triggered evaluation', async () => {
    const projectDirectory = await createGitProjectDirectory();
    await commitBuildAsset(projectDirectory);
    const pushedSha = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: projectDirectory,
      encoding: 'utf8',
    }).trim();
    execFileSync('git', ['checkout', '--quiet', '--detach', pushedSha], {
      cwd: projectDirectory,
    });
    const eventDirectory = await createTemporaryDirectory();
    const eventPath = join(eventDirectory, 'push-event.json');
    await writeFile(
      eventPath,
      JSON.stringify({ after: pushedSha, ref: 'refs/heads/main' }),
      'utf8',
    );
    const outputDirectory = await createTemporaryDirectory();

    const { report } = await generateSuccessfulReport(projectDirectory, outputDirectory, {
      env: {
        GITHUB_EVENT_NAME: 'push',
        GITHUB_EVENT_PATH: eventPath,
        GITHUB_SHA: pushedSha,
        GITHUB_REF_NAME: 'main',
      },
    });

    expect(report.source.testedCheckoutSha).toBe(pushedSha);
    expect(report.source.pushedCommitSha).toBe(pushedSha);
    expect(report.source.sourceBranch).toBe('main');
    expect(report.source.baseBranch).toBeNull();
    expect(report.source.eventName).toBe('push');
    expect(report.source.identityStatus).toBe('verified');
    expect(report.source.dirty).toBe(false);
  }, 15_000);

  it('records local branch and explicit null CI metadata when GitHub environment values are absent', async () => {
    const projectDirectory = await createGitProjectDirectory();
    await commitBuildAsset(projectDirectory);
    const checkoutSha = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: projectDirectory,
      encoding: 'utf8',
    }).trim();
    const localBranch = execFileSync('git', ['branch', '--show-current'], {
      cwd: projectDirectory,
      encoding: 'utf8',
    }).trim();
    const outputDirectory = await createTemporaryDirectory();

    const { report } = await generateSuccessfulReport(projectDirectory, outputDirectory, {
      env: {},
    });

    expect(report.source).toMatchObject({
      testedCheckoutSha: checkoutSha,
      pullRequestHeadSha: null,
      pushedCommitSha: null,
      actionSha: null,
      baseBranch: null,
      sourceBranch: localBranch,
      eventName: null,
      identityStatus: 'not applicable',
      dirty: false,
    });
  }, 15_000);
});
