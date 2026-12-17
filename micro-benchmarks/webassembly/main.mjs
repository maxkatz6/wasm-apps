import { dotnet } from './_framework/dotnet.js';
import { installBench } from './bench.mjs';

const runtime = await dotnet.create();
runtime.runMain('AvaloniaBench', []).catch(error => console.error(error));
const exports = await runtime.getAssemblyExports('AvaloniaBench');
await installBench(exports.AvaloniaBench.Scenarios.ScenarioExports);
