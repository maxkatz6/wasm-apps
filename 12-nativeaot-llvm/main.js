import { dotnet } from './_framework/dotnet.js';

const runtime = await dotnet.withMainAssembly('ControlCatalog.Browser').create();
await runtime.runMain('ControlCatalog.Browser', [location.href]);
