# Standalone extraction notes

Extracted from the Kajuju repository: `qe-accelerator/` and `.claude/skills/` from commit `9a5565d` (branch `qe-accelerator`); `tests/integration/` and the `qe:*`/`test:integration` scripts from `bbb4a32` (branch `experiment/e1-gap-closure`). No Git history was copied. Layout, the `adapters/kajuju` name and the fictional property data are unchanged.

## What changed

| Item | Change |
|---|---|
| `package.json`, `package-lock.json`, `.nvmrc`, `.gitignore`, `tsconfig.json`, `vercel.json` | New. Pinned `@playwright/test` 1.58.2, `typescript` 5.9.3, `@types/node` 22.19.15 (versions from the original lockfile). `dotenv` is not needed. |
| `playwright.config.ts` | Reduced to the `integration` project; project settings preserved. The original's other projects, base URL and dotenv were Kajuju-site only. |
| `qe-accelerator/cli.mjs` | `FROZEN` uses `manifest.standalone.json` when present (not a frozen file). |
| `qe-accelerator/ui/build-demo.mjs` | New. Static build for Vercel. Not a frozen file. |
| `README.md`, `docs/developer-notes.md` | Updated for standalone setup. |
| `ui/screenshots/` | Regenerated from the final UI (`verify.mjs --screenshots`). |

No evidence, fault set, verification code, generated test or acceptance rule was modified.

## Frozen hashes

`evaluation/frozen/manifest.json` is the original freeze, unmodified. Of its 59 protected hashes, 58 still match byte for byte. The one exception is `playwright.config.ts`, which cannot stay identical once reduced:

| File | Original SHA-256 | Standalone SHA-256 |
|---|---|---|
| `playwright.config.ts` | `257947cfa7ba8b75e9e29b4b263c9f3b0e7c481750839b1a8be85d109f2ada6f` | `c7d89ee0…` (full value in `manifest.standalone.json`) |

`evaluation/frozen/manifest.standalone.json` is the derived manifest: identical except for that hash, and labelled `"derived": true`. Fault set hashes and acceptance rules are unchanged. The root config only selects which tests Playwright runs; it does not affect fault definitions, expected outcomes or gate logic.

Recorded evidence, including `selftest-result.json` and `preflight.json`, is the original; its `gitCommit` and `node` fields describe the original environment (Node 25.4.0).

## Verification (Node 24.13.0)

See the README for commands. Recorded in the completion report: integration tests, preflight, selftest, 126 UI checks and the static build.

## Vercel settings

Framework preset: Other. Build command: `npm run build:demo`. Output directory: `dist`. Install command: from `vercel.json` (`--omit=dev`, no packages needed). Node.js version: 24.x. No environment variables, no serverless functions. The demo displays recorded results, not live runs.
