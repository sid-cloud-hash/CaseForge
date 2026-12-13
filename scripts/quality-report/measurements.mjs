import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, readdir, stat } from 'node:fs/promises';
import { basename, extname, join, relative, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { errorText } from './commands.mjs';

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

export function gitValue(root, args) {
  try {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
}

export function gitCommitParents(root, commitSha) {
  const commitObject = gitValue(root, ['cat-file', '-p', commitSha]);
  return (
    commitObject
      ?.split(/\r?\n/)
      .flatMap((line) => line.match(/^parent ([a-f0-9]{40})$/)?.[1] ?? []) ?? []
  );
}

export function githubRunUrl(env) {
  if (!env.GITHUB_SERVER_URL || !env.GITHUB_REPOSITORY || !env.GITHUB_RUN_ID) {
    return null;
  }
  return `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`;
}

export async function readJsonReport(path, parser) {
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
