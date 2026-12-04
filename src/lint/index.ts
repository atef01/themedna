import { loadConfig } from '../config.js';
import { buildCtx } from '../context.js';
import type { Dna } from '../dna.js';
import { readDna } from '../dna.js';
import { extractAll } from '../extractors/index.js';
import { selectorLabel } from '../util.js';
import fs from 'node:fs';
import path from 'node:path';

export type Severity = 'error' | 'warn' | 'off';
export interface Finding {
  file: string; line: number; col: number;
  rule: string; severity: 'error' | 'warn';
  message: string; suggestion?: string; match?: string;
}
export interface LintResult { findings: Finding[]; filesScanned: number }

export const RULE_IDS = ['hardcoded-color', 'arbitrary-value', 'prefer-component', 'unknown-token'];
const DEFAULTS: Record<string, Severity> = { 'hardcoded-color': 'error', 'arbitrary-value': 'warn', 'prefer-component': 'warn', 'unknown-token': 'error' };
const IGNORED_VAR_PREFIX = /^--(tw|radix|mat|mdc|cdk|next|swiper|framer)-/;
const NATIVE_TO_DS = ['button', 'input', 'select', 'textarea', 'table'];
const VARIANT_PREFIX = /^(data|aria|has|supports|nth|group|peer|in|not|min|max)$/;
const IDIOMATIC_PROP = /^(grid-cols|grid-rows|auto-cols|auto-rows|transition|translate-x|translate-y|duration|delay|ease|content|will-change|aspect|animate|columns)$/;
const COLOR_KEY = /(color|colour|fill|stroke|background|bg|border|shadow|outline|caret|accent|tint|gradient|ring)['"]?\s*[:=]\s*\{?\s*["'`]$/i;

// ---------- helpers ----------
const globToRe = (g: string) => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/?/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '(?:.*/)?') + '$');

function normHex(h: string): string {
  let x = h.slice(1).toLowerCase();
  if (x.length <= 4) x = x.split('').map(c => c + c).join('');
  return '#' + x.slice(0, 6);
}
function rgbToHex(fn: string, args: string): string | null {
  if (!/^rgba?$/.test(fn)) return null;
  const n = args.split(/[,\s/]+/).filter(Boolean).slice(0, 3).map(Number);
  if (n.length < 3 || n.some(v => !Number.isInteger(v) || v < 0 || v > 255)) return null;
  return '#' + n.map(v => v.toString(16).padStart(2, '0')).join('');
}

const dirRe = /themedna-ignore-(next-line|line)\b(.*)$/;
function suppressed(lines: string[], i: number, rule: string): boolean {
  const check = (s: string | undefined, kind: string) => {
    const m = s?.match(dirRe);
    if (!m || m[1] !== kind) return false;
    const ids = (m[2].split(/\*\/|-->|\}/)[0].match(/[a-z]+(?:-[a-z]+)*/g) ?? []).filter(x => RULE_IDS.includes(x));
    return ids.length === 0 || ids.includes(rule);
  };
  return check(lines[i], 'line') || check(lines[i - 1], 'next-line');
}

// ---------- main ----------
export async function lintProject(rootDir: string, opts: { paths?: string[]; dnaFile?: string } = {}): Promise<LintResult> {
  const root = path.resolve(rootDir);
  const config = loadConfig(root);
  const dna: Dna = opts.dnaFile ? readDna(path.resolve(opts.dnaFile)) : (await extractAll(root)).dna;
  const ctx = buildCtx(root, config);
  const sev = { ...DEFAULTS, ...(config.lint?.rules ?? {}) };
  const allowColors = new Set((config.lint?.allowColors ?? []).map(c => (c.startsWith('#') ? normHex(c) : c.toLowerCase())));
  const ignoreRes = (config.lint?.ignore ?? []).map(globToRe);

  // token lookups
  const colorByHex = new Map<string, { name: string; utility?: string }>();
  const tokenNames = new Set<string>();
  const tokenSources = new Set<string>(dna.stack.tailwindConfig ? [dna.stack.tailwindConfig] : []);
  for (const t of dna.tokens) {
    tokenNames.add(t.name);
    tokenSources.add(t.source);
    for (const v of [t.values.default, t.values.dark]) if (v && /^#[0-9a-fA-F]{3,8}$/.test(v.trim())) colorByHex.set(normHex(v.trim()), { name: t.name, utility: t.utility });
  }
  // design-system components usable as replacements for native elements
  const dsByTag = new Map<string, { label: string; file: string; imp: string }>();
  for (const c of dna.components) {
    const base = c.name.replace(/Component$/, '').toLowerCase();
    if (NATIVE_TO_DS.includes(base)) dsByTag.set(base, { label: c.framework === 'angular' ? selectorLabel(c.selector ?? c.name) : `<${c.name}>`, file: c.file, imp: c.importPath });
  }

  // files to scan
  let files = ctx.files.filter(f => /\.(tsx|jsx|ts|html|css|scss|sass|less)$/.test(f)
    && !/\.(spec|test|stories|d)\.[tj]sx?$/.test(f) && !/\.config\.[cm]?[jt]s$/.test(f));
  if (opts.paths?.length) {
    const abs = opts.paths.map(p => (fs.existsSync(path.resolve(p)) ? path.resolve(p) : path.resolve(root, p)));
    const missing = opts.paths.filter((_, i) => !fs.existsSync(abs[i]));
    if (missing.length) throw new Error(`Path not found: ${missing.join(', ')}`);
    files = files.filter(f => abs.some(a => f === a || f.startsWith(a + path.sep)));
  }
  files = files.filter(f => !tokenSources.has(ctx.rel(f)) && !ignoreRes.some(r => r.test(ctx.rel(f))));

  const knownVars = new Set<string>();
  for (const f of ctx.files) {
    if (!/\.(tsx|jsx|ts|html|css|scss|sass|less)$/.test(f)) continue;
    const txt = fs.readFileSync(f, 'utf8');
    for (const m of txt.matchAll(/(--[\w-]+)\s*:/g)) knownVars.add(m[1]);
    for (const m of txt.matchAll(/["'`](--[\w-]+)["'`]\s*:/g)) knownVars.add(m[1]);
    for (const m of txt.matchAll(/setProperty\(\s*["'`](--[\w-]+)["'`]/g)) knownVars.add(m[1]);
    for (const m of txt.matchAll(/variable\s*:\s*["'`](--[\w-]+)["'`]/g)) knownVars.add(m[1]);
  }

  const findings: Finding[] = [];
  const add = (f: Finding, lines: string[]) => { if (sev[f.rule] !== 'off' && !suppressed(lines, f.line - 1, f.rule)) findings.push({ ...f, severity: sev[f.rule] === 'warn' ? 'warn' : 'error' }); };

  for (const file of files) {
    const rel = ctx.rel(file);
    const text = fs.readFileSync(file, 'utf8');
    const lines = text.split('\n');
    const isMarkup = /\.(tsx|jsx|ts|html)$/.test(file);
    const isStyle = /\.(css|scss|sass|less)$/.test(file);
    const isDsPrimitiveDir = /(^|\/)(ui|primitives|atoms)\//i.test(rel);
    const skipPrimitive = isDsPrimitiveDir && !config.lint?.checkPrimitives;

    lines.forEach((line, i) => {
      const t = line.trim();
      if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*') || t.startsWith('<!--')) return;
      const at = (idx: number) => ({ file: rel, line: i + 1, col: idx + 1 });

      // 1. hard-coded colors + 2. Tailwind arbitrary values (skipped in primitive dirs unless checkPrimitives)
      if (!skipPrimitive) {
      // 1. hard-coded colors
      for (const m of line.matchAll(/(?<![\w&])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g)) {
        const before = line.slice(0, m.index);
        if (/(href|routerLink|fragment|\bid|\bfor|\bto|url\()\s*[=(:]?\s*\{?\s*["'`]?$/i.test(before)) continue; // anchors / svg refs
        if (/^#\d+$/.test(m[0]) && !(isStyle || /\[$/.test(before) || COLOR_KEY.test(before) || /[:(]\s*$/.test(before))) continue;
        const hex = normHex(m[0]);
        if (allowColors.has(hex)) continue;
        const tok = colorByHex.get(hex);
        add({ ...at(m.index!), rule: 'hardcoded-color', severity: 'error', message: `Hard-coded color "${m[0]}"`,
          suggestion: tok ? `matches token ${tok.name}${tok.utility ? ` — use "${tok.utility}"` : ''}` : 'use a color token instead' }, lines);
      }
      for (const m of line.matchAll(/\b(rgba?|hsla?|hwb|oklch|oklab)\(([^)]*)\)/g)) {
        if (/var\(|\$|@|\$\{/.test(m[2])) continue;
        const hex = rgbToHex(m[1], m[2]);
        if (hex && allowColors.has(hex)) continue;
        const tok = hex ? colorByHex.get(hex) : undefined;
        add({ ...at(m.index!), rule: 'hardcoded-color', severity: 'error', message: `Hard-coded color "${m[0]}"`,
          suggestion: tok ? `matches token ${tok.name}${tok.utility ? ` — use "${tok.utility}"` : ''}` : 'use a color token instead' }, lines);
      }

      // 2. Tailwind arbitrary values
      if (isMarkup && ctx.isTailwind) {
        for (const m of line.matchAll(/(?<![\w[-])([a-z][\w:-]*?)-\[([^\]\s]+)\]/g)) {
          const prefix = m[1], val = m[2];
          if (VARIANT_PREFIX.test(prefix.split(/[-:]/).pop() ?? '')) continue;
          if (IDIOMATIC_PROP.test(prefix.split(':').pop() ?? '')) continue;
          if (/^(#|rgba?\(|hsla?\(|oklch\()/.test(val) || /var\(|calc\(|url\(/.test(val) || /^(inherit|auto|initial|unset)$/.test(val)) continue;
          add({ ...at(m.index!), rule: 'arbitrary-value', severity: 'warn', message: `Arbitrary value "${m[0]}"`, match: m[0],
            suggestion: 'use a standard utility or a spacing/size token' }, lines);
        }
      }
      }

      // 3. native element where a design-system component exists
      if (isMarkup && !isDsPrimitiveDir) {
        for (const m of line.matchAll(/<(button|input|select|textarea|table)(?=[\s>/])/g)) {
          const ds = dsByTag.get(m[1]);
          if (!ds || ds.file === rel) continue;
          if (m[1] === 'input') {
            const slice = lines.slice(i, i + 4).join(' ');
            const end = slice.indexOf('>');
            const tagText = end >= 0 ? slice.slice(0, end + 1) : slice;
            if (/type\s*=\s*\{?["'](hidden|file|checkbox|radio|range|color|image|reset|submit|button)["']/i.test(tagText)) continue;
          }
          add({ ...at(m.index!), rule: 'prefer-component', severity: 'warn', message: `Native <${m[1]}>`, suggestion: `use ${ds.label} from "${ds.imp}"` }, lines);
        }
      }

      // 4. unknown CSS variable (typo?)
      for (const m of line.matchAll(/var\(\s*(--[\w-]+)/g)) {
        const name = m[1];
        const next = line[m.index! + m[0].length];
        if (next === '$' || name.endsWith('-')) continue;
        if (tokenNames.has(name) || knownVars.has(name) || IGNORED_VAR_PREFIX.test(name)) continue;
        add({ ...at(m.index!), rule: 'unknown-token', severity: 'error', message: `Unknown token "${name}"`, suggestion: 'not defined in the theme — typo?' }, lines);
      }
    });
  }
  findings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.col - b.col);
  return { findings, filesScanned: files.length };
}
