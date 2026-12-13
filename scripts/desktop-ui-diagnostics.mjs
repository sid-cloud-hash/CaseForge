import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const maxDriverBytes = 16 * 1024;
const maxSnapshots = 32;
const knownDriverMessages = [
  ['ready', /listening|started successfully|server started/i],
  ['session-error', /session not created/i],
  ['devtools-port-missing', /DevToolsActivePort file doesn.t exist/i],
  ['driver-error', /\berror\b/i],
];

export function createDriverOutputCapture(limit = maxDriverBytes) {
  let bytes = 0;
  let truncated = false;
  let pending = '';
  const messages = new Set();
  function inspect(line) {
    for (const [label, pattern] of knownDriverMessages) {
      if (pattern.test(line)) messages.add(label);
    }
  }
  return {
    append(chunk) {
      const input = Buffer.from(chunk);
      const remaining = Math.max(0, limit - bytes);
      const accepted = input.subarray(0, remaining);
      bytes += accepted.length;
      if (accepted.length < input.length) truncated = true;
      const lines = (pending + accepted.toString('utf8')).split(/\r?\n/);
      pending = lines.pop().slice(-1024);
      for (const line of lines) inspect(line);
    },
    result() {
      inspect(pending);
      return { bytesCaptured: bytes, truncated, messages: [...messages].sort() };
    },
  };
}

export function normalizeProcessSnapshot(value) {
  if (!value || typeof value !== 'object' || value.status === 'unavailable') {
    return { status: 'unavailable' };
  }
  const count = (field) => (Number.isInteger(field) && field >= 0 ? field : null);
  const state = (field) => (field === true ? 'yes' : field === false ? 'no' : 'unknown');
  return {
    status: 'observed',
    applicationCount: count(value.applicationCount),
    matchingApplicationCount: count(value.matchingApplicationCount),
    webviewCount: count(value.webviewCount),
    edgeDriverCount: count(value.edgeDriverCount),
    debuggingPortArgument: state(value.debuggingPortArgument),
    profileArgument: state(value.profileArgument),
    devToolsActivePortFile: state(value.devToolsActivePortFile),
    debuggingPortListener: state(value.debuggingPortListener),
  };
}

const snapshotScript = String.raw`
$ErrorActionPreference = 'Stop'
$all = @(Get-CimInstance Win32_Process)
$rootPid = [int]$env:CASEFORGE_DIAGNOSTIC_ROOT_PID
if (-not @($all | Where-Object { [int]$_.ProcessId -eq $rootPid -and $_.Name -ieq 'tauri-driver.exe' }).Count) {
  @{ status = 'unavailable' } | ConvertTo-Json -Compress
  exit
}
$ids = [System.Collections.Generic.HashSet[int]]::new()
[void]$ids.Add($rootPid)
do {
  $previous = $ids.Count
  foreach ($p in $all) {
    if ($ids.Contains([int]$p.ParentProcessId)) { [void]$ids.Add([int]$p.ProcessId) }
  }
} while ($ids.Count -gt $previous)
$tree = @($all | Where-Object { $ids.Contains([int]$_.ProcessId) })
$apps = @($tree | Where-Object { $_.Name -ieq 'caseforge.exe' })
$views = @($tree | Where-Object { $_.Name -ieq 'msedgewebview2.exe' })
$drivers = @($tree | Where-Object { $_.Name -ieq 'msedgedriver.exe' })
$debug = $false
$profile = $false
$portFile = $null
$portListener = $null
foreach ($p in $views) {
  if ($p.CommandLine -match '(?:^|\s)--remote-debugging-port(?:=|\s)') { $debug = $true }
  if ($p.CommandLine -match '(?:^|\s)--user-data-dir=(?:"([^"]+)"|(\S+))') {
    $profile = $true
    $path = if ($Matches[1]) { $Matches[1] } else { $Matches[2] }
    $activePortPath = Join-Path $path 'DevToolsActivePort'
    if (Test-Path -LiteralPath $activePortPath -PathType Leaf) {
      $portFile = $true
      try {
        $port = 0
        $portText = Get-Content -LiteralPath $activePortPath -TotalCount 1
        if ([int]::TryParse($portText, [ref]$port) -and $port -ge 1 -and $port -le 65535) {
          $connections = @(& "$env:SystemRoot\System32\netstat.exe" -ano -p tcp)
          if ($LASTEXITCODE -ne 0) { throw 'netstat failed' }
          foreach ($line in $connections) {
            if ($line -match '^\s*TCP\s+\S+:(\d+)\s+\S+\s+LISTENING\s+(\d+)\s*$' -and
                [int]$Matches[1] -eq $port -and $ids.Contains([int]$Matches[2])) {
              $portListener = $true
            }
          }
        }
      } catch {
        $portListener = $null
      }
    }
    elseif ($null -eq $portFile) { $portFile = $false }
  }
}
@{
  applicationCount = $apps.Count
  matchingApplicationCount = @($apps | Where-Object { $_.ExecutablePath -ieq $env:CASEFORGE_DIAGNOSTIC_APP_PATH }).Count
  webviewCount = $views.Count
  edgeDriverCount = $drivers.Count
  debuggingPortArgument = if ($views.Count) { $debug } else { $null }
  profileArgument = if ($views.Count) { $profile } else { $null }
  devToolsActivePortFile = $portFile
  debuggingPortListener = $portListener
} | ConvertTo-Json -Compress
`;

export async function captureProcessSnapshot(rootPid, appPath) {
  if (!Number.isInteger(rootPid) || rootPid <= 0 || !appPath) {
    return normalizeProcessSnapshot(null);
  }
  try {
    const stdout = await new Promise((resolve, reject) => {
      execFile(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-EncodedCommand',
          Buffer.from(snapshotScript, 'utf16le').toString('base64'),
        ],
        {
          encoding: 'utf8',
          timeout: 3000,
          maxBuffer: 4096,
          windowsHide: true,
          env: {
            ...process.env,
            CASEFORGE_DIAGNOSTIC_ROOT_PID: String(rootPid),
            CASEFORGE_DIAGNOSTIC_APP_PATH: appPath,
          },
        },
        (error, output) => (error ? reject(error) : resolve(output)),
      );
    });
    return normalizeProcessSnapshot(JSON.parse(stdout));
  } catch {
    return normalizeProcessSnapshot(null);
  }
}

export async function hashExecutable(path) {
  return (
    createHash('sha256')
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- hashes the installed CaseForge binary path chosen by the smoke-test runner.
      .update(await readFile(path))
      .digest('hex')
  );
}

export function appendSnapshot(snapshots, snapshot) {
  if (snapshots.length >= maxSnapshots) return false;
  snapshots.push(snapshot);
  return true;
}
