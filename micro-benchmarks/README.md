# Avalonia micro-benchmarks

Compares Avalonia UI work on seven .NET WebAssembly runtimes and two Avalonia versions. NetWasm runs in two configurations. See the [results page](../benchmarks/index.html).

The 12 scenarios come from the `avalonia-bench` app in the macro-benchmarks project, which tracks daily .NET builds. Its code is under the [MIT license](LICENSE). This port runs once and keeps only the app, the scenarios and a small runner.

## Scenarios

| Scenario | Unit | Work |
|---|---|---|
| `virtualized-scroll` | steps/s | Scroll 10,000 virtualized items by about 7 rows, with layout |
| `control-templates` | controls/s | Create, style, template, lay out and remove buttons |
| `text-layout` | layouts/s | Shape and wrap sentences with HarfBuzz |
| `skia-drawing` | shapes/s | Draw paths, gradients and dashes into a CPU bitmap |
| `fps-layout-resize` | frames/s | Resize 1,200 borders every frame |
| `fps-render-transforms` | frames/s | Run 3,000 keyframe animations on 1,500 borders |
| `property-set-get` | operations/s | Set, clear and read styled and direct properties |
| `property-inheritance` | changes/s | Change an inherited property above 2,100 controls |
| `styles-class-toggle` | changes/s | Toggle a class under 160 global style rules |
| `styles-attach` | controls/s | Attach and detach styled subtrees |
| `hit-test` | tests/s | `InputHitTest` over 2,000 overlapping borders |
| `dispatcher-post` | jobs/s | Post and drain dispatcher jobs at mixed priorities |

Higher is better for all of them. The frame rate is not limited by the display.

## Changes to the original app

- `property-set-get` disposes the previous style-priority value before it sets a new one. The original kept every value, so each iteration was slower than the last and fast runtimes looked slower the longer they ran.
- Async calls store their result for JavaScript to poll, instead of returning a `Task`. All runtimes then use the same simple interop.
- The app accepts only WebGL2. It does not fall back to software rendering.
- Startup metrics are removed. The [ControlCatalog benchmark](../benchmarks/README.md) covers startup.

## Runtimes

| Variant | Project | Toolchain |
|---|---|---|
| `coreclr-r2r`, `coreclr-interpreter` | [webassembly](webassembly/) | .NET SDK 12.0.100-alpha.1.26616.117 with `wasm-tools` |
| `mono-aot`, `mono-interpreter` | [webassembly](webassembly/) | .NET SDK 11.0.101 with `wasm-tools` |
| `nativeaot` | [nativeaot](nativeaot/) | .NET SDK 12.0.100-alpha.1.26616.117 with a patched package cache |
| `nativeaot-llvm` | [nativeaot-llvm](nativeaot-llvm/) | .NET SDK 10.0.405, ILCompiler.LLVM 10.0.0-rc.1.26357.1, Emscripten 3.1.56 |
| `netwasm`, `netwasm-fast` | [netwasm](netwasm/) | .NET SDK 11.0.101, NetWasm.Sdk 0.17.1 |

All builds are Release and single-threaded, with invariant globalization and 128 MiB of initial memory. They use SkiaSharp 4.159.0 and HarfBuzzSharp 15.0.0.100 for both Avalonia versions, with the single-threaded SIMD archives where the toolchain selects one. Each runtime uses its default optimization level, except NetWasm. `netwasm` uses `O2`, because its default `Oz` optimizes for size. `netwasm-fast` uses the fastest settings found: `O3`, the NetWasmGC collector and `NetWasmOptimizerLowMemoryUnused`, with constant argument propagation turned off because it fails with NW1011 on Avalonia at `O3`. NetWasm's default collector, Compact, is built for small size.

## Build

The commands run in Git Bash on Windows. Use a separate `NUGET_PACKAGES` directory for `nativeaot`, because its preparation step changes packages in place.

```bash
# Mono and CoreCLR: select the SDK with the dotnet executable you use.
dotnet publish webassembly/AvaloniaBench.csproj -c Release -p:Variant=mono-aot -p:AvaloniaVersion=12.2.2

# NativeAOT-LLVM and NetWasm compile Avalonia.Browser from source.
bash avalonia-browser/prepare.sh <avalonia clone> 12.2.2
dotnet publish nativeaot-llvm/AvaloniaBench.csproj -c Release -p:Variant=nativeaot-llvm -p:AvaloniaVersion=12.2.2
dotnet publish netwasm/AvaloniaBench.csproj -c Release -p:Variant=netwasm -p:AvaloniaVersion=12.2.2
dotnet publish netwasm/AvaloniaBench.csproj -c Release -p:Variant=netwasm-fast -p:AvaloniaVersion=12.2.2

# .NET 12 NativeAOT: restore, patch the package cache, publish.
dotnet restore nativeaot/AvaloniaBench.csproj -p:Variant=nativeaot
bash nativeaot/prepare.sh <dotnet/runtime clone> "$NUGET_PACKAGES" <.NET 12 SDK directory>
dotnet publish nativeaot/AvaloniaBench.csproj -c Release -p:Variant=nativeaot -p:AvaloniaVersion=12.2.2 -p:EmscriptenUpstreamEmscriptenPath=<SDK packs>/Microsoft.NET.Runtime.Emscripten.6.0.2.Sdk.win-x64/<version>/tools/emscripten/

node assemble.mjs mono-aot 12.2.2
```

- Run each publish from its project directory, so that its `global.json` applies.
- `nativeaot-llvm` needs the `EMSDK` environment of an Emscripten 3.1.56 SDK.
- `netwasm` needs `avalonia.js` and `storage.js` from the Avalonia.Browser package in `netwasm/host/<version>/`. The WebGL bridge is explained in the [NetWasm build notes](../netwasm/BUILD.md#webgl-bridge).

## Run

```powershell
npm install
$env:CHROME = 'C:\path\to\chrome.exe'
./run.ps1 -Rounds 3
```

Each round opens every build in a new browser and takes 5 samples of 1 second per scenario (2 seconds for frame scenarios) after one warm-up sample. `virtualized-scroll`, `control-templates` and `styles-attach` allocate a lot, so garbage collection changes their speed from second to second. They use 10 warm-up samples and 20 measured samples. The results page shows the mean of the samples, then the median of the rounds. `SCENARIOS`, `SAMPLES` and `SAMPLE_MS` change this. The `netwasm-fast` rounds ran in a later session on the same day. The results page describes the effect. You can also open a build and call `await avaloniaBench.run('hit-test')` in the console.
