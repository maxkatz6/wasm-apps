import { dotnet } from './_framework/dotnet.js';
import { installBench } from './bench.mjs';

// The SDK does not generate a loader configuration for NativeAOT yet.
const asset = name => [{ name }];
const runtime = await dotnet.withConfig({
  virtualWorkingDirectory: '/',
  environmentVariables: {},
  mainAssemblyName: 'AvaloniaBench',
  globalizationMode: 'invariant',
  resources: {
    coreAssembly: [],
    assembly: [],
    jsModuleNative: asset('dotnet.native.js'),
    jsModuleRuntime: asset('dotnet.runtime.js'),
    wasmNative: asset('dotnet.native.wasm'),
  },
}).create();
runtime.runMain('AvaloniaBench', []).catch(error => console.error(error));
const exports = await runtime.getAssemblyExports('AvaloniaBench');
await installBench(exports.AvaloniaBench.Scenarios.ScenarioExports);
