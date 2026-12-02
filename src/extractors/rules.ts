import type { Ctx } from '../context.js';
import type { Dna, Rule } from '../dna.js';

export function generatedRules(ctx: Ctx, dna: Pick<Dna, 'stack' | 'components'>): Rule[] {
  const g = (id: string, text: string, severity: Rule['severity'] = 'must'): Rule => ({ id, text, severity, origin: 'generated' });
  const usesCn = ctx.src.some(s => /\bcn\(/.test(s.text));
  const out: Rule[] = [
    g('tokens-only', ctx.isTailwind
      ? 'Use Tailwind utilities backed by design tokens (e.g. `bg-primary`, `text-foreground`, `rounded-lg`). Never use arbitrary values like `bg-[#123456]` or `p-[13px]`.'
      : 'Use design tokens via `var(--token)` / SCSS variables. Never write literal colors, pixel spacing, radii or shadows.'),
    g('reuse-components', 'Before writing markup, check the component inventory. Compose existing components; only create a new one if none fits, and place it next to its peers.'),
    ctx.hasCva
      ? g('variants-cva', 'Express visual variants with `cva` and typed `variant`/`size` props, never ad-hoc conditional class strings.')
      : g('variants-props', 'Express visual variants with typed props/inputs, never ad-hoc conditional styles.'),
    usesCn ? g('merge-classes', 'Accept a `className` prop and merge it with `cn()`; use className for layout only, not theming.', 'should') : null,
    g('a11y', 'Use semantic elements (`button`, `a`, inputs), labels, `alt` text, and the existing visible focus style.'),
    g('no-new-deps', 'Do not add dependencies or global CSS for something the design system already covers.', 'should'),
    dna.stack.darkMode ? g('dark-mode', 'Every color must come from a token so light and dark themes both work. Never hardcode a color.') : null,
    dna.stack.framework.startsWith('Next') ? g('server-first', 'Components are Server Components by default; add `"use client"` only for state, effects or browser APIs.', 'should') : null,
    ctx.isAngular ? g('angular-style', 'Match existing components: standalone, typed inputs, and `ChangeDetectionStrategy.OnPush` where the codebase uses it.', 'should') : null,
  ].filter((r): r is Rule => r !== null);
  for (const r of ctx.config.rules ?? []) out.push({ id: r.id, text: r.text, severity: r.severity ?? 'must', origin: 'user' });
  return out;
}
