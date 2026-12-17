import {dotnet} from './_framework/dotnet.js';
const asset=name=>[{name}];
const runtime=await dotnet.withConfig({virtualWorkingDirectory:'/',environmentVariables:{},mainAssemblyName:'ControlCatalog.Browser',globalizationMode:'invariant',resources:{coreAssembly:[],assembly:[],jsModuleNative:asset("dotnet.native.js"),jsModuleRuntime:asset("dotnet.runtime.js"),wasmNative:asset("dotnet.native.wasm")}}).create();
await runtime.runMain(runtime.getConfig().mainAssemblyName,[location.href]);
