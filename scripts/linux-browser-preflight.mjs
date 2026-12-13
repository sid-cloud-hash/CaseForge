import { execFile } from 'node:child_process';
import { access, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { chromium } from '@playwright/test';

const execFileAsync = promisify(execFile);
const require = createRequire(import.meta.url);
const HEADLESS_SHELL_SUFFIX_BY_ARCH = new Map([
  ['x64', 'linux64'],
  ['arm64', 'linux-arm64'],
]);

export function headlessShellPath(chromiumPath, revision, arch) {
  const suffix = HEADLESS_SHELL_SUFFIX_BY_ARCH.get(arch);
  if (!suffix || !/^\d+$/.test(revision)) {
    throw new Error(
      `Unsupported Chromium headless shell architecture or revision: ${arch}, ${revision}`,
    );
  }
  const cacheDirectory = dirname(dirname(dirname(chromiumPath)));
  return join(
    cacheDirectory,
    `chromium_headless_shell-${revision}`,
    `chrome-headless-shell-${suffix}`,
    'chrome-headless-shell',
  );
}

export async function preflightBrowser({ executable, checkAccess, checkLibraries, launch }) {
  await checkAccess(executable);
  const output = await checkLibraries(executable);
  const missing = output.split('\n').filter((line) => /\s=>\s+not found/.test(line));
  if (missing.length) {
    throw new Error(`Chromium shared libraries missing:\n${missing.join('\n')}`);
  }
  await launch(executable);
  return output;
}

async function main() {
  if (process.platform !== 'linux') throw new Error('Linux browser preflight requires Linux.');
  const packageDirectory = dirname(require.resolve('playwright-core/package.json'));
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- reads Playwright's own installed manifest.
  const browsers = JSON.parse(await readFile(join(packageDirectory, 'browsers.json'), 'utf8'));
  const shell = browsers.browsers.find((entry) => entry.name === 'chromium-headless-shell');
  if (!shell) throw new Error('Playwright does not define a Chromium headless shell.');
  const executable = headlessShellPath(chromium.executablePath(), shell.revision, process.arch);
  console.log(`Checking Chromium headless shell: ${executable}`);
  const libraries = await preflightBrowser({
    executable,
    checkAccess: access,
    checkLibraries: async (path) => {
      try {
        const { stdout, stderr } = await execFileAsync('ldd', [path], {
          timeout: 20_000,
          maxBuffer: 1024 * 1024,
        });
        return `${stdout}${stderr}`;
      } catch (error) {
        throw new Error(
          `ldd failed for Chromium: ${error.message}\n${error.stdout ?? ''}${error.stderr ?? ''}`,
          {
            cause: error,
          },
        );
      }
    },
    launch: async (path) => {
      const browser = await chromium.launch({ executablePath: path, timeout: 20_000 });
      try {
        const page = await browser.newPage();
        // Percent-encoded so the data URL is well formed: <title>CaseForge preflight</title>
        await page.goto('data:text/html,%3Ctitle%3ECaseForge%20preflight%3C%2Ftitle%3E', {
          timeout: 10_000,
        });
        if ((await page.title()) !== 'CaseForge preflight') {
          throw new Error('Chromium preflight page title did not match.');
        }
      } finally {
        await browser.close();
      }
    },
  });
  console.log(`Chromium shared libraries:\n${libraries}`);
  console.log('Chromium headless launch and local page passed.');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
