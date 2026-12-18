# ControlCatalog 12.2.2 with NativeAOT-LLVM on .NET 10

A Release build of ControlCatalog compiled to one WebAssembly module with [NativeAOT-LLVM](https://github.com/dotnet/runtimelab/tree/feature/NativeAOT-LLVM), built on Windows on December 17, 2026. NativeAOT-LLVM is an experimental compiler from dotnet/runtimelab, now deprecated. It is not the NativeAOT browser target of .NET 12 used in [nativeaot](../nativeaot/BUILD.md).

WebGL2 and Software2D both work. No C# source changes were needed.

## Source and toolchain

- [Avalonia](https://github.com/AvaloniaUI/Avalonia/tree/544998eebf83ef4682b3201b40118a5554f9a69d) tag `12.2.2`, commit `544998eebf83ef4682b3201b40118a5554f9a69d`. Same sample sources as the other December builds.
- Windows 11 x64, .NET SDK `10.0.405`. No workload is used.
- `Microsoft.DotNet.ILCompiler.LLVM` `10.0.0-rc.1.26357.1` from the [dotnet-experimental](https://pkgs.dev.azure.com/dnceng/public/_packaging/dotnet-experimental/nuget/v3/index.json) feed, built from runtimelab commit [9954350a58](https://github.com/dotnet/runtimelab/commit/9954350a58ede8b8eaaeb24112ca4f1e78cc527c). This was the newest package on the feed.
- Emscripten 3.1.56, the version NativeAOT-LLVM is tested with.
- Avalonia packages 12.2.2, SkiaSharp 4.159.0 and HarfBuzzSharp 15.0.0.100 with their `3.1.56/st,simd` native archives. `Avalonia.Browser` is compiled from source.
- Release, single-threaded, invariant globalization, 128 MiB initial memory.

## Install Emscripten

```bash
git clone https://github.com/emscripten-core/emsdk.git
cd emsdk
git checkout ca7b40ae222a2d8763b6ac845388744b0e57cfb7
./emsdk install 3.1.56
./emsdk activate 3.1.56
```

Set the `EMSDK` environment variable to this directory.

## Prepare the sources

[build-files](build-files/) holds every file that differs from the Avalonia tag, except two small project edits in step 1. Extract the tag into a new directory.

```bash
mkdir catalog
git archive 12.2.2 samples/ControlCatalog samples/ControlCatalog.Browser samples/MiniMvvm src/Avalonia.Base/Reactive build/Assets build/avalonia.snk src/Browser/Avalonia.Browser src/Shared/RawEventGrouping.cs src/Avalonia.Controls/Platform | tar -x -C catalog
cd catalog
```

1. Edit `ControlCatalog.csproj` and `MiniMvvm.csproj` as described in the [Mono AOT notes](../mono-aot/BUILD.md#prepare-the-sample). Both projects target net10.0 here.
2. Copy `Directory.Build.props`, `Directory.Build.targets`, `nuget.config` and `global.json` to the root.
3. Replace `samples/ControlCatalog.Browser/ControlCatalog.Browser.csproj` with [this project](build-files/ControlCatalog.Browser.csproj).
4. Replace `src/Browser/Avalonia.Browser/Avalonia.Browser.csproj` with [this project](build-files/Avalonia.Browser.csproj).

## Compatibility changes

All changes are in the project files.

- **JS interop:** NativeAOT-LLVM needs `[JSExport]` code produced by its own source generator. With the Avalonia.Browser package, startup stopped with "Missing wasm export `_Avalonia_Browser__GeneratedInitializer__Register_`". The replacement project compiles the unmodified Avalonia.Browser sources with that generator. The app project lists the assembly in `UnmanagedEntryPointsAssembly`.
- **Native libraries:** the SkiaSharp and HarfBuzzSharp packages add their archives only to `Microsoft.NET.Sdk.WebAssembly` projects. This project uses `Microsoft.NET.Sdk`, so it lists them as `NativeLibrary` and `DirectPInvoke` items.
- **Linking:** Skia's archive needs `-fwasm-exceptions -sSUPPORT_LONGJMP=wasm`. Without them the link fails on `__c_longjmp`. The WebGL flags and the exported `GL` object are what Avalonia.Browser's own targets normally add.
- **Optimization:** the compiler package links with `-O1` by default. `-O3` in `EmccFlags` reduced the module from 68.7 MB to 62.4 MB.

## Publish and package

```bash
cd samples/ControlCatalog.Browser
dotnet publish --disable-build-servers -c Release
```

Publishing took about 3 minutes, or 40 seconds with the default `-O1` link.

1. Copy `dotnet.js`, `dotnet.native.js`, `dotnet.native.wasm`, `dotnet.runtime.js` and `dotnet.diagnostics.js` from `bin/Release/net10.0/browser-wasm/publish` to `_framework/`.
2. Copy `avalonia.js` and `storage.js` from the static web assets of the Avalonia.Browser 12.2.2 package to `_content/Avalonia.Browser/`, and `avalonia-sw.js` to the site root.
3. Copy `app.css`, `embed.js` and `favicon.ico` from the sample's `wwwroot`. Use [index.html](index.html) and [main.js](main.js) from this folder.

The module is 62.4 MB (33.7 MB with gzip). SHA-256 of `dotnet.native.wasm`:

```text
7f4b07b68049ae99b981b8a541ed97adc0b35e6f351aa4aac6f62f371b557c9e
```

## Checks

Tested in headless Chromium on Windows with an RTX 4090, served from a subdirectory with the headers from `vercel.json`.

- WebGL2 and Software2D both render the home screen with the requested canvas context.
- The ComboBox, Label and Carousel pages open without exceptions, including key presses on Label and an open drop-down on Carousel.
- The [benchmark](../benchmarks/README.md) opened 10 catalog pages in each of 5 visits. One visit stopped, see the known issue below.
- Other pages and other browsers were not tested.

## Known issue: intermittent crash in SkiaSharp

In the [micro-benchmarks](../micro-benchmarks/README.md) with the same compiler, the app sometimes ended with `LockRecursionException: Recursive write lock acquisitions not allowed in this mode`. The exception comes from `SKNativeObject.Dispose`, which takes SkiaSharp's handle lock while it is already held. The likely cause is that the single-threaded runtime runs finalizers during a garbage collection, in the middle of another SkiaSharp call. ControlCatalog also stopped with exit code 1 in 1 of 15 scripted page walks across all test sessions. The exception text was not captured there, so the cause is probably but not certainly the same. Reload the page to continue.
