// Copies a published build into site/<variant>-<version>, ready to serve.
// usage: node assemble.mjs <variant> <avalonia version>      (environment: NUGET_PACKAGES)
import fs from 'node:fs';
import path from 'node:path';

const [variant, version] = process.argv.slice(2);
const name = `${variant}-${version}`;
const out = path.join('site', name);
const nuget = process.env.NUGET_PACKAGES;
fs.rmSync(out, { recursive: true, force: true });

const copy = (from, to = '', filter) => fs.cpSync(from, path.join(out, to), { recursive: true, filter });
const project = { nativeaot: 'nativeaot', 'nativeaot-llvm': 'nativeaot-llvm', netwasm: 'netwasm', 'netwasm-fast': 'netwasm' }[variant] ?? 'webassembly';
const release = path.join(project, 'bin', name, 'Release');
const notMap = file => !file.endsWith('.map');

// Avalonia 12.0 loads its JavaScript from the runtime's directory, later versions from _content.
function copyAvaloniaScripts() {
  const to = version.startsWith('12.0.') ? '_framework' : '_content/Avalonia.Browser';
  for (const file of ['avalonia.js', 'storage.js']) copy(path.join(nuget, 'avalonia.browser', version, 'staticwebassets', file), path.join(to, file));
}

if (project === 'webassembly') {
  const framework = fs.readdirSync(release).find(x => x.startsWith('net'));
  copy(path.join(release, framework, 'publish/wwwroot'), '', notMap);
} else if (project === 'nativeaot-llvm') {
  const publish = path.join(release, 'net10.0/browser-wasm/publish');
  for (const file of fs.readdirSync(publish).filter(x => /^dotnet\..*(js|wasm)$/.test(x))) copy(path.join(publish, file), `_framework/${file}`);
  copyAvaloniaScripts();
} else if (project === 'nativeaot') {
  const native = path.join(release, 'net12.0/browser-wasm/native');
  const pack = path.join(nuget, 'microsoft.netcore.app.runtime.nativeaot.browser-wasm');
  const runtime = path.join(pack, fs.readdirSync(pack)[0], 'runtimes/browser-wasm/native');
  for (const file of ['dotnet.native.js', 'dotnet.native.wasm']) copy(path.join(native, file), `_framework/${file}`);
  for (const file of ['dotnet.js', 'dotnet.runtime.js', 'dotnet.diagnostics.js']) copy(path.join(runtime, file), `_framework/${file}`);
  copyAvaloniaScripts();
  // NativeAOT has no managed assemblies to load, but the loader insists on at least one.
  const edit = (file, pairs) => {
    const target = path.join(out, '_framework', file);
    let text = fs.readFileSync(target, 'utf8');
    for (const [from, to] of pairs) {
      if (!text.includes(from)) throw new Error(`${file} does not contain: ${from}`);
      text = text.replace(from, to);
    }
    fs.writeFileSync(target, text);
  };
  edit('dotnet.js', [['||0===R.resources.coreAssembly.length', ''], ['||!R.resources.coreAssembly.length', '']]);
  edit('dotnet.native.js', [
    ['&&0!==t.resources.coreAssembly.length', ''],
    ['registerContext:(ctx,webGLContextAttributes)=>{', '$&ctx.getExtension("WEBGL_debug_renderer_info");'],
  ]);
} else {
  copy(path.join(release, 'net10.0-netwasm/publish/browser'), 'browser');
  copy('netwasm/avalonia-gl.mjs', 'avalonia-gl.mjs');
}
copy('web');
copy(path.join(project, 'main.mjs'), 'main.mjs');
