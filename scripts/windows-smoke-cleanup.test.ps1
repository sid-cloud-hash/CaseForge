$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/windows-smoke-cleanup.ps1"

function New-FakeProcess([string]$Mode) {
  $result = [pscustomobject]@{
    Mode = $Mode
    HasExited = $false
    Calls = 0
  }
  $result | Add-Member ScriptMethod Refresh {}
  $result | Add-Member ScriptMethod Kill {
    $this.Calls++
    if ($this.Mode -eq 'exits-during-stop') {
      $this.HasExited = $true
      throw 'process disappeared'
    }
    throw 'unable to stop'
  }
  return $result
}

$gone = New-FakeProcess 'already-exited'
$gone.HasExited = $true
Stop-CaseForgeTrackedProcess $gone
if ($gone.Calls -ne 0) { throw 'Attempted to stop an already-exited process' }

$earlyExit = New-FakeProcess 'exits-during-stop'
Stop-CaseForgeTrackedProcess $earlyExit
if (-not $earlyExit.HasExited -or $earlyExit.Calls -ne 1) { throw 'Did not exercise the exit race' }

$survivor = New-FakeProcess 'still-live'
try {
  Stop-CaseForgeTrackedProcess $survivor
  throw 'Cleanup incorrectly passed after a live-process stop error'
}
catch {
  if ($_.Exception.Message -notmatch 'unable to stop') { throw }
}

# Exercise the real termination path without launching an installed app.
$powerShell = (Get-Process -Id $PID -ErrorAction Stop).Path
$sleeper = Start-Process -FilePath $powerShell -ArgumentList '-NoProfile', '-Command', 'Start-Sleep 60' -PassThru
try {
  Stop-CaseForgeTrackedProcess $sleeper
  if (-not $sleeper.WaitForExit(10000)) { throw 'Fixture process did not exit' }
}
finally {
  if (-not $sleeper.HasExited) { $sleeper.Kill() }
  $sleeper.Dispose()
}

# Test exact lifecycle matching with a deterministic replacement PID.
$script:replacementTime = [DateTime]::UtcNow
function Get-Process {
  param([int]$Id)
  [pscustomobject]@{ Id = $Id; SafeHandle = 'fixture' }
}
function Get-CimInstance {
  param([string]$ClassName, [string]$Filter)
  [pscustomobject]@{ ProcessId = 4242; CreationDate = $script:replacementTime }
}

$previous = [pscustomobject]@{ ProcessId = 4242; CreationDate = $script:replacementTime.AddSeconds(-1) }
if ($null -ne (Get-CaseForgeTrackedChild $previous)) { throw 'Returned an unrelated replacement process' }
$tracked = [pscustomobject]@{ ProcessId = 4242; CreationDate = $script:replacementTime }
if ((Get-CaseForgeTrackedChild $tracked).Id -ne 4242) { throw 'Did not return the matching child' }

# A new child of a reused root PID must never be acquired or stopped.
$script:rootExit = [DateTime]::UtcNow
$exitedRoot = New-FakeProcess 'already-exited'
$exitedRoot | Add-Member NoteProperty Id 100
$exitedRoot | Add-Member NoteProperty StartTime ($script:rootExit.AddSeconds(-5))
$exitedRoot | Add-Member NoteProperty ExitTime $script:rootExit
$exitedRoot | Add-Member ScriptMethod WaitForExit { return $true }
$exitedRoot.HasExited = $true
function Get-CimInstance {
  [CmdletBinding()]
  param([string]$ClassName, [string]$Filter)
  if ($Filter) { throw 'Cleanup looked up a child belonging to the replacement root' }
  [pscustomobject]@{ ProcessId = 100; ParentProcessId = 30; CreationDate = $script:rootExit.AddSeconds(1) }
  [pscustomobject]@{ ProcessId = 200; ParentProcessId = 100; CreationDate = $script:rootExit.AddSeconds(2) }
}
Stop-CaseForgeStartupTree $exitedRoot

Write-Output 'Passed cleanup fixtures for natural exit, live failure/termination, and child/root PID reuse.'
