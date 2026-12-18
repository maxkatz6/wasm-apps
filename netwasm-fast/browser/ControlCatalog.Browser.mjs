const startup = Object.freeze({
  buildFingerprint: "e9cdf5330b78d8f8cab5b648b1ff512cf7b18a69f2679d75a6b91d7515bef8a9",
  manifestSha256: "2033894343b664a1cf36424b205d9793c9169018ca4b658e51c4f7b55a0c8cb4",
});
const exports = Object.freeze(["DarkModeChanged","DocumentVisibilityChanged","FlushInputSync","JsExportOnAnimationFrame","LanguageChanged","OnBeforeInput","OnCompositionEnd","OnCompositionStart","OnCompositionUpdate","OnDragDrop","OnKeyboardGeometryChange","OnReadyForBackgroundProcessing","OnSignaled","OnSizeChanged","OnTimer","ScreensChanged","hostMalloc","start"]);
const page = import("./netwasm.page.mjs");
page.catch(() => {});
if (typeof document !== "undefined" && document.head !== null) {
  for (const path of ["./netwasm.page.mjs","./netwasm.runtime.BH-qq6Q2.mjs","./netwasm.runtime.BiTEDf6y.mjs","./netwasm.runtime.CkHecTjp.mjs","./netwasm.runtime.DFloXpyi.mjs","./netwasm.runtime.D_qhbB9T.mjs","./netwasm.runtime.filesystem.CBK8MxK2.mjs","./netwasm.runtime.lqDkKBc_.mjs","./netwasm.runtime.page.B8Wl_0Dh.mjs"]) {
    const link = document.createElement("link");
    link.rel = "modulepreload";
    link.href = new URL(path, import.meta.url).href;
    document.head.append(link);
  }
}
const prefetched = new Map();
for (const path of ["deployment.json","ControlCatalog.Browser.wasm","ControlCatalog.Browser.raw-adapter.mjs","runtime-layout.json","interop.json","ControlCatalog.Browser.wasm.type-symbols"]) {
  const url = new URL(path, import.meta.url).href;
  const response = fetch(url);
  response.catch(() => {});
  prefetched.set(url, response);
}
let loaded = null;
page.then(module => { loaded = module; }, () => {});
export async function mount(guestPath, source) {
  return (await page).mount(guestPath, source);
}
export async function sync(guestPath) {
  return (await page).sync(guestPath);
}
export function unmount(guestPath) {
  if (loaded === null) throw new TypeError(`'${guestPath}' is not mounted`);
  return loaded.unmount(guestPath);
}
export function open(options) {
  return page.then(({ openPage }) => openPage(Object.freeze({ exports, options, prefetched, startup })));
}
