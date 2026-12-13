import { join } from 'node:path';
import { defaultCommandTimeoutMs } from './constants.mjs';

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

export function errorText(error) {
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
