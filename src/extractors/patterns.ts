import type { Ctx } from '../context.js';
import type { Dna } from '../dna.js';
import { head } from '../util.js';

export function extractPatterns(ctx: Ctx): Dna['patterns'] {
  const count = new Map<string, number>();
  let hex = 0, arbitrary = 0;
  for (const s of ctx.src) {
    for (const m of s.text.matchAll(/(?:className|class)\s*=\s*(?:"([^"]*)"|\{?\s*[`'"]([^`'"]*)[`'"])/g))
      for (const c of (m[1] ?? m[2] ?? '').split(/\s+/)) if (c && !c.includes('${')) count.set(c, (count.get(c) ?? 0) + 1);
    hex += (s.text.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) ?? []).length;
    arbitrary += (s.text.match(/\b[\w-]+-\[[^\]]+\]/g) ?? []).length;
  }
  const layout = ctx.src.find(s => /(^|\/)app\/layout\.[tj]sx$/.test(s.rel) || /app\.component\.(html|ts)$/.test(s.rel));
  return {
    topClasses: [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40),
    layoutFile: layout?.rel,
    layoutSnippet: layout ? head(layout.text, 40) : undefined,
    antiPatterns: { hardcodedColors: hex, arbitraryValues: ctx.isTailwind ? arbitrary : 0 },
  };
}
