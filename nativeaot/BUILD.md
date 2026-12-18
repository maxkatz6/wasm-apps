# ControlCatalog 12.2.2 • .NET 12 NativeAOT

[Open this build](./)

ILCompiler compiled the app and runtime into one native WebAssembly module. The daily SDK required local browser hosting and compiler workarounds.

SHA-256 `30502d9315cf020813e5664bea7822ec1a4f0d9fb2f3d3c6ecdf57f9efa6d58a`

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
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <RuntimeFrameworkVersion>12.0.0-alpha.1.26616.117</RuntimeFrameworkVersion>
    <UsingMicrosoftNETSdkWebAssembly>true</UsingMicrosoftNETSdkWebAssembly>
    <TargetFramework>net12.0</TargetFramework>
    <OutputType>Exe</OutputType>
    <RuntimeIdentifier>browser-wasm</RuntimeIdentifier>
    <PublishAot>true</PublishAot>
    <PublishAotUsingRuntimePack>true</PublishAotUsingRuntimePack>
    <InvariantGlobalization>true</InvariantGlobalization>
    <NuGetAudit>false</NuGetAudit>
    <LinkStandardCPlusPlusLibrary>true</LinkStandardCPlusPlusLibrary>
    <AllowUnsafeBlocks>true</AllowUnsafeBlocks>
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
  <Target Name="PatchLink" BeforeTargets="_WasmLinkNative">
    <Exec Command="bash flags $(_WasmLinkRsp)" />
  </Target>
</Project>
```

## NativeAOT workarounds

The published compiler targets still rejected browser linking. These steps describe the local changes required before publishing. Use a private package cache and keep the original files. The runtime itself was not rebuilt.

1. Restore the project. From [dotnet/runtime d5ed04a01c6](https://github.com/dotnet/runtime/tree/d5ed04a01c60ce6589c771935d0212bdfcbf0670), copy `Microsoft.NETCore.Native.Wasm.targets` and `Microsoft.NETCore.Native.Browser.js` from `src/coreclr/nativeaot/BuildIntegration` and `BrowserWasmApp.Native.targets` from `src/wasm/browser/build` into the restored Microsoft.DotNet.ILCompiler package's `build/` directory.
2. With the workload Emscripten environment active, compile `src/coreclr/nativeaot/Bootstrap/browserhost/browserhost.cpp` using `em++ -c`. Place `libbrowserhost.o` under `runtimes/browser-wasm/native/` in the matching Microsoft.NETCore.App.Runtime.NativeAOT.browser-wasm package.
3. ILCompiler failed on asynchronous file I/O. In that package's System.Private.CoreLib.dll, the build helper ORed the MethodDef implementation flags with `0x48` (NoInlining and NoOptimization) for `SafeFileHandle.ReadOperation.ExecuteOnThreadPool` and `SafeFileHandle.WriteOperation.ExecuteOnThreadPool`. Restore the unmodified DLL after publishing. The helper used a net12.0 console app with the DLL path as its only argument.

```csharp
using System.IO;
using System.Reflection.Metadata;
using System.Reflection.Metadata.Ecma335;
using System.Reflection.PortableExecutable;
var bytes=File.ReadAllBytes(args[0]);
using var pe=new PEReader(new MemoryStream(bytes));
var md=pe.GetMetadataReader();
foreach(var h in md.MethodDefinitions){
var m=md.GetMethodDefinition(h);
if(md.GetString(m.Name)!="ExecuteOnThreadPool" || md.GetString(md.GetTypeDefinition(m.GetDeclaringType()).Name) is not ("WriteOperation" or "ReadOperation"))continue;
int i=pe.PEHeaders.MetadataStartOffset+md.GetTableMetadataOffset(TableIndex.MethodDef)+(MetadataTokens.GetRowNumber(h)-1)*md.GetTableRowSize(TableIndex.MethodDef)+4;
bytes[i]|=0x48;
System.Console.WriteLine(i);
}
File.WriteAllBytes(args[0],bytes);
```

4. Save the following two files in the browser project. The link hook removes unused WebGPU exports, retains browser helpers and enables GL procedure lookup. The guards throw if a macOS-only import is reached.

**flags**

```bash
set -e
sed -i "s/'WebGPU',//;s/_wgpuTextureRelease,_wgpuCreateInstance,//" "$1"
cat >>"$1" <<'FLAGS'
-sDEFAULT_LIBRARY_FUNCS_TO_INCLUDE=BrowserHost_ExternalAssemblyProbe,$wasmTable,$UTF8Decoder,$writeI53ToI64
--js-library trap.js
-sGL_ENABLE_GET_PROC_ADDRESS=1
FLAGS
```

**trap.js**

```js
const guards={};
for (const name of ['avn_wakeup_create','avn_wakeup_destroy','avn_wakeup_set','avn_wakeup_wait','objc_autoreleasePoolPop','objc_autoreleasePoolPush']) guards[name]=new Function('throw Error("unexpected '+name+'")');
addToLibrary(guards);
```

## Publish and assemble

From the browser project, set `EMSCRIPTEN` to the workload directory containing emcc.

```bash
dotnet publish --disable-build-servers -c Release -p:OptimizationPreference=Size -p:EmscriptenUpstreamEmscriptenPath="$EMSCRIPTEN/" -p:WasmInitialHeapSize=134217728 -p:EmccLinkOptimizationFlag=-O2
```

Use the generated dotnet.native.js and dotnet.native.wasm from `bin/Release/net12.0/browser-wasm/native/`. Add dotnet.js, dotnet.runtime.js and dotnet.diagnostics.js from the NativeAOT pack. Remove the nonempty coreAssembly length checks in dotnet.js and dotnet.native.js because NativeAOT ships no separate managed assemblies. Enable `WEBGL_debug_renderer_info` in the generated GL registerContext function before querying the renderer.

Copy the sample's wwwroot assets, point index.html at main.js without the fingerprint placeholder, and remove the empty import map and preload placeholders. Place the Avalonia.Browser package's static JavaScript under `_content/Avalonia.Browser/`. The bundled main.js supplies the loader configuration.

```js
import {dotnet} from './_framework/dotnet.js';
const asset=name=>[{name}];
const runtime=await dotnet.withConfig({virtualWorkingDirectory:'/',environmentVariables:{},mainAssemblyName:'ControlCatalog.Browser',globalizationMode:'invariant',resources:{coreAssembly:[],assembly:[],jsModuleNative:asset("dotnet.native.js"),jsModuleRuntime:asset("dotnet.runtime.js"),wasmNative:asset("dotnet.native.wasm")}}).create();
await runtime.runMain(runtime.getConfig().mainAssemblyName,[location.href]);
```

The site folder repackages the earlier local build. Strip the www/ prefix, move dotnet.* into _framework/ and adjust the main.js import as shown above. This keeps Avalonia's relative asset lookup working under a subdirectory. The compiled WASM is unchanged.

## Startup check

Serve the extracted directory over HTTP with index.html at the site root and .wasm files served as application/wasm. The check served the site from a URL subdirectory. Headless Chromium rendered the home screen with WebGL 2 through SwiftShader. That check covered startup and the first visible screen only. The [benchmark](../benchmarks/README.md) later opened 10 catalog pages in each of 5 visits on Windows, with WebGL2 on the GPU, without errors.

## Skia without SIMD

This project does not set `WasmEnableSIMD`, so the SkiaSharp and HarfBuzzSharp packages select archives without SIMD. The other builds use the SIMD archives. In the [micro-benchmarks](../micro-benchmarks/README.md), `<WasmEnableSIMD>true</WasmEnableSIMD>` selected the SIMD archives and made CPU drawing about 45% faster. The next rebuild should set it.
