// Writes the results page (index.html) and updates the ControlCatalog table in the site's index.html.
// usage: node report.mjs      (reads results.json and ../micro-benchmarks/results.json)
import fs from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname;
const read = file => JSON.parse(fs.readFileSync(path.join(here, file), 'utf8'));
const median = values => {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};
const mean = values => values.reduce((sum, x) => sum + x, 0) / values.length;
const geomean = values => Math.exp(values.reduce((sum, x) => sum + Math.log(x), 0) / values.length);
const number = value => value >= 1e6 ? `${(value / 1e6).toPrecision(3)} M` : value >= 100 ? Math.round(value).toLocaleString('en-US') : value.toPrecision(3);
const badge = ([name, tag]) => `${name} <span>${tag}</span>`;

// ControlCatalog

const catalogBuilds = {
  'coreclr-r2r': ['CoreCLR', 'ReadyToRun'],
  nativeaot: ['NativeAOT', '.NET 12'],
  'nativeaot-llvm': ['NativeAOT-LLVM', '.NET 10'],
  netwasm: ['NetWasm', '0.17.1'],
  'mono-aot': ['Mono', 'AOT'],
  'mono-mt-aot': ['Mono', 'MT + AOT'],
};
const visits = read('results.json');
const catalog = Object.keys(catalogBuilds).map(build => {
  const uncached = visits.filter(v => v.build === build && v.mode === 'uncached');
  const cached = visits.filter(v => v.build === build && v.mode === 'cached');
  const download = v => v.log.filter(x => !x.url.endsWith('.type-symbols')).reduce((sum, x) => sum + x.bytes, 0);
  // After a crash the page no longer runs, so only its startup values count.
  const completed = cached.filter(v => !v.errors.length);
  return {
    build,
    first: median(uncached.map(v => v.firstFrame)) / 1000,
    cached: median(cached.map(v => v.firstFrame)) / 1000,
    download: median(uncached.map(download)) / 1e6,
    heap: median(completed.map(v => v.heap)) / 1e6,
    wasm: median(completed.map(v => Math.max(...v.wasm))) / 2 ** 20,
    tour: median(completed.map(v => v.tourCpu)),
    idle: median(cached.map(v => v.homeCpu)),
  };
});
const catalogRounds = visits.filter(v => v.build === 'mono-aot' && v.mode === 'cached').length;
const catalogColumns = [
  ['First frame', 'first', v => `${v.toFixed(2)} s`],
  ['First frame, cached', 'cached', v => `${v.toFixed(2)} s`],
  ['Download', 'download', v => `${v.toFixed(1)} MB`],
  ['JS heap', 'heap', v => `${v.toFixed(1)} MB`],
  ['WASM memory', 'wasm', v => `${v.toFixed(0)} MiB`],
  ['Navigation CPU', 'tour', v => `${v.toFixed(1)} s`],
  ['Idle CPU', 'idle', v => `${v.toFixed(0)}%`],
];
const catalogTable = (columns, nameOf) => {
  const best = Object.fromEntries(columns.map(([, key, format]) => [key, format(Math.min(...catalog.map(c => c[key])))]));
  return `<thead><tr><th>Name</th>${columns.map(([title]) => `<th>${title}</th>`).join('')}</tr></thead>
<tbody>
${catalog.map(c => `<tr><th scope="row">${nameOf(c.build)}</th>${columns.map(([title, key, format]) => {
    const text = format(c[key]);
    return `<td data-label="${title}">${text === best[key] ? `<strong>${text}</strong>` : text}</td>`;
  }).join('')}</tr>`).join('\n')}
</tbody>`;
};

// Micro-benchmarks

const runtimes = {
  'nativeaot-llvm': ['NativeAOT-LLVM', '.NET 10'],
  nativeaot: ['NativeAOT', '.NET 12'],
  netwasm: ['NetWasm', '0.17.1'],
  'netwasm-fast': ['NetWasm', 'O3 + NetWasmGC'],
  'coreclr-r2r': ['CoreCLR R2R', '.NET 12'],
  'mono-aot': ['Mono AOT', '.NET 11'],
  'mono-interpreter': ['Mono interpreter', '.NET 11'],
  'coreclr-interpreter': ['CoreCLR interpreter', '.NET 12'],
};
const scenarios = {
  'virtualized-scroll': ['Virtualized scroll', 'steps/s'],
  'control-templates': ['Control templates', 'controls/s'],
  'styles-attach': ['Style matching on attach', 'controls/s'],
  'styles-class-toggle': ['Style class toggle', 'changes/s'],
  'property-set-get': ['Property set and get', 'operations/s'],
  'property-inheritance': ['Property inheritance', 'changes/s'],
  'fps-layout-resize': ['Layout resize', 'frames/s'],
  'fps-render-transforms': ['Transform animations', 'frames/s'],
  'text-layout': ['Text layout', 'layouts/s'],
  'skia-drawing': ['Skia drawing', 'shapes/s'],
  'hit-test': ['Hit test', 'tests/s'],
  'dispatcher-post': ['Dispatcher posts', 'jobs/s'],
};
const current = '12.2.2', previous = '12.0.5', baseline = 'mono-aot';
const runs = read('../micro-benchmarks/results.json');
const cells = new Map();
for (const run of runs.filter(r => r.samples)) {
  const key = `${run.build}/${run.scenario}`;
  cells.set(key, [...(cells.get(key) ?? []), mean(run.samples)]);
}
const value = (runtime, version, scenario) => median(cells.get(`${runtime}-${version}/${scenario}`));
const spread = (runtime, version, scenario) => {
  const rounds = cells.get(`${runtime}-${version}/${scenario}`);
  return (Math.max(...rounds) - Math.min(...rounds)) / median(rounds) * 100;
};
const names = Object.keys(scenarios), ids = Object.keys(runtimes);
const microRounds = new Set(runs.map(r => r.round)).size;
const failures = ids.map(id => [id, runs.filter(r => r.error && r.build.startsWith(`${id}-1`)).length, runs.filter(r => r.build.startsWith(`${id}-1`)).length]).filter(x => x[1]);

// One blue ramp: darker means closer to the fastest runtime in the row.
const shade = share => `style="--s:${(Math.max(0, Math.min(1, share)) * 100).toFixed(0)}%"${share > 0.77 ? ' class="dark"' : ''}`;
const times = ratio => `${ratio >= 10 ? ratio.toFixed(0) : ratio >= 2 ? ratio.toFixed(1) : ratio >= 0.1 ? ratio.toFixed(2) : ratio.toFixed(3)}×`;
const header = `<thead><tr><th>Scenario</th>${ids.map(id => `<th scope="col">${badge(runtimes[id])}</th>`).join('')}</tr></thead>`;

const overall = ids.map(id => geomean(names.map(n => value(id, current, n) / value(baseline, current, n))));
const speedTable = `${header}
<tbody>
<tr class="total"><th scope="row">Geometric mean <small>relative to Mono AOT</small></th>${overall.map(x => `<td ${shade(x / Math.max(...overall))}>${times(x)}</td>`).join('')}</tr>
${names.map(n => {
    const row = ids.map(id => value(id, current, n));
    const max = Math.max(...row);
    return `<tr><th scope="row">${scenarios[n][0]} <small>${scenarios[n][1]}</small></th>${row.map((x, i) =>
      `<td ${shade(x / max)} title="${scenarios[n][0]}, ${runtimes[ids[i]][0]}: ${(x / max * 100).toFixed(x / max < 0.1 ? 1 : 0)}% of the fastest, ${times(x / row[ids.indexOf(baseline)])} Mono AOT, rounds differ by ${spread(ids[i], current, n).toFixed(0)}%">${number(x)}<small>${(x / max * 100).toFixed(x / max < 0.1 ? 1 : 0)}%</small></td>`).join('')}</tr>`;
  }).join('\n')}
</tbody>`;

// A change counts only when it is at least 5%, no round of one version overlaps the rounds of the other,
// and the rounds of each version agree within 20%.
const steady = rounds => (Math.max(...rounds) - Math.min(...rounds)) / median(rounds) <= 0.2;
const change = (after, before) => {
  const ratio = median(after) / median(before);
  const text = ratio >= 2 ? times(ratio) : `${ratio >= 1 ? '+' : '−'}${Math.abs((ratio - 1) * 100).toFixed(0)}%`;
  const real = Math.abs(ratio - 1) >= 0.05 && steady(after) && steady(before) && (Math.min(...after) > Math.max(...before) || Math.max(...after) < Math.min(...before));
  return `<td class="${!real ? 'same' : ratio > 1 ? 'up' : 'down'}" title="${number(median(before))} → ${number(median(after))}">${text}</td>`;
};
const versionTable = `${header}
<tbody>
${names.map(n => `<tr><th scope="row">${scenarios[n][0]}</th>${ids.map(id =>
    change(cells.get(`${id}-${current}/${n}`), cells.get(`${id}-${previous}/${n}`))).join('')}</tr>`).join('\n')}
</tbody>`;

const commentary = fs.readFileSync(path.join(here, 'summary.html'), 'utf8');
fs.writeFileSync(path.join(here, 'index.html'), `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Benchmarks · Avalonia WebAssembly builds</title>
<!-- Generated by report.mjs. Edit that file or summary.html. -->
<style>
*{box-sizing:border-box}body{margin:0;background:#f6f8fc;color:#142742;font:16px/1.5 system-ui,sans-serif}
main{max-width:1240px;margin:auto;padding:clamp(28px,5vw,64px) 24px}
nav{font-weight:650}h1{font-size:clamp(31px,5vw,46px);letter-spacing:-.045em;line-height:1.1;margin:16px 0 12px}
h2{font-size:23px;letter-spacing:-.02em;margin:48px 0 6px}p,li{color:#43536b;max-width:78ch}p{margin:0 0 10px}ul{margin:8px 0;padding-left:22px}li{margin:5px 0}
strong{color:#142742}a{color:#154fbf;text-underline-offset:4px;text-decoration-color:#aec5ef}
section{margin:16px 0;background:white;border:1px solid #dbe2ed;border-radius:14px;overflow-x:auto}
table{border-collapse:separate;border-spacing:0;width:100%;font-size:14px;font-variant-numeric:tabular-nums}
th,td{padding:10px 12px;border-bottom:1px solid #e7ebf3;text-align:right;white-space:nowrap}
thead th{font-size:13px;background:#edf2fa;color:#43536b;white-space:normal;vertical-align:bottom;line-height:1.3}
th:first-child{text-align:left;position:sticky;left:0;background:white;font-weight:600}thead th:first-child{background:#edf2fa}
tbody tr:last-child>*{border-bottom:0}small{display:block;font-size:12px;font-weight:400;color:#52627a}span{display:block;font-weight:400;font-size:12px}
tbody th span{display:inline;background:#edf2fa;color:#435a7a;padding:2px 7px;border-radius:6px;margin-left:4px}
.heat td{background:color-mix(in oklab,#1b64be var(--s),#eef4fd);border-color:white;border-left:1px solid white}.heat small{color:inherit}.heat th small{color:#52627a}.heat td.dark{color:white}
.total>*{font-weight:700}.same{color:#6b7890}.up,.down{font-weight:650}.up{background:#e4effc}.down{background:#fdeaea}
.key{font-size:14px;color:#52627a}
</style>
<main>
<nav><a href="../">← ControlCatalog builds</a></nav>
<h1>Avalonia WebAssembly benchmarks</h1>
${commentary.split('<!-- method -->')[0].trim()}

<h2 id="controlcatalog">ControlCatalog: startup, size and memory</h2>
<p>The published ControlCatalog builds with Avalonia ${current}, opened with WebGL2 over an emulated 100 Mbps connection. Median of ${catalogRounds} rounds. Lower is better, the best value in each column is bold.</p>
<section aria-label="ControlCatalog results" tabindex="0"><table>
${catalogTable(catalogColumns, build => badge(catalogBuilds[build]))}
</table></section>

<h2 id="micro-benchmarks">Micro-benchmarks: runtimes on Avalonia ${current}</h2>
<p>Operations or frames per second, and the share of the fastest runtime in the row. Higher is better, darker is faster. Median of ${microRounds} rounds.</p>
<section aria-label="Micro-benchmark results" tabindex="0"><table class="heat">
${speedTable}
</table></section>

<h2 id="versions">Micro-benchmarks: Avalonia ${current} compared with ${previous}</h2>
<p>Change in speed on the same runtime. Blue is faster, red is slower. Gray changes are below 5%, the rounds of the two versions overlap, or the rounds of one version differ by more than 20%.</p>
<section aria-label="Avalonia version comparison" tabindex="0"><table>
${versionTable}
</table></section>

${commentary.split('<!-- method -->')[1].trim()}
</main></html>
`);

// Site index: a short table between two markers.
const siteIndex = path.join(here, '../index.html');
const page = fs.readFileSync(siteIndex, 'utf8');
const [start, end] = ['<!-- benchmarks:start -->', '<!-- benchmarks:end -->'];
if (!page.includes(start)) throw new Error(`index.html needs ${start} and ${end}`);
fs.writeFileSync(siteIndex, page.slice(0, page.indexOf(start) + start.length) + `
${catalogTable(catalogColumns, build => ['nativeaot', 'nativeaot-llvm', 'netwasm'].includes(build) ? catalogBuilds[build][0] : badge(catalogBuilds[build]))}
` + page.slice(page.indexOf(end)));

console.log(Object.fromEntries(ids.map((id, i) => [id, +overall[i].toFixed(3)])));
console.log('errors:', failures);
console.log('largest spread:', ids.flatMap(id => names.flatMap(n => [current, previous].map(v => [spread(id, v, n).toFixed(0) + '%', id, v, n].join(' ')))).sort((a, b) => parseFloat(b) - parseFloat(a)).slice(0, 12));
