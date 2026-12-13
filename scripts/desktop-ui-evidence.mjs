import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';

export const desktopUiEvidenceSchemaVersion = 1;
export const desktopUiChecks = Object.freeze([
  'window-title',
  'case-001-briefing',
  'evidence-search',
  'claim-review-feedback',
  'report-preview',
  'markdown-export',
  'no-external-http-timing',
]);

// Receipts returned by verifyDesktopUiEvidence are remembered here. A WeakSet brand
// cannot be copied by object spread or JSON, so only the exact verified object passes.
const verifiedEvidence = new WeakSet();
const sha256Pattern = /^[a-f0-9]{64}$/;
const gitShaPattern = /^[a-f0-9]{40}$/;
const evidenceKeys = [
  'schemaVersion',
  'result',
  'completedAt',
  'source',
  'artifact',
  'execution',
  'checks',
  'network',
];

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasExactKeys(value, expectedKeys) {
  return (
    isRecord(value) &&
    Object.keys(value).length === expectedKeys.length &&
    expectedKeys.every((key) => Object.hasOwn(value, key))
  );
}

function gitOutput(root, args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
}

export function isPathWithinDirectory(targetPath, directoryPath) {
  if (!targetPath || !directoryPath) return false;
  const resolvedTarget = resolve(targetPath);
  const resolvedDirectory = resolve(directoryPath);
  const relativePath = relative(resolvedDirectory, resolvedTarget);
  return (
    relativePath !== '' &&
    relativePath !== '..' &&
    !relativePath.startsWith(`..${sep}`) &&
    !isAbsolute(relativePath)
  );
}

export function getApplicationSourceTreeSha256(root) {
  const tree = execFileSync(
    'git',
    [
      'ls-tree',
      '-r',
      '-z',
      'HEAD',
      '--',
      'src/',
      'public/',
      'src-tauri/',
      'index.html',
      'package.json',
      'package-lock.json',
      'vite.config.ts',
      'tsconfig.json',
    ],
    { cwd: root, encoding: 'buffer' },
  );
  return createHash('sha256').update(tree).digest('hex');
}

export async function hashFile(path) {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- hashes a build artifact path chosen by the release workflow.
  const contents = await readFile(path);
  return createHash('sha256').update(contents).digest('hex');
}

function invalidEvidence(reason) {
  return { status: 'invalid', reason };
}

function validateEvidenceShape(evidence) {
  if (!hasExactKeys(evidence, evidenceKeys)) {
    return 'Evidence has missing or unexpected fields.';
  }
  if (evidence.schemaVersion !== desktopUiEvidenceSchemaVersion || evidence.result !== 'passed') {
    return 'Evidence schema or result is not supported.';
  }
  if (
    typeof evidence.completedAt !== 'string' ||
    !Number.isFinite(Date.parse(evidence.completedAt))
  ) {
    return 'Evidence completion time is invalid.';
  }
  if (
    !hasExactKeys(evidence.source, [
      'testedCheckoutSha',
      'testedApplicationTreeSha256',
      'installerSourceCommit',
      'installerApplicationTreeSha256',
    ]) ||
    !gitShaPattern.test(evidence.source.testedCheckoutSha) ||
    !gitShaPattern.test(evidence.source.installerSourceCommit) ||
    !sha256Pattern.test(evidence.source.testedApplicationTreeSha256) ||
    !sha256Pattern.test(evidence.source.installerApplicationTreeSha256)
  ) {
    return 'Evidence source metadata is invalid.';
  }
  if (
    !hasExactKeys(evidence.artifact, ['installerSha256', 'installedExecutableSha256']) ||
    !sha256Pattern.test(evidence.artifact.installerSha256) ||
    !sha256Pattern.test(evidence.artifact.installedExecutableSha256)
  ) {
    return 'Evidence artifact hashes are invalid.';
  }
  if (
    !hasExactKeys(evidence.execution, [
      'mode',
      'eventName',
      'runId',
      'workflowName',
      'workflowUrl',
    ]) ||
    !['owner', 'hosted'].includes(evidence.execution.mode) ||
    ![
      evidence.execution.eventName,
      evidence.execution.runId,
      evidence.execution.workflowName,
      evidence.execution.workflowUrl,
    ].every((value) => value === null || typeof value === 'string')
  ) {
    return 'Evidence execution metadata is invalid.';
  }
  if (
    (evidence.execution.eventName !== null && !/^[a-z_]+$/.test(evidence.execution.eventName)) ||
    (evidence.execution.runId !== null && !/^\d+$/.test(evidence.execution.runId)) ||
    (evidence.execution.workflowName !== null && /[\\/]/.test(evidence.execution.workflowName)) ||
    (evidence.execution.workflowUrl !== null &&
      !evidence.execution.workflowUrl.startsWith('https://'))
  ) {
    return 'Evidence execution metadata contains an invalid value.';
  }
  if (
    evidence.execution.mode === 'hosted' &&
    [
      evidence.execution.eventName,
      evidence.execution.runId,
      evidence.execution.workflowName,
      evidence.execution.workflowUrl,
    ].some((value) => typeof value !== 'string' || value.length === 0)
  ) {
    return 'Hosted evidence is missing GitHub Actions run metadata.';
  }
  if (
    !Array.isArray(evidence.checks) ||
    evidence.checks.length !== desktopUiChecks.length ||
    evidence.checks.some((check, index) => check !== desktopUiChecks.at(index))
  ) {
    return 'Evidence does not cover the required installed UI checks.';
  }
  if (
    !hasExactKeys(evidence.network, ['method', 'externalHttpOriginCount']) ||
    evidence.network.method !== 'webview-resource-timing' ||
    evidence.network.externalHttpOriginCount !== 0
  ) {
    return 'Evidence network observation is invalid.';
  }
  return null;
}

export async function verifyDesktopUiEvidence(evidencePath, expected) {
  if (!evidencePath) {
    return { status: 'not run', reason: 'Installed UI evidence was not requested.' };
  }

  let evidence;
  try {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- evidence path comes from the CI or owner command line, not from app users.
    evidence = JSON.parse(await readFile(evidencePath, 'utf8'));
  } catch (error) {
    return invalidEvidence(
      error?.code === 'ENOENT'
        ? 'The installed UI smoke did not produce its evidence file.'
        : 'The installed UI evidence file could not be parsed.',
    );
  }

  const shapeError = validateEvidenceShape(evidence);
  if (shapeError) return invalidEvidence(shapeError);

  if (!expected.installerPath || !expected.installedExecutablePath) {
    return invalidEvidence(
      'Installer or installed executable path was not supplied for verification.',
    );
  }
  let actualInstallerSha256;
  let actualExecutableSha256;
  try {
    [actualInstallerSha256, actualExecutableSha256] = await Promise.all([
      hashFile(expected.installerPath),
      hashFile(expected.installedExecutablePath),
    ]);
  } catch {
    return invalidEvidence('Installer or installed executable could not be hashed.');
  }
  if (
    !expected.installerSha256 ||
    expected.installerSha256 !== actualInstallerSha256 ||
    evidence.artifact.installerSha256 !== actualInstallerSha256
  ) {
    return invalidEvidence('Evidence installer hash does not match the measured installer.');
  }
  if (evidence.artifact.installedExecutableSha256 !== actualExecutableSha256) {
    return invalidEvidence('Evidence executable hash does not match the installed executable.');
  }
  if (
    !expected.installerSourceCommit ||
    evidence.source.installerSourceCommit !== expected.installerSourceCommit
  ) {
    return invalidEvidence('Evidence installer source commit does not match workflow metadata.');
  }
  if (
    !expected.installerApplicationTreeSha256 ||
    evidence.source.installerApplicationTreeSha256 !== expected.installerApplicationTreeSha256 ||
    evidence.source.installerApplicationTreeSha256 !== evidence.source.testedApplicationTreeSha256
  ) {
    return invalidEvidence('Evidence application source tree does not match the installer build.');
  }
  if (
    !expected.testedCheckoutSha ||
    evidence.source.testedCheckoutSha !== expected.testedCheckoutSha ||
    !expected.testedApplicationTreeSha256 ||
    evidence.source.testedApplicationTreeSha256 !== expected.testedApplicationTreeSha256
  ) {
    return invalidEvidence('Evidence tested source does not match the quality-report checkout.');
  }

  const execution = evidence.execution;
  if (expected.hosted) {
    if (
      execution.mode !== 'hosted' ||
      execution.eventName !== expected.eventName ||
      execution.runId !== expected.runId ||
      execution.workflowName !== expected.workflowName ||
      execution.workflowUrl !== expected.workflowUrl
    ) {
      return invalidEvidence('Evidence GitHub Actions run metadata does not match this workflow.');
    }
  } else if (
    execution.mode !== 'owner' ||
    execution.eventName !== null ||
    execution.runId !== null ||
    execution.workflowName !== null ||
    execution.workflowUrl !== null
  ) {
    return invalidEvidence('Owner-run evidence must not claim GitHub Actions execution metadata.');
  }

  const receipt = {
    status: 'verified',
    schemaVersion: desktopUiEvidenceSchemaVersion,
    mode: execution.mode,
    completedAt: evidence.completedAt,
    source: { ...evidence.source },
    artifact: { ...evidence.artifact },
    execution: { ...execution },
    checks: [...evidence.checks],
    network: { ...evidence.network },
  };
  verifiedEvidence.add(receipt);
  return receipt;
}

export function isVerifiedDesktopUiEvidence(value) {
  return typeof value === 'object' && value !== null && verifiedEvidence.has(value);
}

export function getWorkflowMetadata(env, serverUrl, repository, runId, workflow) {
  if (env.GITHUB_ACTIONS !== 'true') {
    return {
      mode: 'owner',
      eventName: null,
      runId: null,
      workflowName: null,
      workflowUrl: null,
    };
  }

  const workflowUrl =
    serverUrl && repository && runId ? `${serverUrl}/${repository}/actions/runs/${runId}` : null;
  return {
    mode: 'hosted',
    eventName: env.GITHUB_EVENT_NAME ?? null,
    runId: runId ?? null,
    workflowName: workflow ?? null,
    workflowUrl,
  };
}

export async function writeDesktopUiEvidence(options) {
  const {
    evidencePath,
    installerPath,
    installedExecutablePath,
    installerSourceCommit,
    installerApplicationTreeSha256,
    root,
    env,
  } = options;
  if (!evidencePath || !installerPath || !installedExecutablePath || !root) {
    throw new Error(
      'Evidence output, installer, installed executable, and source root are required.',
    );
  }
  if (!installerSourceCommit || !installerApplicationTreeSha256) {
    throw new Error(
      'Installer source commit and application-tree metadata are required for evidence.',
    );
  }

  const source = getSourceMetadata(root);
  if (!source.clean) {
    throw new Error('Cannot emit installed UI evidence from a dirty working tree.');
  }
  if (source.testedApplicationTreeSha256 !== installerApplicationTreeSha256) {
    throw new Error(
      'Installed app source tree does not match the current application source tree.',
    );
  }

  const workflow = getWorkflowMetadata(
    env,
    env.GITHUB_SERVER_URL,
    env.GITHUB_REPOSITORY,
    env.GITHUB_RUN_ID,
    env.GITHUB_WORKFLOW,
  );
  if (
    workflow.mode === 'hosted' &&
    [workflow.eventName, workflow.runId, workflow.workflowName, workflow.workflowUrl].some(
      (value) => typeof value !== 'string' || value.length === 0,
    )
  ) {
    throw new Error('GitHub Actions run metadata is required for hosted UI evidence.');
  }
  const [installerSha256, installedExecutableSha256] = await Promise.all([
    hashFile(installerPath),
    hashFile(installedExecutablePath),
  ]);
  const evidence = {
    schemaVersion: desktopUiEvidenceSchemaVersion,
    result: 'passed',
    completedAt: new Date().toISOString(),
    source: {
      testedCheckoutSha: source.testedCheckoutSha,
      testedApplicationTreeSha256: source.testedApplicationTreeSha256,
      installerSourceCommit,
      installerApplicationTreeSha256,
    },
    artifact: { installerSha256, installedExecutableSha256 },
    execution: workflow,
    checks: desktopUiChecks,
    network: { method: 'webview-resource-timing', externalHttpOriginCount: 0 },
  };
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- writes evidence where the CI or owner command line asks.
  await mkdir(dirname(evidencePath), { recursive: true });
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- writes evidence where the CI or owner command line asks.
  await writeFile(evidencePath, `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
  return evidence;
}

export function getSourceMetadata(root) {
  const dirtyPaths = gitOutput(root, ['status', '--porcelain', '--untracked-files=normal']);
  return {
    testedCheckoutSha: gitOutput(root, ['rev-parse', 'HEAD']),
    testedApplicationTreeSha256: getApplicationSourceTreeSha256(root),
    clean: dirtyPaths.length === 0,
  };
}

export function projectRootFromModule(metaUrl) {
  return resolve(fileURLToPath(new URL('..', metaUrl)));
}
