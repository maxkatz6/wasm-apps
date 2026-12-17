// Edits the Emscripten response file before linking. The published targets do not support these cases yet.
import fs from 'node:fs';

const [rsp, trap] = process.argv.slice(2);
const text = fs.readFileSync(rsp, 'utf8')
  // SkiaSharp exports WebGPU functions that do not link with this Emscripten.
  .replace("'WebGPU',", '').replace('_wgpuTextureRelease,_wgpuCreateInstance,', '');
fs.writeFileSync(rsp, text.trimEnd() + `
-sDEFAULT_LIBRARY_FUNCS_TO_INCLUDE=BrowserHost_ExternalAssemblyProbe,$wasmTable,$UTF8Decoder,$writeI53ToI64
--js-library "${trap.replaceAll('\\', '/')}"
-sGL_ENABLE_GET_PROC_ADDRESS=1
`);
