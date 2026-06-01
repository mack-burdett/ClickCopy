# Registers a Task Scheduler job: start ClickCopy at logon and after wake from sleep.
# Run once from PowerShell:
#   Set-ExecutionPolicy -Scope Process Bypass
#   .\scripts\register-wake-task.ps1

$ErrorActionPreference = 'Stop'

$TaskName = 'ClickCopy'
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$VbsPath = Join-Path $PSScriptRoot 'start-hidden.vbs'

if (-not (Test-Path $VbsPath)) {
  throw "Missing launcher: $VbsPath"
}

$ElectronPath = Join-Path $ProjectRoot 'node_modules\electron\dist\electron.exe'
if (-not (Test-Path $ElectronPath)) {
  throw "Electron not installed. Run npm install in $ProjectRoot"
}

Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue

$Action = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument "`"$VbsPath`""

$LogonTrigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$LogonTrigger.Delay = 'PT15S'

$CIMTriggerClass = Get-CimClass -ClassName MSFT_TaskEventTrigger -Namespace Root/Microsoft/Windows/TaskScheduler
$WakeTrigger = New-CimInstance -CimClass $CIMTriggerClass -ClientOnly
$WakeTrigger.Enabled = $true
$WakeTrigger.Delay = 'PT10S'
$WakeTrigger.Subscription = @"
<QueryList>
  <Query Id="0" Path="System">
    <Select Path="System">*[System[Provider[@Name='Microsoft-Windows-Power-Troubleshooter'] and EventID=1]]</Select>
  </Query>
</QueryList>
"@

$Settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -StartWhenAvailable `
  -ExecutionTimeLimit ([TimeSpan]::Zero) `
  -MultipleInstances IgnoreNew `
  -RestartCount 0

$Principal = New-ScheduledTaskPrincipal `
  -UserId $env:USERNAME `
  -LogonType Interactive `
  -RunLevel Limited

Register-ScheduledTask `
  -TaskName $TaskName `
  -Action $Action `
  -Trigger @($LogonTrigger, $WakeTrigger) `
  -Settings $Settings `
  -Principal $Principal `
  -Description 'Start ClickCopy silently at logon and when resuming from sleep.' | Out-Null

$task = Get-ScheduledTask -TaskName $TaskName
$task.Settings.Hidden = $true
$task | Set-ScheduledTask | Out-Null

Write-Host "Registered scheduled task: $TaskName"
Write-Host "  Triggers: 15s after logon, 10s after wake from sleep"
Write-Host "  Launcher: $VbsPath (no console window)"
Write-Host ""
Write-Host "Test now:  Start-ScheduledTask -TaskName $TaskName"
Write-Host "Remove:    Unregister-ScheduledTask -TaskName $TaskName -Confirm:`$false"
