# Runs the benchmark pinned to the given logical processors. Child processes, including the browser, inherit the affinity.
# On hybrid CPUs use only the fast cores. Windows can otherwise move the browser to slow cores, which changes results by about 60%.
# usage: ./run.ps1 -Affinity 0xFFFF -Rounds 5
param([long]$Affinity = 0xFFFF, [int]$Rounds = 5, [int]$Port = 8125, [string]$Out = "$PSScriptRoot/results.json",
  [string[]]$Builds = @('coreclr-r2r', 'nativeaot', 'nativeaot-llvm', 'netwasm', 'mono-aot', 'mono-mt-aot'))
$ready = New-TemporaryFile
$server = Start-Process node -ArgumentList "`"$PSScriptRoot/server.mjs`"", "`"$PSScriptRoot/..`"", $Port, 100, 20 -PassThru -NoNewWindow -RedirectStandardOutput $ready
try {
  while (-not (Get-Content $ready)) { Start-Sleep 1 }
  (Get-Process -Id $PID).ProcessorAffinity = [IntPtr]$Affinity
  node "$PSScriptRoot/bench.mjs" "http://127.0.0.1:$Port" $Rounds $Out @($Builds -split ",")
} finally {
  Stop-Process -Id $server.Id
  Remove-Item $ready -ErrorAction SilentlyContinue
}
