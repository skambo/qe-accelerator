import { readFileSync } from 'node:fs';
import { sep } from 'node:path';
import { stripAnsi } from './util.mjs';

/**
 * Reads a Playwright JSON report into flat test records. A failure counts as an ASSERTION failure only when
 * the error location is inside the test file itself and the code frame points at an expect matcher call.
 * Anything else (timeouts, thrown errors from helpers, setup failures) is an ERROR and is never counted as
 * detection of a fault.
 */
const MATCHER_FRAME = /^\s*>\s*\d+\s*\|.*\.(?:not\.)?to[A-Z]\w*\(|^\s*>\s*\d+\s*\|\s*expect\(/m;

export function parseReport(file, testDir) {
  const report = JSON.parse(readFileSync(file, 'utf8'));
  const tests = [];
  const walk = (suite) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        const res = t.results?.[t.results.length - 1];
        const status = res?.status ?? t.status ?? 'unknown';
        const err = res?.errors?.[0];
        const message = stripAnsi(err?.message ?? '');
        let kind = 'error';
        if (status === 'passed') kind = 'pass';
        else if (status === 'skipped') kind = 'skipped';
        else if (status === 'failed' && err) {
          const loc = err.location?.file ?? '';
          const inTestFile = loc.startsWith(testDir + sep) && loc.endsWith(spec.file.split('/').pop());
          if (inTestFile && MATCHER_FRAME.test(message)) kind = 'assertion';
        }
        tests.push({
          file: spec.file,
          line: spec.line,
          title: spec.title,
          tags: (spec.tags ?? []).map((x) => x.replace(/^@/, '')),
          status,
          kind,
          durationMs: res?.duration ?? 0,
          errorSummary: message.split('\n')[0].slice(0, 240),
        });
      }
    }
    for (const s of suite.suites ?? []) walk(s);
  };
  for (const s of report.suites ?? []) walk(s);
  const unexpectedErrors = (report.errors ?? []).map((e) => stripAnsi(e.message).split('\n')[0].slice(0, 240));
  return { tests, unexpectedErrors, durationMs: report.stats?.duration ?? 0 };
}

export function parseRequestLog(text) {
  const byTest = new Map();
  for (const line of text.split('\n').filter(Boolean)) {
    const r = JSON.parse(line);
    const key = `${r.checkIn}|${r.checkOut}|${r.adults}`;
    if (!byTest.has(r.test)) byTest.set(r.test, new Set());
    byTest.get(r.test).add(key);
  }
  return byTest;
}
