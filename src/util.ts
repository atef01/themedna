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
export function readJson<T = any>(p: string): T | null {
  try { return JSON.parse(fs.readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '')); } catch { return null; }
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
