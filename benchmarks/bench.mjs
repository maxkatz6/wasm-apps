// Measures each build in a fresh Chromium profile (uncached), then again with the same profile (cached).
// usage: node bench.mjs <baseUrl> <rounds> <out.json> <build...>
// Set CHROME to the Chromium or Chrome executable.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const exe = process.env.CHROME;
if (!exe) throw new Error('Set CHROME to the Chromium or Chrome executable.');
const [base, rounds, out, ...builds] = process.argv.slice(2);
const here = import.meta.dirname;
const shots = path.join(here, 'screenshots');
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Catalog pages, opened by searching for their description.
const tour = {
  ColorPicker: 'Pick colors from spectrum and palette views',
  CheckBox: 'Two- and three-state check boxes',
  Slider: 'Select a value from a continuous range',
  TextBlock: 'Styled read-only text display',
  TableView: 'Tabular data with resizable, sortable columns',
  Calendar: 'A month calendar for selecting dates',
  Flyouts: 'Lightweight popups anchored to controls',
  TabControl: 'Switch between tabbed content views',
  WrapPanel: 'Wrap children onto multiple lines',
  Image: 'Display bitmaps with different stretch modes'
};

// Runs in the page before any script, to find the app's WebAssembly memory.
function captureWasmMemory() {
  const found = (globalThis.__wasmMemories = new Set());
  const W = WebAssembly;
  const scan = object => {
    for (const value of Object.values(object ?? {})) {
      if (value instanceof W.Memory) found.add(value);
      else if (value && typeof value === 'object') for (const inner of Object.values(value)) if (inner instanceof W.Memory) found.add(inner);
    }
  };
  for (const name of ['instantiate', 'instantiateStreaming']) {
    const original = W[name];
    W[name] = async (source, imports, ...rest) => {
      scan(imports);
      const result = await original.call(W, source, imports, ...rest);
      scan((result.instance ?? result).exports);
      return result;
    };
  }
  W.Instance = new Proxy(W.Instance, {
    construct(target, [module, imports]) {
      scan(imports);
      const instance = new target(module, imports);
      scan(instance.exports);
      return instance;
    },
  });
}

async function connect(port) {
  for (let i = 0; ; i++) {
    try { return await chromium.connectOverCDP(`http://127.0.0.1:${port}`); } catch (e) { if (i > 50) throw e; await sleep(100); }
  }
}

async function visit(build, profile, cached) {
  const port = 9300 + Math.floor(Math.random() * 400);
  const proc = spawn(exe, [
    `--user-data-dir=${profile}`, `--remote-debugging-port=${port}`, '--headless=new', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--disable-component-update', '--window-size=1280,800', '--enable-gpu', '--ignore-gpu-blocklist',
    ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), 'about:blank',
  ], { stdio: 'ignore' });
  const browser = await connect(port);
  const context = browser.contexts()[0];
  const page = context.pages()[0];
  const decoder = await context.newPage();
  await page.bringToFront();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(captureWasmMemory);
  const errors = [];
  const addError = text => { if (errors.length < 5 && !errors.includes(text)) errors.push(text); };
  page.on('pageerror', e => addError(e.message.slice(0, 150)));
  page.on('console', m => { if (m.text().startsWith('Unhandled exception')) addError(m.text().slice(0, 300)); });
  const pageCdp = await context.newCDPSession(page);
  const browserCdp = await browser.newBrowserCDPSession();
  // CPU time of all renderer processes, so worker threads count too.
  const cpu = async () => (await browserCdp.send('SystemInfo.getProcessInfo')).processInfo
    .filter(x => x.type === 'renderer').reduce((sum, x) => sum + x.cpuTime, 0);
  await sleep(1500);

  const frames = [];
  pageCdp.on('Page.screencastFrame', f => {
    frames.push({ time: f.metadata.timestamp * 1000, data: f.data });
    pageCdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  // The home screen has a blue banner, a light sidebar and white cards. The splash screen does not.
  const showsHome = data => decoder.evaluate(async data => {
    const image = new Image();
    image.src = 'data:image/jpeg;base64,' + data;
    await image.decode();
    const canvas = new OffscreenCanvas(640, 400).getContext('2d');
    canvas.drawImage(image, 0, 0);
    const at = (x, y) => canvas.getImageData(x, y, 1, 1).data;
    const banner = at(190, 60), sidebar = at(10, 250), card = at(200, 225);
    return banner[2] - banner[0] > 120 && sidebar[0] > 225 && card[0] > 235;
  }, data);

  await fetch(base + '/__log');
  await pageCdp.send('Page.startScreencast', { format: 'jpeg', quality: 60, maxWidth: 640, maxHeight: 400 });
  const cpuBefore = await cpu();
  await page.goto(`${base}/${build}/?RenderingMode=WebGL2`, { waitUntil: 'commit' });
  let first;
  const deadline = Date.now() + 90000;
  for (let n = 0; !first && Date.now() < deadline; ) {
    if (n < frames.length) { const f = frames[n++]; if (await showsHome(f.data)) first = f; } else await sleep(10);
  }
  const startCpu = (await cpu()) - cpuBefore;
  if (!first) throw new Error('the home screen did not appear');
  const { origin, fcp } = await page.evaluate(() => ({
    origin: performance.timeOrigin,
    fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
  }));
  const result = { build, mode: cached ? 'cached' : 'uncached', errors, firstFrame: first.time - origin, fcp, startCpu };
  await pageCdp.send('Page.stopScreencast');
  await decoder.close();
  fs.writeFileSync(path.join(shots, `first-${build}.jpg`), Buffer.from(first.data, 'base64'));
  // Gives the browser time to store compiled code for the cached visit.
  await sleep(6000);
  result.log = await (await fetch(base + '/__log')).json();

  if (cached) {
    let start = await cpu(), wall = performance.now();
    await sleep(5000);
    result.homeCpu = ((await cpu()) - start) / ((performance.now() - wall) / 1000) * 100;

    const click = async (x, y, wait) => {
      await page.mouse.move(x, y, { steps: 3 });
      await page.mouse.down();
      await sleep(30);
      await page.mouse.up();
      await sleep(wait);
    };
    start = await cpu();
    wall = performance.now();
    for (const description of Object.values(tour)) {
      await click(140, 141, 100);
      await page.keyboard.press('Control+A');
      await page.keyboard.type(description, { delay: 10 });
      await sleep(300);
      await click(110, 265, 700);
      await page.mouse.move(760, 500);
      for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, 120); await sleep(30); }
    }
    result.tourCpu = (await cpu()) - start;
    result.tourWall = (performance.now() - wall) / 1000;
    await page.screenshot({ path: path.join(shots, `tour-${build}.png`) });
    result.wasm = await page.evaluate(() => [...__wasmMemories].map(m => m.buffer.byteLength));
    await pageCdp.send('HeapProfiler.collectGarbage');
    result.heap = (await pageCdp.send('Runtime.getHeapUsage')).usedSize;
  }

  await browserCdp.send('Browser.close').catch(() => {});
  await new Promise(r => {
    if (proc.exitCode !== null) return r();
    proc.on('exit', r);
    setTimeout(() => { proc.kill(); r(); }, 8000);
  });
  return result;
}

fs.mkdirSync(shots, { recursive: true });
const results = [];
for (let round = 0; round < +rounds; round++) {
  for (let k = 0; k < builds.length; k++) {
    const build = builds[(k + round) % builds.length];
    const profile = path.join(here, 'profiles', `${build}-${Date.now()}`);
    for (const cached of [false, true]) {
      const r = await visit(build, profile, cached);
      results.push(r);
      fs.writeFileSync(out, JSON.stringify(results, null, 1));
      console.log(round, build, r.mode, `${r.firstFrame.toFixed(0)} ms`, r.errors.join(' | '));
    }
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  }
}
process.exit(0);
