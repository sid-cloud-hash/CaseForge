# Called by the Windows installer workflow. No process lookup runs on import.
function Stop-CaseForgeTrackedProcess {
  [CmdletBinding(SupportsShouldProcess)]
  param($Process)

  $Process.Refresh()
  if ($Process.HasExited) {
    return
  }
  # Honours -WhatIf; without it, ShouldProcess returns true and the process is stopped.
  if (-not $PSCmdlet.ShouldProcess("process $($Process.Id)", 'Stop')) {
    return
  }
  try {
    $Process.Kill()
  }
  catch {
    # Check the same process object, not whoever now owns its numeric PID.
    $stopError = $_
    $Process.Refresh()
    if (-not $Process.HasExited) {
      throw $stopError
    }
  }
}

function Get-CaseForgeTrackedChild($Child) {
  $processId = [int]$Child.ProcessId
  $lookupError = $null
  try {
    $candidate = Get-Process -Id $processId -ErrorAction Stop
    # Bind the process handle before checking the current CIM identity.
    $null = $candidate.SafeHandle
  }
  catch {
    $lookupError = $_
  }

  $current = Get-CimInstance Win32_Process -Filter "ProcessId = $processId" -ErrorAction Stop
  if (-not $current -or $current.CreationDate -ne $Child.CreationDate) {
    return
  }
  if ($lookupError) {
    throw $lookupError
  }
  return $candidate
}

function Stop-CaseForgeStartupTree {
  [CmdletBinding(SupportsShouldProcess)]
  param($ApplicationProcess)

  $applicationProcessId = $ApplicationProcess.Id
  if (-not $PSCmdlet.ShouldProcess("CaseForge startup process tree rooted at $applicationProcessId", 'Stop')) {
    return
  }
  $snapshot = @(Get-CimInstance Win32_Process -ErrorAction Stop)
  $tracked = @{}
  # Seed the tree with the launched root itself, not a replacement with the same PID.
  $rootStart = $ApplicationProcess.StartTime
  $ApplicationProcess.Refresh()
  # If the original root has exited, later direct children of a reused PID cannot be ours.
  $rootExit = if ($ApplicationProcess.HasExited) { $ApplicationProcess.ExitTime } else { $null }
  $tracked[$applicationProcessId] = $null
  do {
    $added = $false
    foreach ($entry in $snapshot) {
      $processId = [int]$entry.ProcessId
      $parentId = [int]$entry.ParentProcessId
      if ($tracked.ContainsKey($parentId) -and -not $tracked.ContainsKey($processId)) {
        $minimumStart = if ($parentId -eq $applicationProcessId) { $rootStart } else { $tracked[$parentId].CreationDate }
        # CIM time is rounded to microseconds; reject older processes whose parent PID was reused.
        $afterOriginalRootExit = $parentId -eq $applicationProcessId -and
          $null -ne $rootExit -and $entry.CreationDate -ge $rootExit
        if ($entry.CreationDate -ge $minimumStart.AddTicks(-9) -and -not $afterOriginalRootExit) {
          $tracked[$processId] = $entry
          $added = $true
        }
      }
    }
  } while ($added)

  $errors = [System.Collections.Generic.List[string]]::new()
  foreach ($child in @($tracked.Values | Where-Object { $_ })) {
    try {
      $process = Get-CaseForgeTrackedChild $child
      if ($process) {
        Stop-CaseForgeTrackedProcess $process
      }
    }
    catch {
      $errors.Add("Child $($child.ProcessId): $($_.Exception.Message)")
    }
  }
  try {
    Stop-CaseForgeTrackedProcess $ApplicationProcess
    if (-not $ApplicationProcess.WaitForExit(10000)) {
      throw "Could not terminate the startup smoke process."
    }
  }
  catch {
    $errors.Add("Application: $($_.Exception.Message)")
  }

  $deadline = [DateTime]::UtcNow.AddSeconds(10)
  do {
    $remaining = @(
      Get-CimInstance Win32_Process -ErrorAction Stop | Where-Object {
        $target = $tracked[[int]$_.ProcessId]
        $target -and $target.CreationDate -eq $_.CreationDate
      }
    )
    if ($remaining.Count -gt 0) {
      Start-Sleep -Milliseconds 250
    }
  } while ($remaining.Count -gt 0 -and [DateTime]::UtcNow -lt $deadline)
  if ($remaining.Count -gt 0) {
    $ids = ($remaining | ForEach-Object ProcessId) -join ", "
    $errors.Add("Startup smoke left application/WebView2 processes alive: $ids")
  }
  if ($errors.Count -gt 0) {
    throw ($errors -join "; ")
  }
}
