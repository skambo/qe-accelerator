import ts from 'typescript';
import { createHash } from 'node:crypto';

/**
 * Static safety and quality check for a generated spec file. It runs BEFORE any generated code is executed.
 * It is an allowlist on imports plus a denylist on dangerous identifiers, not a sandbox. Execution itself
 * is limited to a localhost simulator by the simulator fixture, and verifySearch refuses non-localhost URLs.
 */
const ALLOWED_IMPORTS = new Set(['@playwright/test', '../fixtures', '../check', '../support/oracle']);
const FORBIDDEN_IDENTIFIERS = new Set([
  'process', 'require', 'eval', 'Function', 'globalThis', 'global', 'fetch', 'XMLHttpRequest', 'WebSocket',
  'module', 'exports', '__dirname', '__filename', 'Deno', 'Bun', 'EventSource', 'importScripts',
]);
const FORBIDDEN_TEST_MODIFIERS = new Set(['skip', 'fixme', 'fail', 'only', 'slow']);

export function staticCheck(source, fileName, findingCodes) {
  const reasons = [];
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS);
  let expectCalls = 0;
  let nonTrivialExpect = 0;
  const referencedCodes = new Set();

  const visit = (node) => {
    if (ts.isImportDeclaration(node)) {
      const spec = node.moduleSpecifier.text;
      if (!ALLOWED_IMPORTS.has(spec)) reasons.push(`forbidden import "${spec}"`);
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      reasons.push('re-export from another module is not allowed');
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      reasons.push('dynamic import is not allowed');
    } else if (ts.isMetaProperty(node)) {
      reasons.push('import.meta is not allowed');
    } else if (ts.isIdentifier(node) && FORBIDDEN_IDENTIFIERS.has(node.text)) {
      // property names such as `x.process` are harmless, a bare identifier is not
      const p = node.parent;
      const isPropName = (ts.isPropertyAccessExpression(p) && p.name === node) || (ts.isPropertyAssignment(p) && p.name === node);
      if (!isPropName) reasons.push(`forbidden identifier "${node.text}"`);
    } else if (ts.isPropertyAccessExpression(node)) {
      const name = node.name.text;
      if (name === 'constructor' || name === '__proto__') reasons.push(`forbidden property "${name}"`);
      if (ts.isIdentifier(node.expression) && node.expression.text === 'test' && FORBIDDEN_TEST_MODIFIERS.has(name)) reasons.push(`test.${name} is not allowed`);
      if (ts.isIdentifier(node.expression) && node.expression.text === 'request') reasons.push('direct use of the request fixture is not allowed, call verifySearch instead');
    } else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'expect') {
      expectCalls++;
      const arg = node.arguments[0];
      const literal = arg && (ts.isLiteralExpression(arg) || arg.kind === ts.SyntaxKind.TrueKeyword || arg.kind === ts.SyntaxKind.FalseKeyword || arg.kind === ts.SyntaxKind.NullKeyword);
      if (!literal) nonTrivialExpect++;
    } else if (ts.isStringLiteralLike(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (/https?:\/\//i.test(node.text)) reasons.push('URL literal is not allowed');
      for (const c of findingCodes) if (node.text === c) referencedCodes.add(c);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);

  if (expectCalls === 0) reasons.push('no expect() assertion');
  else if (nonTrivialExpect === 0) reasons.push('every expect() asserts on a literal (trivial)');
  return { ok: reasons.length === 0, reasons: [...new Set(reasons)], referencedCodes: [...referencedCodes].sort() };
}

/** Source of the test(...) call that starts on `line` (1-based), or null. Used for duplicate detection. */
export function testSourceAt(source, fileName, line) {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS);
  let found = null;
  const visit = (node) => {
    if (found) return;
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'test') {
      const start = sf.getLineAndCharacterOfPosition(node.getStart()).line + 1;
      if (start === line) found = node;
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found ? found.getText(sf) : null;
}

/** Normalised fingerprint of a test body: comments, whitespace and the title are ignored. */
export function fingerprint(testSource) {
  if (!testSource) return null;
  const sf = ts.createSourceFile('x.ts', testSource, ts.ScriptTarget.ES2022, true);
  const call = sf.statements[0]?.expression;
  const parts = call?.arguments ? call.arguments.slice(1).map((a) => a.getText(sf)) : [testSource];
  const norm = parts.join(' ').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').replace(/\s+/g, '');
  return createHash('sha256').update(norm).digest('hex');
}

export const usesFixedFaultFixture = (testSource) => /\b(brokenSim|goodSim)\b/.test(testSource ?? '');
