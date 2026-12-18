# ControlCatalog 12.2.2 with NetWasm 0.17.1 and NetWasmGC

The same build as [netwasm](../netwasm/BUILD.md), with one setting changed: the garbage collector. Built on Windows on December 17, 2026. Sources, patches, the WebGL bridge and the open issues are the same as in those notes.

## What is different

```bash
cd samples/ControlCatalog.Browser
dotnet publish --disable-build-servers -c Release -p:NetWasmGarbageCollector=NetWasm
```

- `NetWasmGarbageCollector=NetWasm` selects NetWasmGC. The default collector, Compact, is built for small size. NetWasm's [collector notes](https://github.com/zion-sati/NetWasm/blob/v0.17.1/docs/runtime-garbage-collection.md) call NetWasmGC the performance-oriented choice, and NetWasm's own benchmarks use it.
- `NetWasmOptimization` stays `Oz`, as in the default build.

The module is 80.9 MB (33.3 MB with gzip). SHA-256 of `ControlCatalog.Browser.wasm`:

```text
04d83b767f5d5ff6b999695f2b1c4d19ff4aa298f0fa3a769dd74df7c791043c
```

## Settings that did not work

The micro-benchmarks are fastest with `O3`, NetWasmGC and `NetWasmOptimizerLowMemoryUnused=true`. ControlCatalog does not run with the faster optimization levels:

- At `O2` and `O3` the app stops before the home screen: "A call reached an object, delegate or function pointer whose type does not match the type the program declared for it". `Oz` with the same collector starts normally, so the optimization level triggers it. The default collector was not tried at `O2` or `O3`. The `O2` build with the `O3` optimizations added fails the same way. The exact optimization was not isolated.
- At `O3`, the compiler stops with NW1011 in `StyledPropertyMetadata<double>` unless `NetWasmManagedConstantArgumentPropagation=Disabled` is set. NetWasm reports NW1011 as a compiler defect.
- At `O3`, `wasm-opt` took 72 minutes on the 170 MB module. The module grew to 141 MB, against 80.9 MB at `Oz`.

## Checks

Tested in headless Chromium on Windows with an RTX 4090. The app starts with WebGL2. The [benchmark](../benchmarks/README.md) opened 10 catalog pages in each of 5 visits without errors. Other pages were not tested separately.
