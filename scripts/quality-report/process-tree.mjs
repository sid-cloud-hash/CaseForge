import { spawn } from 'node:child_process';
import { errorText } from './commands.mjs';
import {
  processTreeTerminationTimeoutMs,
  windowsProcessTreeVerificationIntervalMs,
} from './constants.mjs';

export function terminateProcessTree(child, platform) {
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

export function windowsProcessIdentityKey(identity) {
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

export async function probeWindowsDescendantProcesses(rootPid) {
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

export async function collectAliveWindowsProcessIdentities(identities) {
  const alive = [];
  for (const identity of identities) {
    if (await isWindowsProcessIdentityAlive(identity)) {
      alive.push(identity);
    }
  }
  return alive;
}

export async function terminateWindowsDescendantProcesses(descendants) {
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
