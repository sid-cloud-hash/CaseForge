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
  createQualityCommands,
  generateQualityReport,
  measureBuildAssets,
  measureInstaller,
  parsePlaywrightReport,
  parseVitestReport,
  renderMarkdown,
  runCommands,
} from './quality-report.mjs';

const temporaryDirectories = [];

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
  execFileSync('git', ['add', 'fixture.txt'], { cwd: directory });
  execFileSync('git', ['commit', '--quiet', '-m', 'quality report fixture'], { cwd: directory });
  return directory;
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
    source: { commit: '01b887a', branch: 'phase-7-ccie', dirty: false, dirtyPathCount: 0 },
    commands,
    tests,
    accessibility,
    webAssets,
    installer: { status: 'unavailable', reason: 'not supplied' },
    desktopBuildStatus: 'success',
    startupSmokeStatus: 'passed',
    offlineStatus: 'passed',
    baseline,
    ...overrides,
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
    expect(e2eCommand.env).toEqual({
      PLAYWRIGHT_JSON_OUTPUT_NAME: join(outputDirectory, 'playwright-report.json'),
      CASEFORGE_QUALITY_OUTPUT_DIRECTORY: outputDirectory,
    });
    expect(browserInstall.args).toEqual(['playwright', 'install', '--with-deps', 'chromium']);
    expect(
      createQualityCommands(outputDirectory, 'win32').find(
        (entry) => entry.name === 'browser-install',
      ).args,
    ).toEqual(['playwright', 'install', 'chromium']);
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
});

describe('parseVitestReport', () => {
  it('preserves exact native totals and nested suite and test names', () => {
    const report = parseVitestReport(nativeVitestReport());

    expect(report).toEqual({
      status: 'incomplete',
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
      status: 'incomplete',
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
        },
        {
          name: 'app-shell.spec.ts › CaseForge entry › shows the case briefing',
          status: 'failed',
          flaky: false,
        },
        {
          name: 'app-shell.spec.ts › CaseForge entry › keeps the feedback review optional',
          status: 'skipped',
          flaky: false,
        },
        {
          name: 'app-shell.spec.ts › CaseForge entry › returns to the overview after a retry',
          status: 'passed',
          flaky: true,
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
      status: 'incomplete',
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
      status: 'incomplete',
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
  it('keeps unsupplied human reviews explicitly unverified and does not assign a numeric score', () => {
    const report = buildQualityReport({
      generatedAt: '2026-10-31T17:31:00.000Z',
      source: { commit: '01b887a', branch: 'phase-7-ccie', dirty: false, dirtyPathCount: 0 },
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
      offlineStatus: 'not verified',
      baseline: undefined,
    });

    expect(report.manualChecks).toEqual([
      { check: 'Qualified SOC practitioner review of CF-001', status: 'not verified' },
      { check: 'Manual screen-reader review', status: 'not verified' },
      { check: 'Owner visual review of installed Windows application', status: 'not verified' },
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
      source: { commit: '01b887a', branch: 'phase-7-ccie', dirty: false, dirtyPathCount: 0 },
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
      offlineStatus: 'not verified',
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
      source: { commit: '01b887a', branch: 'phase-7-ccie', dirty: false, dirtyPathCount: 0 },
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
      offlineStatus: 'not verified',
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
});

describe('generateQualityReport', () => {
  it('writes structured JSON and Markdown with supplied source identity, test evidence, and optional installer state', async () => {
    const projectDirectory = await createGitProjectDirectory();
    const outputDirectory = join(projectDirectory, 'quality-output');
    const distDirectory = join(projectDirectory, 'dist');
    const source = {
      commit: '01b887a96f948bec58e3f8e431d6632735b83e15',
      branch: 'phase-7-ccie',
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
        (check) => check.check === 'Qualified SOC practitioner review of CF-001',
      ).status,
    ).toBe('not verified');
    expect(savedReport.status).toBe('passed');
    expect(report).toEqual(savedReport);
    expect(markdown).toContain(source.commit);
    expect(markdown).toContain(source.branch);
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
      source: { commit: '01b887a', branch: 'phase-7-ccie', dirty: false, dirtyPathCount: 0 },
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
      createQualityCommands(outputDirectory, 'win32').length,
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
      source: { commit: '01b887a', branch: 'phase-7-ccie', dirty: false, dirtyPathCount: 0 },
      baseline: null,
    });

    expect(report.tests.unit.status).toBe('unavailable');
    expect(report.tests.unit.reason).toBe('Native test reporter output was not created.');
    expect(report.status).toBe('failed');
  }, 15_000);

  it('marks malformed native reporter JSON unavailable and fails the final report', async () => {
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
      source: { commit: '01b887a', branch: 'phase-7-ccie', dirty: false, dirtyPathCount: 0 },
      baseline: null,
    });

    expect(report.tests.unit.status).toBe('unavailable');
    expect(report.tests.unit.reason).toMatch(/not valid JSON/);
    expect(report.status).toBe('failed');
  }, 15_000);
});
