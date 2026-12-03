import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Ctx } from '../context.js';
import type { Token } from '../dna.js';
import { read } from '../util.js';

type Cat = Token['category'];

export function categorize(name: string, value: string): Cat {
  const s = name.toLowerCase(), v = value.trim();
  if (/^(#[0-9a-f]{3,8}|rgba?\(|hsla?\(|oklch\(|oklab\(|hwb\(|color\()/i.test(v)) return 'color';
  if (/radius|rounded/.test(s)) return 'radius';
  if (/shadow|elevation/.test(s)) return 'shadow';
  if (/font|typeface|family/.test(s)) return 'typography';
  if (/(^|-)(text|leading|tracking|line-height|letter)/.test(s) && /^[\d.]+(rem|px|em|%)?$/.test(v)) return 'typography';
  if (/spacing|space|gap|padding|margin|gutter/.test(s)) return 'spacing';
  if (/duration|ease|transition|animation/.test(s)) return 'motion';
  if (/breakpoint|screen/.test(s)) return 'breakpoints';
  if (/z-?index|(^|-)z-/.test(s)) return 'layering';
  if (/color|background|foreground|primary|secondary|accent|muted|border|ring|destructive|card|popover|input|success|warning|danger|info|surface|brand|chart|sidebar/.test(s)
    || /^\d+(\.\d+)?\s+\d+(\.\d+)?%\s+\d+(\.\d+)?%/.test(v)) return 'color';
  return 'other';
}

const DARK_SEL = /\.dark|\[data-theme=["']?dark|\[data-mode=["']?dark|prefers-color-scheme|\.theme-dark/;

function parseThemeBlock(css: string, file: string, map: Map<string, Token>, add: (name: string, value: string, mode: 'default' | 'dark', source: string, cat?: Cat) => void) {
  const themeMatches = css.matchAll(/@theme\s*\{([^}]*)\}/g);
  for (const m of themeMatches) {
    const block = m[1];
    for (const d of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+)(?:;|$)/g)) {
      add(d[1], d[2], 'default', file);
    }
  }
}

export async function extractTokens(ctx: Ctx): Promise<{ tokens: Token[]; tailwindConfig?: string }> {
  const map = new Map<string, Token>();
  const add = (name: string, value: string, mode: 'default' | 'dark', source: string, cat?: Cat) => {
    const t: Token = map.get(name) ?? { name, category: cat ?? categorize(name, value), values: { default: '' }, source };
    t.values[mode] = value.trim();
    map.set(name, t);
  };

  for (const f of ctx.styles) {
    const css = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    
    // Parse Tailwind v4 @theme blocks
    parseThemeBlock(css, ctx.rel(f), map, add);
    
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const mode = DARK_SEL.test(m[1]) ? 'dark' : 'default';
      for (const d of m[2].matchAll(/(--[\w-]+)\s*:\s*([^;]+)(?:;|$)/g)) add(d[1], d[2], mode, ctx.rel(f));
    }
    for (const m of css.matchAll(/^\s*\$([\w-]+)\s*:\s*([^;]+?)(?:\s*!default)?;/gm)) add('$' + m[1], m[2], 'default', ctx.rel(f));
  }

  // Tailwind config (v3 style)
  let tailwindConfig: string | undefined;
  let twText = '';
  const cfgFile = ['js', 'mjs', 'cjs', 'ts'].map(e => path.join(ctx.root, `tailwind.config.${e}`)).find(fs.existsSync);
  if (cfgFile) {
    tailwindConfig = ctx.rel(cfgFile);
    twText = read(cfgFile);
    try {
      const mod = await import(pathToFileURL(cfgFile).href + '?t=' + Date.now());
      const cfg = mod.default ?? mod;
      const th: Record<string, any> = { ...(cfg.theme ?? {}) };
      for (const [k, v] of Object.entries<any>(cfg.theme?.extend ?? {})) th[k] = { ...(typeof th[k] === 'object' ? th[k] : {}), ...v };
      const cats: Record<string, Cat> = { colors: 'color', spacing: 'spacing', borderRadius: 'radius', boxShadow: 'shadow', fontFamily: 'typography', fontSize: 'typography', screens: 'breakpoints' };
      const flat = (o: any, p = ''): [string, string][] => Object.entries<any>(o ?? {}).flatMap(([k, v]) =>
        v && typeof v === 'object' && !Array.isArray(v) ? flat(v, p + k + '.') : [[p + (k === 'DEFAULT' ? '' : k), Array.isArray(v) ? v.join(', ') : String(v)] as [string, string]]);
      for (const [key, cat] of Object.entries(cats))
        for (const [n, v] of flat(th[key])) add(`tw:${key}.${n}`.replace(/\.$/, ''), v, 'default', tailwindConfig, cat);
    } catch { /* config not evaluable (e.g. .ts on old Node) — CSS vars still captured */ }
  }

  // How is each color used as a utility class?
  if (ctx.isTailwind) {
    for (const t of map.values()) {
      if (t.category !== 'color') continue;
      if (t.name.startsWith('--color-')) t.utility = `bg-${t.name.slice(8)}`;
      else if (t.name.startsWith('tw:colors.')) t.utility = `bg-${t.name.slice(10).replace(/\./g, '-')}`;
      else if (t.name.startsWith('--') && twText.includes(`var(${t.name})`)) t.utility = `bg-${t.name.slice(2)}`;
    }
  }
  return { tokens: [...map.values()], tailwindConfig };
}
