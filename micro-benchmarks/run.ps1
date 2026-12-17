# Runs the benchmark pinned to the given logical processors. Child processes, including the browser, inherit the affinity.
# On hybrid CPUs use only the fast cores. Windows can otherwise move the browser to slow cores.
# usage: ./run.ps1 -Rounds 3 [-Builds mono-aot-12.2.2, ...]
param([long]$Affinity = 0xFFFF, [int]$Rounds = 3, [string]$Out = "$PSScriptRoot/results.json", [string[]]$Builds = @())
(Get-Process -Id $PID).ProcessorAffinity = [IntPtr]$Affinity
node "$PSScriptRoot/run.mjs" $Rounds $Out @($Builds -split ",")
