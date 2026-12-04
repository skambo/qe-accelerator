#!/usr/bin/env node
// Test double for `claude`. Writes pre-made drafts into the sandbox generated dir and prints a result JSON.
// Used only to exercise the orchestration offline at zero cost. QE_FAKE_DRAFTS points to a directory of specs.
import { cpSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
const src = process.env.QE_FAKE_DRAFTS;
const dest = join(process.cwd(), 'tests/integration/generated');
mkdirSync(dest, { recursive: true });
const only = process.env.QE_FAKE_ONLY ? process.env.QE_FAKE_ONLY.split(',') : null;
for (const f of readdirSync(src).filter((x) => x.endsWith('.spec.ts') && (!only || only.includes(x)))) cpSync(join(src, f), join(dest, f));
console.log(JSON.stringify({ type: "result", total_cost_usd: 0.01, num_turns: 3, duration_ms: 1000, is_error: false, usage: { input_tokens: 100, output_tokens: 50 }, result: 'fake', structured_output: { tests: [], skipped: [] } }));
