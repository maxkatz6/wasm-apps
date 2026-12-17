// Static server that behaves like Vercel: Brotli, ETag revalidation and COOP/COEP headers.
// All responses share one bandwidth limit. GET /__log returns the transfer log and clears it.
// usage: node server.mjs <root> <port> <mbps> <latencyMs>
import { once } from 'node:events';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

const [rootArg, port, mbps, latency] = process.argv.slice(2);
const root = path.resolve(rootArg);
const bytesPerMs = (+mbps * 1e6) / 8 / 1000;
const cacheDir = path.join(import.meta.dirname, 'br-cache');
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm',
  '.css': 'text/css', '.json': 'application/json', '.ico': 'image/x-icon',
};
const files = new Map();
let log = [];
let nextSlot = 0;

function load(file) {
  if (files.has(file)) return files.get(file);
  const raw = fs.readFileSync(file);
  const hash = crypto.createHash('sha1').update(raw).digest('hex');
  const compressed = path.join(cacheDir, hash);
  if (!fs.existsSync(compressed)) {
    const { BROTLI_PARAM_QUALITY, BROTLI_PARAM_SIZE_HINT } = zlib.constants;
    fs.writeFileSync(compressed, zlib.brotliCompressSync(raw, { params: { [BROTLI_PARAM_QUALITY]: 5, [BROTLI_PARAM_SIZE_HINT]: raw.length } }));
  }
  const entry = { raw: raw.length, body: fs.readFileSync(compressed), etag: `W/"${hash}"` };
  files.set(file, entry);
  return entry;
}

// Compress everything before the first request, so compression never counts as load time.
function preload(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!['.git', 'build-files', 'benchmarks', 'micro-benchmarks'].includes(e.name)) preload(p);
    } else if (!p.endsWith('.md')) load(p);
  }
}

async function send(res, body) {
  const chunk = 32768;
  const closed = new Promise(r => res.once('close', r));
  for (let i = 0; i < body.length && !res.destroyed; i += chunk) {
    const part = body.subarray(i, i + chunk);
    nextSlot = Math.max(nextSlot, performance.now() - 40) + part.length / bytesPerMs;
    const wait = nextSlot - performance.now();
    // Timers on Windows are about 15 ms coarse, so sleep only when well ahead of the schedule.
    if (wait > 16) await new Promise(r => setTimeout(r, wait));
    if (!res.write(part)) await Promise.race([once(res, 'drain'), closed]);
  }
  res.end();
}

fs.mkdirSync(cacheDir, { recursive: true });
preload(root);

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost').pathname;
  if (url === '/__log') {
    res.end(JSON.stringify(log));
    log = [];
    return;
  }
  setTimeout(() => {
    let file = path.join(root, decodeURIComponent(url));
    if (file.endsWith(path.sep)) file += 'index.html';
    const headers = { 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Opener-Policy': 'same-origin' };
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404, headers);
      return res.end();
    }
    const f = load(file);
    Object.assign(headers, {
      'content-type': types[path.extname(file)] ?? 'application/octet-stream',
      'cache-control': 'public, max-age=0, must-revalidate',
      etag: f.etag,
    });
    if (req.headers['if-none-match'] === f.etag) {
      log.push({ url, bytes: 0, raw: f.raw });
      res.writeHead(304, headers);
      return res.end();
    }
    log.push({ url, bytes: f.body.length, raw: f.raw });
    res.writeHead(200, { ...headers, 'content-encoding': 'br', 'content-length': f.body.length });
    send(res, f.body);
  }, +latency);
}).listen(+port, '127.0.0.1', () => console.log('ready'));
