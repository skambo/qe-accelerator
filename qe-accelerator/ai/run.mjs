import { spawnSync } from 'node:child_process';
import { authorise, record } from './budget.mjs';
import { assertNoSymlinks, parseStream, scanToolUse } from './scan.mjs';
import { join } from 'node:path';

/** Variables that would silently switch billing or endpoint. The runner refuses to start if any is set. */
export const BILLING_VARS = ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_BASE_URL', 'CLAUDE_CODE_OAUTH_TOKEN', 'CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CODE_USE_VERTEX', 'CLAUDE_CONFIG_DIR'];
const ENV_ALLOW = ['PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'LANG', 'LC_ALL', 'TERM', 'TMPDIR'];

/** Defence in depth: deny common credential and personal-data locations in the real HOME. Not exercised against real files. */
const HOME_DIRS = ['.ssh', '.aws', '.azure', '.gcloud', '.config', '.kube', '.docker', '.gnupg', '.claude', '.zsh_sessions', 'Library/Keychains', 'Library/Cookies', 'Library/Safari', 'Library/Application Support', 'Library/Preferences'];
const HOME_FILES = ['.netrc', '.npmrc', '.git-credentials', '.zsh_history', '.bash_history', '.claude.json'];
export const HOME_DENY = [...HOME_DIRS.map((d) => `Read(~/${d}/**)`), ...HOME_FILES.map((f) => `Read(~/${f})`), 'Edit(~/**)'];

/**
 * Scrubbed environment for the generator: an allowlist, so nothing else (tokens, keys, tool configuration)
 * is inherited. HOME stays the real HOME because the subscription login lives in the macOS login keychain,
 * which a different HOME cannot reach (measured, see README). This is a documented limitation.
 */
export function generatorEnv() {
  const env = {};
  for (const k of ENV_ALLOW) if (process.env[k] !== undefined) env[k] = process.env[k];
  if (process.env.QE_CLAUDE_BIN) for (const k of ['QE_FAKE_DRAFTS', 'QE_FAKE_ONLY']) if (process.env[k]) env[k] = process.env[k]; // offline test double only
  env.CLAUDE_CODE_DISABLE_AUTO_MEMORY = '1';
  return env;
}

/**
 * One headless Claude Code call. Tools are restricted at the source: only Read and Write exist (Read scoped to the sandbox; no Glob or Grep, which cannot be path-scoped reliably),
 * Write is allowed only inside the generated directory, there is no Bash (so no shell reads of anything),
 * no MCP, no web, no slash commands or skills, and no session persistence. Spend is authorised against the
 * ledger before the call and recorded after it.
 */
export function callClaude(root, cfg, { sandboxDir, prompt, systemAppend, model, perCallCapUsd, phase, label, arm, runId, jsonSchema }) {
  const set = BILLING_VARS.filter((v) => process.env[v]);
  if (set.length) return { skipped: true, reason: `billing/endpoint variables set (${set.join(', ')}); refusing to risk a billing switch` };
  const gate = authorise(root, { phase, perCallCapUsd });
  if (!gate.ok) return { skipped: true, reason: gate.reason };
  const bin = process.env.QE_CLAUDE_BIN ?? 'claude';
  const args = [
    '-p', prompt,
    '--model', model,
    '--output-format', 'stream-json', '--verbose',
    '--max-budget-usd', String(perCallCapUsd),
    '--no-session-persistence',
    '--setting-sources', 'project',
    '--strict-mcp-config',
    '--disable-slash-commands',
    '--tools', 'Read,Write',
    '--allowedTools', 'Read(./**)', `Edit(./${cfg.generatedDir}/**)`,
    '--disallowedTools', ...HOME_DENY,
    '--permission-mode', 'default',
  ];
  if (systemAppend) args.push('--append-system-prompt', systemAppend);
  if (jsonSchema) args.push('--json-schema', JSON.stringify(jsonSchema));
  try { assertNoSymlinks(sandboxDir); } catch (e) { return { skipped: true, reason: `sandbox integrity: ${e.message}` }; }
  const t0 = Date.now();
  const r = spawnSync(bin, args, { cwd: sandboxDir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: generatorEnv() });
  const wallMs = Date.now() - t0;
  let out = null;
  const { events, result } = parseStream(r.stdout ?? '');
  out = result;
  const scan = scanToolUse(events, { sandboxDir, generatedDir: join(sandboxDir, cfg.generatedDir), denials: out?.permission_denials });
  let symlinksAfter = null;
  try { assertNoSymlinks(sandboxDir); } catch (e) { symlinksAfter = e.message; }
  const usage = out?.usage ?? {};
  const entry = {
    phase, label, arm, runId, model,
    perCallCapUsd,
    costUsd: out?.total_cost_usd ?? null,
    tokens: { input: usage.input_tokens ?? null, output: usage.output_tokens ?? null, cacheRead: usage.cache_read_input_tokens ?? null, cacheCreate: usage.cache_creation_input_tokens ?? null },
    durationMs: out?.duration_ms ?? wallMs,
    wallMs,
    numTurns: out?.num_turns ?? null,
    isError: out?.is_error ?? (r.status !== 0),
    exitStatus: r.status,
    model: out?.modelUsage ? Object.keys(out.modelUsage) : model,
    permissionDenials: Array.isArray(out?.permission_denials) ? out.permission_denials.length : null,
    toolUse: { permitted: scan.permitted, prohibitedAttempts: scan.prohibitedAttempts, prohibitedSucceeded: scan.prohibitedSucceeded, prohibitedDenied: scan.prohibitedDenied, deniedTotal: scan.deniedTotal },
    symlinksAfter,
  };
  // If the cost could not be read, charge the full reservation so the ledger can never under-count.
  if (entry.costUsd === null) { entry.costUsd = perCallCapUsd; entry.costEstimated = true; }
  record(root, entry);
  return { skipped: false, entry, scan, events, raw: out, structured: out?.structured_output ?? null, resultText: typeof out?.result === 'string' ? out.result : '' };
}
