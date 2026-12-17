// Runs every scenario in every build and stores the samples.
// usage: node run.mjs <rounds> <out.json> [build...]        (default: every directory in site/)
// Options (environment): CHROME (required), SCENARIOS=a,b  SAMPLES=n  SAMPLE_MS=1000
// A crashed scenario is stored as an error and tried again, at most 3 times. Each build and round uses a new browser. The build order rotates every round, so slow drift does not favor one build.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright-core';

const { CHROME, SCENARIOS, SAMPLES, SAMPLE_MS = 1000 } = process.env;

// These allocate so much that garbage collection changes the speed from second to second. They settle after about 10 seconds.
const allocating = new Set(['virtualized-scroll', 'control-templates', 'styles-attach']);

if (!CHROME) throw new Error('Set CHROME to the Chromium or Chrome executable.');
const [rounds = 1, out = 'results.json', ...selected] = process.argv.slice(2);
const site = path.join(import.meta.dirname, 'site');
const builds = selected.length ? selected : fs.readdirSync(site).sort();
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json' };

const server = http.createServer((req, res) => {
  let file = path.join(site, decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (file.endsWith(path.sep)) file += 'index.html';
  const found = file.startsWith(site) && fs.existsSync(file) && fs.statSync(file).isFile();
  res.writeHead(found ? 200 : 404, {
    'Content-Type': types[path.extname(file)] ?? 'application/octet-stream',
    'Cross-Origin-Embedder-Policy': 'require-corp',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cache-Control': 'no-store',
  });
  if (found) fs.createReadStream(file).pipe(res); else res.end();
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

const withTimeout = (promise, ms, what) => {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${what}: no result after ${ms / 1000} s`)), ms); })])
    .finally(() => clearTimeout(timer));
};

async function open(build, log) {
  // Frame scenarios measure throughput, so the frame rate must not be capped.
  const browser = await chromium.launch({
    executablePath: CHROME, headless: false,
    args: ['--headless=new', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit',
      ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => log.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') log.push(m.text()); });
  await page.goto(`${base}/${build}/`);
  await page.waitForFunction(() => globalThis.avaloniaBench, null, { timeout: 60000 })
    .catch(e => { throw new Error(`${build} did not start: ${e.message}\n${log.join('\n')}`); });
  return { browser, page };
}

const results = [];
for (let round = 0; round < +rounds; round++) {
  for (let i = 0; i < builds.length; i++) {
    const build = builds[(i + round) % builds.length];
    const log = [];
    let session;
    try { session = await open(build, log); } catch (e) { console.log(e.message.slice(0, 1500)); continue; }
    const scenarios = (await session.page.evaluate(() => avaloniaBench.list())).filter(s => !SCENARIOS || SCENARIOS.split(',').includes(s.name));
    for (const { name, kind } of scenarios) for (let attempt = 0; attempt < 3; attempt++) {
      log.length = 0;
      const frames = kind === 'frames';
      const long = allocating.has(name);
      const options = { warmup: long ? 10 : 1, samples: +(SAMPLES ?? (long ? 20 : 5)), sampleMs: frames ? SAMPLE_MS * 2 : +SAMPLE_MS };
      const result = { round, build, scenario: name, kind };
      try {
        if (!session) session = await open(build, log);
        const run = session.page.evaluate(([n, o]) => avaloniaBench.run(n, o), [name, options]);
        const values = await withTimeout(run, 30000 + options.sampleMs * (options.samples + options.warmup) * 4, name);
        result.warmup = values.splice(0, options.warmup);
        result.samples = values;
      } catch (e) {
        result.error = e.message.slice(0, 2000);
        // A failed call can leave the runtime in a broken state, so continue in a new browser.
        await session?.browser.close().catch(() => {});
        session = undefined;
      }
      if (log.length) result.log = [...new Set(log)].slice(0, 5).map(x => x.slice(0, 500));
      results.push(result);
      fs.writeFileSync(out, JSON.stringify(results));
      const sorted = [...(result.samples ?? [])].sort((a, b) => a - b);
      console.log(round, build.padEnd(28), name.padEnd(22), result.error ? `FAILED ${result.error.slice(0, 300)}`
        : `${sorted[sorted.length >> 1].toPrecision(5)} (${sorted[0].toPrecision(4)} to ${sorted.at(-1).toPrecision(4)}, warm-up ${result.warmup[0].toPrecision(4)})`, result.log ? 'log: ' + result.log[0].slice(0, 200) : '');
      if (!result.error) break;
    }
    await session?.browser.close().catch(() => {});
  }
}
server.close();
process.exit(0);
