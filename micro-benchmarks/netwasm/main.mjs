import createGL from './avalonia-gl.mjs';
import { open } from './browser/AvaloniaBench.mjs';
import { installBench } from './bench.mjs';

// glGetString copies its results into memory from malloc. They are cached and never freed, so a fixed block is enough.
const glStringArenaSize = 256 * 1024;

let api;
let memory;
let heapU8;
let heapI32;
let gl;
let connectGL;
let glArena = 0;
let glArenaEnd = 0;

const heap = () => {
  if (heapU8?.buffer !== memory.buffer) {
    heapU8 = new Uint8Array(memory.buffer);
    heapI32 = new Int32Array(memory.buffer);
  }
  return heapU8;
};

function glMalloc(size) {
  const address = glArena;
  glArena += (size + 7) & ~7;
  if (glArena > glArenaEnd) throw new Error('The GL string arena is full');
  return address;
}

// Emscripten's GL functions read linear memory through views that a memory.grow in NetWasm detaches.
function withFreshViews(fn) {
  const sync = () => { if (gl.heap !== memory.buffer) { gl.refreshViews(); gl.heap = memory.buffer; } };
  switch (fn.length) {
    case 0: return () => { sync(); return fn(); };
    case 1: return a => { sync(); return fn(a); };
    case 2: return (a, b) => { sync(); return fn(a, b); };
    case 3: return (a, b, c) => { sync(); return fn(a, b, c); };
    case 4: return (a, b, c, d) => { sync(); return fn(a, b, c, d); };
    case 5: return (a, b, c, d, e) => { sync(); return fn(a, b, c, d, e); };
    case 6: return (a, b, c, d, e, f) => { sync(); return fn(a, b, c, d, e, f); };
    default: return (...args) => { sync(); return fn(...args); };
  }
}

// Emscripten hands over its GL functions when it asks for an instance; the instance it gets is NetWasm's memory.
const webgl = {};
gl = {};
const glReady = createGL(Object.assign(gl, {
  instantiateWasm(imports, done) {
    for (const [name, fn] of Object.entries(imports.env)) {
      if (name.startsWith('emscripten_gl') || name === 'emscripten_has_asyncify') webgl[name] = withFreshViews(fn);
    }
    for (const name of ['glGetIntegerv', 'glGetString', 'glGetStringi']) webgl[name] = webgl['emscripten_' + name];
    connectGL = () => done({ exports: { memory, malloc: glMalloc, refs: { value: 0 }, __wasm_call_ctors() {} } });
  },
}));

// open() has no memory option, so take the memory from the instance it creates.
const instantiate = WebAssembly.instantiate;
WebAssembly.instantiate = async (...args) => {
  const result = await instantiate.apply(WebAssembly, args);
  const instance = result.instance ?? result;
  memory ??= Object.values(instance.exports).find(value => value instanceof WebAssembly.Memory);
  return result;
};

// The part of .NET's runtime API that avalonia.js uses.
let resolveExports;
const exportsReady = new Promise(resolve => { resolveExports = resolve; });
const runtime = {
  Module: { _malloc: size => api.hostMalloc(size), get GL() { return gl.GL; } },
  getAssemblyExports: () => exportsReady,
  localHeapViewU8: heap,
  localHeapViewI32: () => { heap(); return heapI32; },
};
globalThis.getDotnetRuntime = () => runtime;

try {
  api = await open({ modules: { webgl } });
} finally {
  WebAssembly.instantiate = instantiate;
}
api.failure.then(error => console.error(error));

glArena = api.hostMalloc(glStringArenaSize);
glArenaEnd = glArena + glStringArenaSize;
connectGL();
await glReady;

// open() returns every export in one flat object; avalonia.js looks them up by namespace and class.
const Interop = { InputHelper: api, DomHelper: api, TimerHelper: api, CanvasHelper: api };
resolveExports({ Avalonia: { Browser: { BrowserSingleThreadedDispatcherImpl: api, Interop } } });

api.start().catch(error => console.error(error));
await installBench(api);
