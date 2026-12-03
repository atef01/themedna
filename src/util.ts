import fs from 'node:fs';
import path from 'node:path';

export const IGNORE = new Set(['node_modules', '.next', 'dist', '.git', '.angular', 'build', 'coverage', 'out', '.turbo', '.cache', 'storybook-static', 'themedna']);

export function walk(dir: string, ignore: Set<string>, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ignore.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, ignore, out); else out.push(p);
  }
  return out;
}
export const read = (f: string): string => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
export function stripJsonc(src: string): string {
  let out = '', i = 0, inStr = false;
  src = src.replace(/^\uFEFF/, '');
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    if (inStr) { out += c; if (c === '\\') { out += n ?? ''; i += 2; continue; } if (c === '"') inStr = false; i++; continue; }
    if (c === '"') { inStr = true; out += c; i++; continue; }
    if (c === '/' && n === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && n === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i += 2; continue; }
    out += c; i++;
  }
  return out.replace(/,(\s*[}\]])/g, '$1');
}
export function readJson<T = any>(p: string): T | null {
  try { return JSON.parse(stripJsonc(fs.readFileSync(p, 'utf8'))); } catch { return null; }
}
export const kebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/[\s_.]+/g, '-').toLowerCase();
export const uniq = <T>(a: T[]) => [...new Set(a)];
export const esc = (s: unknown) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ').trim();
export const head = (t: string, n: number) => t.split('\n').slice(0, n).join('\n');
/** Returns the text between the `{` at index i and its matching `}`. */
export function balanced(t: string, i: number): string {
  let d = 0;
  for (let k = i; k < t.length; k++) {
    if (t[k] === '{') d++;
    else if (t[k] === '}' && --d === 0) return t.slice(i + 1, k);
  }
  return t.slice(i + 1);
}

export const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Regex that finds one usage of an Angular selector (element, [attr], or el[attr]) in templates. */
export function selectorUsageRe(selector: string): RegExp | null {
  const sel = selector.split(',')[0].trim();
  const el = sel.match(/^([a-z][\w-]*)$/i);
  if (el) {
    const t = escapeRe(el[1]);
    return new RegExp(`<${t}\\b[^>]*?(?:/>|>[\\s\\S]{0,200}?</${t}>)`);
  }
  const at = sel.match(/^([a-z][\w-]*)?\[([\w-]+)(?:[~|^$*]?=[^\]]*)?\]$/i);
  if (at) {
    const tag = at[1] ? escapeRe(at[1]) : '[\\w-]+';
    return new RegExp(`<(${tag})\\b[^>]*?\\b${escapeRe(at[2])}\\b[^>]*?(?:/>|>[\\s\\S]{0,200}?</\\1>)`);
  }
  return null; // class selectors etc. — skip the example
}

/** Label for an Angular selector: element -> <app-x>, attribute -> [appX] */
export const selectorLabel = (sel: string) =>
  /^[a-z][\w-]*$/i.test(sel.trim()) ? `<${sel.trim()}>` : sel.trim();
