import path from 'node:path';
import type { Ctx } from '../context.js';
import type { Component, Page } from '../dna.js';
import { balanced, escapeRe, head, kebab, selectorUsageRe } from '../util.js';
import { extractAngularComponentsAST } from './angular-ast.js';
import { extractComponentsAST } from './components-ast.js';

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

/** Build a regex to find React component usage: <Name followed by whitespace, > or /> */
function reactUsageRe(name: string): RegExp {
  return new RegExp(`<${escapeRe(name)}\\b[^>]*?(?:/>|>)`);
}

/** Build a regex to find Angular selector usage */
function angularUsageRe(selector: string): RegExp | null {
  return selectorUsageRe(selector);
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
  const angularFiles: { abs: string; rel: string; text: string }[] = [];

  for (const s of ctx.src) {
    const base = path.basename(s.rel);
    if (/\.ts$/.test(base) && !/\.d\.ts$/.test(base) && s.text.includes('@Component')) {
      // Angular components are extracted via the TypeScript AST (ts-morph) + @angular/compiler.
      if (/(pages?|views?|features?|routes?)\//i.test(s.rel) && !COMP_DIR.test(s.rel)) {
        pages.push({ file: s.rel, snippet: head(s.text, 50) });
      } else {
        angularFiles.push({ abs: s.f, rel: s.rel, text: s.text });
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

  // AST-based component extraction for Angular (exact inputs/outputs, JSDoc, template usage).
  const ngComponents = extractAngularComponentsAST(angularFiles.map(a => a.abs));
  for (const c of ngComponents) {
    const af = angularFiles.find(a => a.abs === c.file);
    if (!af) continue;
    c.file = af.rel;
    c.importPath = importPath(af.rel);
    components.push(c);
  }

  // Attach a real usage example from elsewhere in the codebase
  for (const c of components) {
    const re = c.framework === 'angular'
      ? (c.selector ? selectorUsageRe(c.selector) : null)
      : reactUsageRe(c.name);
    if (!re) continue;
    for (const s of ctx.src) {
      if (s.rel === c.file) continue;
      const m = s.text.match(re);
      if (m) { c.example = { code: m[0].slice(0, 400), file: s.rel }; break; }
    }
  }

  // Count usage: how many OTHER source files use each component
  const allSourceFiles = ctx.src.map(s => s.rel);
  for (const c of components) {
    let count = 0;
    if (c.framework === 'react') {
      const re = reactUsageRe(c.name);
      for (const s of ctx.src) {
        if (s.rel === c.file) continue;
        if (re.test(s.text)) count++;
      }
    } else if (c.framework === 'angular' && c.selector) {
      const re = angularUsageRe(c.selector);
      if (re) {
        for (const s of ctx.src) {
          if (s.rel === c.file) continue;
          if (re.test(s.text)) count++;
        }
      }
    }
    c.usage = count;
  }

  return { components, pages };
}
