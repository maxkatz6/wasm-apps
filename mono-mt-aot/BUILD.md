# ControlCatalog 12.2.2 • .NET 11 Mono MT AOT

[Open this build](./)

The Mono AOT compiler processed 47 inputs including ControlCatalog.dll. Both the runtime and the SkiaSharp and HarfBuzzSharp archives use multithreading.

SHA-256 `c498340f63f71f7950221b7a84331f007af63db9ead99bcdaa2470601933e964`

## Source and toolchain

- [Avalonia 12.2.2](https://github.com/AvaloniaUI/Avalonia/tree/544998eebf83ef4682b3201b40118a5554f9a69d/samples/ControlCatalog) at `544998eebf83ef4682b3201b40118a5554f9a69d`. All builds on this site use identical sample C#, XAML and AXAML sources.
- Linux x64, .NET SDK `11.0.101`, runtime `11.0.1`, matching `wasm-tools` workload and Emscripten 6.0.2 workload packs.
- Avalonia packages 12.2.2, SkiaSharp 4.159.0 and HarfBuzzSharp 15.0.0.100, including the matching WebAssembly native assets.
- Release, multithreaded, invariant globalization, 128 MiB initial WebAssembly memory.

## Prepare the sample

Use the SDK above in an isolated environment. From a local Avalonia clone, extract the tag into a new directory so the repository's own build imports do not apply.

```bash
dotnet workload install wasm-tools --skip-manifest-update
mkdir catalog
git archive 12.2.2 samples/ControlCatalog samples/ControlCatalog.Browser samples/MiniMvvm src/Avalonia.Base/Reactive build/Assets build/avalonia.snk | tar -x -C catalog
cd catalog
```

In `samples/ControlCatalog/ControlCatalog.csproj`, remove the two repository build imports. Keep the resource declarations and MiniMvvm project reference. Replace the other project references with version 12.2.2 package references for Avalonia, Avalonia.Controls.ColorPicker, Avalonia.Themes.Simple, Avalonia.Themes.Fluent, Avalonia.Themes.Fluent2, Avalonia.Fonts.Inter and Avalonia.Skia. In MiniMvvm replace the Avalonia.Base project reference with the Avalonia 12.2.2 package and keep the linked Reactive sources.

The sample uses internal Avalonia APIs. These two files in the extracted root enable public signing and compile against the implementation assemblies shipped in the package.

**Directory.Build.props**

```xml
<Project>
  <PropertyGroup>
    <SignAssembly>true</SignAssembly>
    <PublicSign>true</PublicSign>
    <AssemblyOriginatorKeyFile>$(MSBuildThisFileDirectory)build/avalonia.snk</AssemblyOriginatorKeyFile>
    <Nullable>enable</Nullable>
    <AvsCurrentTargetFramework>net11.0</AvsCurrentTargetFramework>
    <SharedAssetsPath>$(MSBuildThisFileDirectory)build/Assets</SharedAssetsPath>
    <NuGetAudit>false</NuGetAudit>
    <LangVersion>preview</LangVersion>
  </PropertyGroup>
</Project>
```

**Directory.Build.targets**

```xml
<Project>
  <Target Name="UseAvaloniaImplementation" BeforeTargets="CoreCompile">
    <ItemGroup>
      <ReferencePathWithRefAssemblies Remove="$(NuGetPackageRoot)avalonia/12.2.2/ref/net10.0/*.dll" />
      <ReferencePathWithRefAssemblies Include="$(NuGetPackageRoot)avalonia/12.2.2/lib/net10.0/*.dll" />
    </ItemGroup>
  </Target>
</Project>
```

## Browser project

Replace `samples/ControlCatalog.Browser/ControlCatalog.Browser.csproj` with the project used for this build.

```xml
<Project Sdk="Microsoft.NET.Sdk.WebAssembly">
  <PropertyGroup>
    <TargetFramework>net11.0</TargetFramework>
    <AllowUnsafeBlocks>true</AllowUnsafeBlocks>
    <WasmEnableThreads>true</WasmEnableThreads>
    <InvariantGlobalization>true</InvariantGlobalization>
    <WasmInitialHeapSize>134217728</WasmInitialHeapSize>
    <OverrideHtmlAssetPlaceholders>true</OverrideHtmlAssetPlaceholders>
    <UseMonoRuntime>true</UseMonoRuntime>
    <RunAOTCompilation>true</RunAOTCompilation>
    <CompressionEnabled>false</CompressionEnabled>
  </PropertyGroup>
  <ItemGroup>
    <ProjectReference Include="../ControlCatalog/ControlCatalog.csproj" />
    <PackageReference Include="HarfBuzzSharp" Version="15.0.0.100" />
    <PackageReference Include="HarfBuzzSharp.NativeAssets.WebAssembly" Version="15.0.0.100" />
    <PackageReference Include="Avalonia.Browser" Version="12.2.2" />
    <PackageReference Include="Avalonia.Themes.Fluent" Version="12.2.2" />
    <PackageReference Include="Avalonia.Fonts.Inter" Version="12.2.2" />
    <PackageReference Include="SkiaSharp" Version="4.159.0" />
    <PackageReference Include="SkiaSharp.NativeAssets.WebAssembly" Version="4.159.0" />
  </ItemGroup>
</Project>
```

This build used the released .NET 11 workload without the NativeAOT compiler patches.

## Publish and package

From the extracted sample root run

```bash
cd samples/ControlCatalog.Browser
dotnet publish --disable-build-servers -c Release -v:n
```

Copy the contents of `bin/Release/net11.0/publish/wwwroot/` to the site folder, preserving fingerprinted names and directories. Exclude .gz, .br, .map and .pdb files. The host can apply HTTP compression separately.

## Hosting and startup

After publishing, insert `.withConfig({pthreadPoolInitialSize:16})` before `.create()` in the published main.js. The default pool stalled during Avalonia startup in the interpreter test.

Serve over HTTPS or localhost. Apply these headers to the site, including its worker scripts.

```http
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Headless Chromium reported cross-origin isolation, SharedArrayBuffer support and 16 workers. The ControlCatalog home screen rendered. Individual controls were not tested. The [benchmark](../benchmarks/README.md) later opened 10 catalog pages in each of 5 visits on Windows, with WebGL2 on the GPU, without errors.
