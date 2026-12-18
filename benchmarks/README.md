# ControlCatalog benchmark

Measures the ControlCatalog builds in this repository from outside, without changes to the builds. The [results page](index.html) shows these results together with the [micro-benchmarks](../micro-benchmarks/README.md).

## What is measured

- **First frame**: time from navigation until a browser screencast frame shows the home screen. `uncached` uses a new browser profile. `cached` opens the same build again in that profile, after a restart.
- **Download**: Brotli bytes sent for the uncached visit. NetWasm's `.wasm.type-symbols` file is not counted.
- **JS heap**: used heap of the main thread after a garbage collection. Workers are not included, so the multithreaded build reports less than it uses.
- **WASM memory**: size of the WebAssembly memory after opening 10 catalog pages.
- **Navigation CPU**: CPU time of all renderer processes while a script opens 10 catalog pages one after another. The script has fixed waits, so it takes the same time in every build.
- **Idle CPU**: CPU use on the home screen without input, as a percentage of one core.

`server.mjs` imitates the production host: Brotli, ETag revalidation and cross-origin isolation headers. It limits all transfers to 100 Mbps and adds 20 ms per request.

## Run

Requires Node.js 22 or later, PowerShell 7 and Chromium or Chrome.

```powershell
npm install
$env:CHROME = 'C:\path\to\chrome.exe'
./run.ps1 -Rounds 5
node report.mjs
```

`run.ps1` pins the browser to logical processors 0 to 15. Change `-Affinity` to match the fast cores of your CPU. Without this, Windows sometimes moved the browser to slow cores and the results changed by about 60%.
