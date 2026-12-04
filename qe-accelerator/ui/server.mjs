import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clean, consumption, coverage, listRuns, overview, results, runManifest, runMetrics, runSource, runTests, verification, walkthrough } from './data.mjs';

/**
 * Local read-only interface server. Built-in modules only, bound to 127.0.0.1, GET only.
 * Static files come from a fixed allowlist. API responses are built by data.mjs from allowlisted evidence
 * and scrubbed by clean(). No request value is ever used as a file path: run ids and file names are
 * validated against directory listings inside data.mjs.
 */
const HERE = dirname(fileURLToPath(import.meta.url));
const STATIC = { '/': ['index.html', 'text/html; charset=utf-8'], '/index.html': ['index.html', 'text/html; charset=utf-8'], '/app.css': ['app.css', 'text/css; charset=utf-8'], '/app.js': ['app.js', 'text/javascript; charset=utf-8'] };
const HEADERS = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cache-control': 'no-store', 'content-security-policy': "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" };

const json = (res, status, body) => { res.writeHead(status, { ...HEADERS, 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(clean(body))); };
const notFound = (res) => json(res, 404, { error: 'not found' });
const RUN = '(pilot|formal)-(B|C)-\\d+';

const routes = [
  [/^\/api\/overview$/, () => overview()],
  [/^\/api\/coverage$/, () => coverage()],
  [/^\/api\/walkthrough$/, () => walkthrough()],
  [/^\/api\/results$/, () => results()],
  [/^\/api\/consumption$/, () => consumption()],
  [/^\/api\/runs$/, () => listRuns().map((r) => ({ ...r, metrics: runMetrics(r.id) }))],
  [new RegExp(`^/api/runs/(${RUN})/tests$`), (m) => runTests(m[1])],
  [new RegExp(`^/api/runs/(${RUN})/manifest$`), (m) => runManifest(m[1])],
  [new RegExp(`^/api/runs/(${RUN})/verification$`), (m) => verification(m[1])],
];

export function handler(req, res) {
  if (req.method !== 'GET') { res.writeHead(405, { ...HEADERS, allow: 'GET' }); return res.end(); }
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');
  const path = url.pathname;
  if (STATIC[path]) {
    const [file, type] = STATIC[path];
    res.writeHead(200, { ...HEADERS, 'content-type': type });
    return res.end(readFileSync(join(HERE, 'public', file)));
  }
  const src = new RegExp(`^/api/runs/(${RUN})/source$`).exec(path);
  if (src) {
    const text = runSource(src[1], url.searchParams.get('file') ?? '');
    if (text === null) return notFound(res);
    res.writeHead(200, { ...HEADERS, 'content-type': 'text/plain; charset=utf-8' });
    return res.end(clean(text));
  }
  for (const [re, fn] of routes) {
    const m = re.exec(path);
    if (!m) continue;
    try { const body = fn(m); return body === null || body === undefined ? notFound(res) : json(res, 200, body); } catch { return json(res, 500, { error: 'evidence could not be read' }); }
  }
  return notFound(res);
}

export function start(port = Number(process.env.QE_UI_PORT ?? 4173)) {
  const server = createServer(handler);
  return new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', () => resolve(server)); });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = await start();
  console.log(`QE Accelerator interface (read only): http://127.0.0.1:${server.address().port}/`);
}
