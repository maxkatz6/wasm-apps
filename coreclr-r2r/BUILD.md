# ControlCatalog 12.2.2 • .NET 12 CoreCLR ReadyToRun

[Open this build](./)

Crossgen2 compiled a composite ReadyToRun image for browser-wasm. Chromium fetched the fingerprinted ControlCatalog.Browser.r2r.*.wasm alongside the CoreCLR runtime.

SHA-256 `1b02555d3d862a429283235045d06cd7dfd0d14f1133a80abdca22f14362c5a7`

## Source and toolchain

- [Avalonia 12.2.2](https://github.com/AvaloniaUI/Avalonia/tree/544998eebf83ef4682b3201b40118a5554f9a69d/samples/ControlCatalog) at `544998eebf83ef4682b3201b40118a5554f9a69d`. All builds on this site use identical sample C#, XAML and AXAML sources.
- Linux x64, .NET SDK `12.0.100-alpha.1.26616.117`, runtime `12.0.0-alpha.1.26616.117`, matching `wasm-tools` workload and Emscripten 6.0.2 workload packs.
- Avalonia packages 12.2.2, SkiaSharp 4.159.0 and HarfBuzzSharp 15.0.0.100, including the matching WebAssembly native assets.
- Release, single-threaded, invariant globalization, 128 MiB initial WebAssembly memory.

The [daily SDK source manifest](https://github.com/dotnet/dotnet/blob/ca7b43d5b624fe038ab701c4801b830261cd1ad4/src/source-manifest.json) pins dotnet/runtime to `92cd5e94c63604759f362bda225ea97bb89d02bd`. Restore used [dotnet12](https://pkgs.dev.azure.com/dnceng/public/_packaging/dotnet12/nuget/v3/index.json) and [NuGet.org](https://api.nuget.org/v3/index.json).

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
    <AvsCurrentTargetFramework>net12.0</AvsCurrentTargetFramework>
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
    <TargetFramework>net12.0</TargetFramework>
    <AllowUnsafeBlocks>true</AllowUnsafeBlocks>
    <WasmEnableThreads>false</WasmEnableThreads>
    <InvariantGlobalization>true</InvariantGlobalization>
    <WasmInitialHeapSize>134217728</WasmInitialHeapSize>
    <OverrideHtmlAssetPlaceholders>true</OverrideHtmlAssetPlaceholders>
    <UseMonoRuntime>false</UseMonoRuntime>
    <PublishReadyToRun>true</PublishReadyToRun>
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
  <Target Name="WebGLOnly" BeforeTargets="_WasmWriteLinkRsp">
    <ItemGroup>
      <EmccExportedRuntimeMethod Remove="WebGPU" />
      <EmccExportedFunction Remove="_wgpuTextureRelease;_wgpuCreateInstance" />
    </ItemGroup>
  </Target>
</Project>
```

The WebGLOnly target removes unused SkiaSharp WebGPU exports before Emscripten linking. Without it the linker reported an unresolved emwgpuDelete symbol.

## Publish and package

From the extracted sample root run

```bash
cd samples/ControlCatalog.Browser
dotnet publish --disable-build-servers -c Release -v:n
```

Copy the contents of `bin/Release/net12.0/publish/wwwroot/` to the site folder, preserving fingerprinted names and directories. Exclude .gz, .br, .map and .pdb files. The host can apply HTTP compression separately.

## Startup check

Serve the extracted directory over HTTP with index.html at the site root and .wasm files served as application/wasm. The check served the site from a URL subdirectory. Headless Chromium rendered the home screen with WebGL 2 through SwiftShader. Two nonfatal WebGL warnings concerned the disabled WEBGL_debug_renderer_info extension. That check covered startup and the first visible screen only. The [benchmark](../benchmarks/README.md) later opened 10 catalog pages in each of 5 visits on Windows, with WebGL2 on the GPU, without errors.
