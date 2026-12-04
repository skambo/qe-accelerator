#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clean, consumption, coverage, listRuns, overview, results, runManifest, runMetrics, runSource, runTests, verification, walkthrough } from './data.mjs';

/**
 * Static build of the read-only interface for Vercel. Uses the same recorded-evidence loader (data.mjs, with
 * its scrubbing) as the local server, and writes every API response to a JSON file. No server, no serverless
 * functions, no new dependencies. The only change to the page script is where api() fetches from.
 *   node qe-accelerator/ui/build-demo.mjs [outDir]   (default: dist, overwritten in place)
 */
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const out = resolve(process.argv[2] ?? join(ROOT, 'dist'));
if (out === ROOT || out === '/' || !out.startsWith(ROOT)) throw new Error(`refusing output directory ${out}`);

const put = (rel, body) => { const p = join(out, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, body); };
const putJson = (rel, v) => put(rel, JSON.stringify(clean(v)));

for (const f of ['index.html', 'app.css']) put(f, readFileSync(join(HERE, 'public', f)));

const appSrc = readFileSync(join(HERE, 'public/app.js'), 'utf8');
const needle = 'fetch(path)';
if (appSrc.split(needle).length !== 2) throw new Error('expected exactly one fetch(path) in app.js');
const staticUrl = `const staticUrl = (p) => { const [base, q] = p.split('?'); const f = new URLSearchParams(q ?? '').get('file'); return f ? \`\${base}/\${f}.txt\` : \`\${base}.json\`; };\n`;
put('app.js', staticUrl + appSrc.replace(needle, 'fetch(staticUrl(path))'));

putJson('api/overview.json', overview());
putJson('api/coverage.json', coverage());
putJson('api/walkthrough.json', walkthrough());
putJson('api/results.json', results());
putJson('api/consumption.json', consumption());
const runs = listRuns();
putJson('api/runs.json', runs.map((r) => ({ ...r, metrics: runMetrics(r.id) })));
for (const r of runs) {
  const t = runTests(r.id);
  putJson(`api/runs/${r.id}/tests.json`, t);
  putJson(`api/runs/${r.id}/manifest.json`, runManifest(r.id) ?? null);
  putJson(`api/runs/${r.id}/verification.json`, verification(r.id));
  for (const file of t?.files ?? []) { const s = runSource(r.id, file); if (s !== null) put(`api/runs/${r.id}/source/${file}.txt`, clean(s)); }
}
console.log(`static demo written to ${out}`);
