import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { Builder, By, Capabilities, until } from 'selenium-webdriver';
import { waitForDriver } from './desktop-ui-readiness.mjs';
import {
  isPathWithinDirectory,
  projectRootFromModule,
  writeDesktopUiEvidence,
} from './desktop-ui-evidence.mjs';
import {
  appendSnapshot,
  captureProcessSnapshot,
  createDriverOutputCapture,
  hashExecutable,
} from './desktop-ui-diagnostics.mjs';

const appBinaryPath = process.env.CASEFORGE_APP_BINARY;
const installDirectory = process.env.CASEFORGE_INSTALL_DIRECTORY;
const installerPath = process.env.CASEFORGE_INSTALLER_PATH;
const evidencePath = process.env.CASEFORGE_DESKTOP_UI_EVIDENCE_PATH;
const screenshotPath = process.env.CASEFORGE_DESKTOP_UI_SCREENSHOT;
const projectRoot = projectRootFromModule(import.meta.url);
const tauriDriverPath =
  process.env.TAURI_DRIVER_PATH ??
  resolve(
    homedir(),
    '.cargo',
    'bin',
    process.platform === 'win32' ? 'tauri-driver.exe' : 'tauri-driver',
  );
const webDriverEndpoint = 'http://127.0.0.1:4444/';
const findings =
  'The supplied records show the export job was still running at the last observation. Completion and egress are not established.';
const expectedDecisions = [
  ['CLM-01', 'Supported'],
  ['CLM-02', 'Contradicted'],
  ['CLM-03', 'Not established'],
  ['CLM-04', 'Not established'],
  ['CLM-05', 'Not established'],
];
const appOrigins = new Set(['http://tauri.localhost', 'https://tauri.localhost']);
let driver;
let tauriDriver;
let tauriDriverExit;
let tauriDriverError;
let uiSmokeStatus = 'not run';
let sessionStatus = 'not started';
let executableSha256 = null;
let sessionMonitor;
let snapshotInFlight;
let driverExitBeforeCleanup = null;
let snapshotsTruncated = false;
const snapshots = [];
const driverOutput = createDriverOutputCapture();

function recordProcessSnapshot() {
  if (snapshotInFlight) return;
  if (snapshots.length >= 32) {
    snapshotsTruncated = true;
    clearInterval(sessionMonitor);
    return;
  }
  snapshotInFlight = captureProcessSnapshot(tauriDriver?.pid, appBinaryPath).then((snapshot) => {
    appendSnapshot(snapshots, snapshot);
    snapshotInFlight = undefined;
  });
}

async function finishProcessSnapshot() {
  if (snapshotInFlight) await snapshotInFlight;
  recordProcessSnapshot();
  if (snapshotInFlight) await snapshotInFlight;
}

async function writeSessionDiagnostics() {
  const directory = join(projectRoot, 'artifacts', 'quality', 'desktop-ui-diagnostics');
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- fixed folder under the repository artifacts directory.
  await mkdir(directory, { recursive: true });
  const report = {
    schemaVersion: 1,
    executableSha256,
    sessionStatus,
    driverExitBeforeCleanup,
    driverExitAfterCleanup:
      tauriDriverExit && Number.isInteger(tauriDriverExit.code) ? tauriDriverExit.code : null,
    applicationExitCode: null,
    driverOutput: driverOutput.result(),
    processSnapshots: snapshots,
    snapshotLimitReached: snapshotsTruncated,
  };
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- random file name inside the fixed artifacts folder.
  await writeFile(join(directory, `${randomUUID()}.json`), `${JSON.stringify(report, null, 2)}\n`, {
    flag: 'wx',
  });
  console.log('Sanitized WebDriver session diagnostics written to artifacts/quality.');
}

async function findButtonContaining(text) {
  const buttons = await driver.findElements(By.css('button'));
  for (const button of buttons) {
    if ((await button.getText()).includes(text)) {
      return button;
    }
  }
  return undefined;
}

async function clickElement(element, description) {
  await driver.wait(until.elementIsVisible(element), 10_000);
  await driver.executeScript(
    (target) => target.scrollIntoView({ block: 'center', behavior: 'auto' }),
    element,
  );
  await driver.wait(
    () =>
      driver.executeScript((element) => {
        const bounds = element.getBoundingClientRect();
        return bounds.top >= 0 && bounds.bottom <= globalThis.innerHeight;
      }, element),
    5_000,
    `Timed out scrolling ${description} into view.`,
  );
  await element.click();
}

async function clickButtonContaining(text) {
  const button = await driver.wait(
    () => findButtonContaining(text),
    15_000,
    `Timed out waiting for a button containing "${text}".`,
  );
  await clickElement(button, `the "${text}" button`);
}

async function waitForBodyText(text) {
  await driver.wait(
    async () => (await driver.findElement(By.tagName('body')).getText()).includes(text),
    15_000,
    `Timed out waiting for page text "${text}".`,
  );
}

function checkDriverProcess() {
  if (tauriDriverError) {
    throw tauriDriverError;
  }
  if (tauriDriverExit) {
    throw new Error(
      `tauri-driver exited before becoming ready (code ${tauriDriverExit.code ?? 'unknown'}).`,
    );
  }
}

async function emitDesktopUiEvidence() {
  if (!evidencePath) return;
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- installer path is set by the CI workflow environment.
  if (!installerPath || !existsSync(installerPath)) {
    throw new Error('CASEFORGE_INSTALLER_PATH must identify the installer used for this UI smoke.');
  }
  await writeDesktopUiEvidence({
    evidencePath,
    installerPath,
    installedExecutablePath: appBinaryPath,
    installerSourceCommit: process.env.CASEFORGE_INSTALLER_SOURCE_COMMIT,
    installerApplicationTreeSha256: process.env.CASEFORGE_INSTALLER_APP_SOURCE_TREE_SHA256,
    root: projectRoot,
    env: process.env,
  });
}

function stopTauriDriverTree() {
  if (!tauriDriver || tauriDriver.exitCode !== null) {
    return;
  }

  const result = spawnSync('taskkill.exe', ['/PID', String(tauriDriver.pid), '/T', '/F'], {
    encoding: 'utf8',
    windowsHide: true,
  });
  if (result.error) {
    throw new Error(`Could not stop the tauri-driver process tree: ${result.error.message}`);
  }
  if (result.status !== 0 && tauriDriver.exitCode === null) {
    throw new Error(
      `Could not stop the tauri-driver process tree (taskkill exit ${result.status}): ${result.stderr}`,
    );
  }
}

let primaryError;
let cleanupError;

try {
  uiSmokeStatus = 'failure';
  if (process.platform !== 'win32') {
    throw new Error('The installed CaseForge desktop UI smoke is supported only on Windows.');
  }
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- binary path is set by the CI workflow environment.
  if (!appBinaryPath || !existsSync(appBinaryPath)) {
    throw new Error('CASEFORGE_APP_BINARY must point to the installed CaseForge executable.');
  }
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- install folder is set by the CI workflow environment.
  if (!installDirectory || !existsSync(installDirectory)) {
    throw new Error(
      'CASEFORGE_INSTALL_DIRECTORY must point to the fresh installer target directory.',
    );
  }
  if (!isPathWithinDirectory(appBinaryPath, installDirectory)) {
    throw new Error('CASEFORGE_APP_BINARY must be inside CASEFORGE_INSTALL_DIRECTORY.');
  }
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- driver path is set by the CI workflow environment or a fixed default.
  if (!existsSync(tauriDriverPath)) {
    throw new Error(
      `tauri-driver was not found at ${tauriDriverPath}; install the pinned Tauri WebDriver driver first.`,
    );
  }

  executableSha256 = await hashExecutable(appBinaryPath);
  tauriDriver = spawn(tauriDriverPath, [], {
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  tauriDriver.stdout.on('data', (chunk) => driverOutput.append(chunk));
  tauriDriver.stderr.on('data', (chunk) => driverOutput.append(chunk));
  tauriDriver.on('error', (error) => {
    tauriDriverError = error;
  });
  tauriDriver.on('exit', (code, signal) => {
    tauriDriverExit = { code, signal };
  });

  await waitForDriver({ endpoint: webDriverEndpoint, checkProcess: checkDriverProcess });

  const capabilities = new Capabilities();
  capabilities.setBrowserName('wry');
  capabilities.set('tauri:options', { application: resolve(appBinaryPath) });
  sessionStatus = 'creating';
  recordProcessSnapshot();
  sessionMonitor = setInterval(recordProcessSnapshot, 2000);
  driver = await new Builder()
    .withCapabilities(capabilities)
    .usingServer(webDriverEndpoint)
    .build();
  sessionStatus = 'created';
  clearInterval(sessionMonitor);
  await finishProcessSnapshot();
  await driver.manage().setTimeouts({ implicit: 0, pageLoad: 30_000, script: 10_000 });
  uiSmokeStatus = 'failure';

  await driver.wait(
    async () => (await driver.getTitle()).includes('CaseForge'),
    15_000,
    'Timed out waiting for the installed CaseForge window title.',
  );
  assert.match(await driver.getTitle(), /CaseForge/);
  await waitForBodyText("Don't accept the summary. Verify the evidence.");
  if (screenshotPath) {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- screenshot path is set by the CI workflow environment.
    await writeFile(screenshotPath, Buffer.from(await driver.takeScreenshot(), 'base64'));
  }

  await clickButtonContaining('Start the free case');
  await waitForBodyText('Suspicious sign-in, confident AI');
  await clickButtonContaining('Begin evidence review');

  const search = await driver.findElement(By.css('input[type="search"]'));
  assert.equal(await search.getAccessibleName(), 'Search evidence records');
  await search.sendKeys('JOB-7712');
  await waitForBodyText('EVT-1050');
  await waitForBodyText('EVT-1051');
  await clickButtonContaining('EVT-1051');
  await waitForBodyText('eventual outcome after the supplied observation window');
  await clickButtonContaining('Continue to claim audit');

  for (const [claimId, label] of expectedDecisions) {
    const group = await driver.findElement(
      By.css(`[role="group"][aria-label="Evidence classification for ${claimId}"]`),
    );
    const buttons = await group.findElements(By.css('button'));
    let matchingButton;
    for (const button of buttons) {
      if ((await button.getText()).startsWith(label)) {
        matchingButton = button;
        break;
      }
    }
    assert.ok(matchingButton, `Expected a "${label}" decision button for ${claimId}.`);
    await clickElement(matchingButton, `the "${label}" decision button for ${claimId}`);
  }

  await clickButtonContaining('Check my analysis');
  await waitForBodyText('Review the reasoning, not just the score.');
  await clickButtonContaining('Build your analyst report');

  const findingsInput = await driver.findElement(
    By.xpath("//label[.//span[normalize-space()='Findings and rationale']]//textarea"),
  );
  await findingsInput.sendKeys(findings);
  const preview = await driver.findElement(By.css('[aria-label="Report preview"]'));
  assert.ok(
    (await preview.getText()).includes(findings),
    'The report preview should show local notes.',
  );

  await driver.executeScript(() => {
    const capture = { blob: null, filename: null };
    Object.defineProperty(globalThis, '__caseForgeDownloadCapture', {
      configurable: true,
      value: capture,
    });

    const createObjectURL = globalThis.URL.createObjectURL.bind(globalThis.URL);
    globalThis.URL.createObjectURL = (blob) => {
      capture.blob = blob;
      return createObjectURL(blob);
    };

    const anchorPrototype = Object.getPrototypeOf(globalThis.document.createElement('a'));
    const anchorClick = anchorPrototype.click;
    anchorPrototype.click = function click() {
      if (capture.blob && this.download) {
        capture.filename = this.download;
      }
      return anchorClick.call(this);
    };
  });

  await clickButtonContaining('Download Markdown');
  await waitForBodyText('Markdown report downloaded.');
  const download = await driver.executeAsyncScript(function readDownloadedBlob(...scriptArguments) {
    // WebDriver passes the completion callback as the last argument.
    const callback = scriptArguments.at(-1);
    const capture = globalThis.__caseForgeDownloadCapture;
    if (!capture?.blob) {
      callback({ error: 'The report download did not create a Blob.' });
      return;
    }
    capture.blob
      .text()
      .then((text) => callback({ filename: capture.filename, text }))
      .catch((error) => callback({ error: String(error) }));
  });

  assert.ok(download && !download.error, download?.error ?? 'The report Blob was not captured.');
  assert.equal(download.filename, 'cf-001-analyst-report.md');
  assert.match(download.text, /Completion and egress are not established\./);
  assert.match(download.text, /Fictional, synthetic training data only/);

  const externalResources = await driver.executeScript(
    (allowedOrigins) => {
      const resources = [
        globalThis.location.href,
        ...globalThis.performance.getEntriesByType('resource').map((entry) => entry.name),
      ];
      return resources.filter((resource) => {
        const url = new URL(resource);
        return ['http:', 'https:'].includes(url.protocol) && !allowedOrigins.includes(url.origin);
      });
    },
    [...appOrigins],
  );
  assert.deepEqual(
    externalResources,
    [],
    'The WebView resource-timing entries should not include external HTTP(S) origins.',
  );

  uiSmokeStatus = 'passed';
  console.log(
    'Installed CaseForge UI smoke passed through Tauri WebDriver: Case 001, evidence search, claim feedback, report preview and Markdown export. WebView resource-timing entries contained no external HTTP(S) origins; OS-level network isolation was not tested.',
  );
} catch (error) {
  primaryError = error;
  if (sessionStatus === 'creating') {
    sessionStatus = 'failed';
    driverOutput.append(Buffer.from(String(error)));
    clearInterval(sessionMonitor);
    await finishProcessSnapshot();
  }
  if (driver && screenshotPath) {
    try {
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- screenshot path is set by the CI workflow environment.
      await writeFile(screenshotPath, Buffer.from(await driver.takeScreenshot(), 'base64'));
    } catch (screenshotError) {
      console.error(`Could not capture the failed UI state: ${String(screenshotError)}`);
    }
  }
} finally {
  clearInterval(sessionMonitor);
  driverExitBeforeCleanup =
    tauriDriverExit && Number.isInteger(tauriDriverExit.code) ? tauriDriverExit.code : null;
  if (driver) {
    try {
      await driver.quit();
    } catch (error) {
      cleanupError = error;
    }
  }
  try {
    stopTauriDriverTree();
  } catch (error) {
    cleanupError ??= error;
  }
  try {
    await writeSessionDiagnostics();
  } catch {
    console.error('Could not write sanitized desktop UI session diagnostics.');
    cleanupError ??= new Error('Could not write sanitized desktop UI session diagnostics.');
  }
  if (cleanupError) {
    if (primaryError) {
      console.error(`Desktop UI smoke cleanup also failed: ${String(cleanupError)}`);
    }
  }
}

if (primaryError) {
  throw primaryError;
}
if (cleanupError) {
  throw cleanupError;
}
if (uiSmokeStatus !== 'passed') {
  throw new Error('Installed UI evidence can only be emitted after every smoke assertion passes.');
}
await emitDesktopUiEvidence();
