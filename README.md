# Avalonia ControlCatalog on .NET WebAssembly runtimes

Avalonia 12.2.2 ControlCatalog built with each .NET WebAssembly runtime, with build notes and benchmarks. Live site: https://control-catalog.vercel.app/

## Pages

- [Build list](index.html): opens each build, with a short benchmark table.
- [Benchmark results](benchmarks/index.html): runtime status, ControlCatalog startup, size and memory, and micro-benchmarks on two Avalonia versions.

## Builds

| Folder | Runtime | Status | Build notes |
|---|---|---|---|
| [coreclr-r2r](coreclr-r2r/) | CoreCLR ReadyToRun, .NET 12 | Official, default | [BUILD.md](coreclr-r2r/BUILD.md) |
| [nativeaot](nativeaot/) | NativeAOT, .NET 12 | Official, experimental | [BUILD.md](nativeaot/BUILD.md) |
| [nativeaot-llvm](nativeaot-llvm/) | NativeAOT-LLVM, .NET 10 | Deprecated | [BUILD.md](nativeaot-llvm/BUILD.md) |
| [netwasm](netwasm/) | NetWasm 0.17.1 | Third party | [BUILD.md](netwasm/BUILD.md) |
| [netwasm-fast](netwasm-fast/) | NetWasm 0.17.1 with NetWasmGC | Third party | [BUILD.md](netwasm-fast/BUILD.md) |
| [mono-aot](mono-aot/) | Mono AOT, .NET 11 | Official in .NET 11 | [BUILD.md](mono-aot/BUILD.md) |
| [mono-mt-aot](mono-mt-aot/) | Mono AOT, multithreaded, .NET 11 | Official in .NET 11 | [BUILD.md](mono-mt-aot/BUILD.md) |

[mono-mt](mono-mt/) is a multithreaded Mono interpreter build. It is not on the build list.

## Benchmarks

- [benchmarks](benchmarks/README.md): measures the published ControlCatalog builds from outside: first frame, download, memory and CPU. `report.mjs` generates the results page and the table in `index.html`.
- [micro-benchmarks](micro-benchmarks/README.md): 12 Avalonia scenarios ported from the macro-benchmarks `avalonia-bench` app, built for each runtime and for Avalonia 12.2.2 and 12.0.5.

## Hosting

[vercel.json](vercel.json) sets the cross-origin isolation headers that the multithreaded Mono build needs. Everything else is static files.
