import path from 'node:path';
import type { Ctx } from '../context.js';
import type { Component, Page } from '../dna.js';
import { balanced, escapeRe, head, read, selectorUsageRe } from '../util.js';
import { extractComponentsAST } from './components-ast.js';

type Prop = Component['props'][number];

function parseVariants(t: string): Record<string, string[]> {
  const vi = t.search(/variants\s*:\s*\{/);
  if (vi < 0) return {};
  const block = balanced(t, t.indexOf('{', vi));
  const res: Record<string, string[]> = {};
  const re = /["']?([\w-]+)["']?\s*:\s*\{/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(block))) {
    const s = m.index + m[0].length - 1, inner = balanced(block, s);
    res[m[1]] = [...inner.matchAll(/(?:^|[,{])\s*["']?([\w-]+)["']?\s*:/gm)].map(x => x[1]);
    re.lastIndex = s + inner.length + 2;
  }
  return res;
}
function angularApi(t: string): Prop[] {
  const inputs: Prop[] = [
    ...[...t.matchAll(/@Input\(([^)]*)\)\s*(\w+)([!?])?\s*(?::\s*([^;=\n]+))?/g)].map(m => ({
      name: m[2], type: (m[4] ?? 'any').trim(), isRequired: /required\s*:\s*true/.test(m[1]) || m[3] === '!', kind: 'input' as const })),
    ...[...t.matchAll(/(\w+)\s*=\s*input(\.required)?(?:<([^>(]+)>)?\(/g)].map(m => ({
      name: m[1], type: m[3] ?? 'inferred', isRequired: !!m[2], kind: 'input' as const })),
  ];
  const outputs: Prop[] = [
    ...[...t.matchAll(/@Output\(\)\s*(\w+)/g)].map(m => ({ name: m[1], type: 'EventEmitter', isRequired: false, kind: 'output' as const })),
    ...[...t.matchAll(/(\w+)\s*=\s*output(?:<([^>(]+)>)?\(/g)].map(m => ({
      name: m[1], type: m[2] ?? 'void', isRequired: false, kind: 'output' as const })),
  ];
  return [...inputs, ...outputs];
}

export function extractComponents(ctx: Ctx): { components: Component[]; pages: Page[] } {
  const dirs = ['components?', 'ui', 'shared', 'elements', 'primitives', 'widgets', 'atoms', 'molecules', ...(ctx.config.componentDirs ?? [])];
  const COMP_DIR = new RegExp(`(${dirs.map(escapeRe).join('|')})/`, 'i');
  const PAGE_DIR = /(^|\/)(app|pages?|views?|features?|routes?)\//i;

  const alias = Object.entries<string[]>(ctx.tsconfig.compilerOptions?.paths ?? {}).find(([k]) => k === '@/*' || k === '~/*');
  const importPath = (rel: string) => {
    const noExt = rel.replace(/\.(tsx|jsx|ts)$/, '');
    if (!alias) return noExt;
    const base = path.resolve(ctx.root, ctx.tsconfig.compilerOptions.baseUrl ?? '.', alias[1][0].replace(/\*$/, ''));
    return alias[0].replace(/\*$/, '') + path.relative(base, path.join(ctx.root, noExt)).split(path.sep).join('/');
  };

  const components: Component[] = [];
  const pages: Page[] = [];
  const reactFiles: { abs: string; rel: string; text: string }[] = [];

  for (const s of ctx.src) {
    const base = path.basename(s.rel);
    if (/\.component\.ts$/.test(base)) {
      const cls = s.text.match(/export\s+class\s+(\w+)/)?.[1];
      if (!cls) continue;
      const selector = s.text.match(/selector:\s*['"]([^'"]+)['"]/)?.[1];
      if (/(pages?|views?|features?|routes?)\//i.test(s.rel) && !COMP_DIR.test(s.rel)) {
        pages.push({ file: s.rel, snippet: head(s.text, 50) });
      } else {
        components.push({ name: cls, framework: 'angular', file: s.rel, importPath: importPath(s.rel), selector, props: angularApi(s.text), variants: {} });
      }
    } else if (/\.(tsx|jsx)$/.test(base)) {
      const isRoute = /^(page|layout|template|loading|error|not-found|route)\.[tj]sx$/.test(base);
      if (isRoute || (PAGE_DIR.test(s.rel) && !COMP_DIR.test(s.rel))) {
        if (/^page\.[tj]sx$/.test(base) || /(^|\/)pages\//.test(s.rel)) pages.push({ file: s.rel, snippet: head(s.text, 50) });
        continue;
      }
      if (!COMP_DIR.test(s.rel)) continue;
      // React/Next.js components are extracted via the TypeScript AST (ts-morph).
      reactFiles.push({ abs: s.f, rel: s.rel, text: s.text });
    }
  }

  // AST-based component extraction for React/Next.js (exact props, defaults, JSDoc).
  const astComponents = extractComponentsAST(reactFiles.map(r => r.abs));
  for (const c of astComponents) {
    const rf = reactFiles.find(r => r.abs === c.file);
    if (!rf) continue;
    c.file = rf.rel;
    c.importPath = importPath(rf.rel);
    c.variants = parseVariants(rf.text);
    components.push(c);
  }

  // Attach a real usage example from elsewhere in the codebase
  for (const c of components) {
    const re = c.framework === 'angular'
      ? (c.selector ? selectorUsageRe(c.selector) : null)
      : new RegExp(`<${escapeRe(c.name)}\\b[^>]*?(?:/>|>[\\s\\S]{0,200}?</${escapeRe(c.name)}>)`);
    if (!re) continue;
    for (const s of ctx.src) {
      if (s.rel === c.file) continue;
      const m = s.text.match(re);
      if (m) { c.example = { code: m[0].slice(0, 400), file: s.rel }; break; }
    }
  }
  return { components, pages };
}
