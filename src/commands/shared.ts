import fs from 'node:fs';
import path from 'node:path';
import { docFiles } from '../adapters/render.js';
import { resolveTargets } from '../adapters/index.js';
import type { OutFile } from '../adapters/types.js';
import type { Dna } from '../dna.js';
import type { Profile } from '../config.js';

export const START = '<!-- themedna:start -->';
export const END = '<!-- themedna:end -->';

export function applyMarkers(existing: string, block: string): string {
  const wrapped = `${START}\n${block.trimEnd()}\n${END}`;
  if (!existing) return wrapped + '\n';
  const s = existing.indexOf(START), e = existing.indexOf(END);
  if (s >= 0 && e > s) return existing.slice(0, s) + wrapped + existing.slice(e + END.length);
  return existing.trimEnd() + '\n\n' + wrapped + '\n';
}

export interface Planned { path: string; abs: string; final: string; changed: boolean; isNew: boolean }

export function plan(dna: Dna, targets: string | string[], outDir: string, docs = true, profile: Profile = 'standard'): Planned[] {
  const files: OutFile[] = [...resolveTargets(targets).flatMap(a => a.render(dna, profile)), ...(docs ? docFiles(dna) : [])];
  return files.map(f => {
    const abs = path.join(outDir, f.path);
    const existing = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : '';
    const final = f.merge ? applyMarkers(existing, f.content) : f.content;
    return { path: f.path, abs, final, changed: existing !== final, isNew: !fs.existsSync(abs) };
  });
}

export function apply(planned: Planned[]) {
  for (const p of planned) {
    if (!p.changed) continue;
    fs.mkdirSync(path.dirname(p.abs), { recursive: true });
    fs.writeFileSync(p.abs, p.final);
  }
}
