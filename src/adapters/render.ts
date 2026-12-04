import type { Component, Dna, Token } from '../dna.js';
import { esc } from '../util.js';
import { kebab, selectorLabel } from '../util.js';
import type { OutFile } from './types.js';
import type { Profile } from '../config.js';

const tick = (s: string) => '`' + s + '`';
const names = (dna: Dna, cat: string, n: number) => dna.tokens.filter(t => t.category === cat).slice(0, n);

function filterTokensForProfile(tokens: Token[], profile: Profile): Token[] {
  if (profile === 'full') return tokens;
  return tokens.filter(t => {
    if (t.name.startsWith('tw:')) {
      const cssVar = tokens.find(css => css.name.startsWith('--') && css.values.default === t.values.default);
      if (cssVar) return false;
    }
    return true;
  });
}

function formatVariants(variants: Record<string, string[]>): string {
  return Object.entries(variants).map(([k, v]) => `${k}:${v.join('|')}`).join(', ');
}

function layoutSection(dna: Dna, profile: Profile): string[] {
  if (!dna.layout?.graph) return [];
  if (profile === 'minimal') return [];

  const lines: string[] = ['## Application Layout & Routing', ''];
  if (profile === 'standard') {
    lines.push('The following Mermaid diagram shows the UI shell and routing hierarchy. When creating a new page, ensure it is placed in the correct route directory. The global shell (Header, Sidebar, Footer) is handled automatically by the root layout.');
  } else {
    lines.push('The following Mermaid diagram shows the complete UI shell, routing hierarchy, and component relationships.');
  }
  lines.push('', '```mermaid', dna.layout.graph, '```', '');

  if (dna.layout.shell && dna.layout.shell.length > 0) {
    lines.push('### Global Shell Components');
    for (const s of dna.layout.shell) {
      lines.push(`- **${s.component}** ${s.file ? `(${s.file})` : ''}`);
    }
    lines.push('');
  }

  if (dna.layout.routes && dna.layout.routes.length > 0) {
    lines.push('### Route Map');
    for (const r of dna.layout.routes.slice(0, 30)) {
      const layoutInfo = r.layout ? ` (layout: ${r.layout})` : '';
      lines.push(`- **${r.path}** → ${r.component}${layoutInfo}`);
    }
    if (dna.layout.routes.length > 30) {
      lines.push(`- …and ${dna.layout.routes.length - 30} more routes`);
    }
    lines.push('');
  }

  return lines;
}

export function rulesMarkdown(dna: Dna, profile: Profile = 'standard'): string {
  const L: (string | null)[] = [];
  const colors = names(dna, 'color', 45);
  const rule = (sev: 'must' | 'should') => dna.rules.filter(r => r.severity === sev).map((r, i) => `${i + 1}. ${r.text}`);

  if (profile === 'minimal') {
    L.push(
      `# ${dna.name} — Design System Rules`,
      '',
      `Framework: ${dna.stack.framework} · Styling: ${dna.stack.styling.join(', ') || 'plain CSS'} · Dark mode: ${dna.stack.darkMode ? 'yes' : 'no'}`,
      '',
      '## MUST', ...rule('must'), '',
      '## SHOULD', ...rule('should'), '',
      'Done when: tokens only, inventory components, light+dark OK, responsive, keyboard-accessible.',
      '',
      'See: `docs/ai/design-tokens.md`, `docs/ai/components.md`, `docs/ai/patterns.md` · MCP: list_components, get_component, list_tokens, check_code',
    );
    return L.filter((x): x is string => x !== null).join('\n') + '\n';
  }

  if (profile === 'standard') {
    const topComponents = [...dna.components].sort((a, b) => (b.usage ?? 0) - (a.usage ?? 0) || a.name.localeCompare(b.name)).slice(0, 25);
    const filteredTokens = filterTokensForProfile(dna.tokens, 'standard');
    const colorNames = filteredTokens.filter(t => t.category === 'color').map(t => tick(t.name)).slice(0, 30);
    const moreColors = filteredTokens.filter(t => t.category === 'color').length > 30
      ? ` +${filteredTokens.filter(t => t.category === 'color').length - 30} more in docs/ai/design-tokens.md`
      : '';

    const tokenLines: string[] = [];
    if (colorNames.length) tokenLines.push(`**Colors:** ${colorNames.join(' ')}${moreColors}`);
    ['radius', 'shadow', 'typography', 'spacing'].forEach(c => {
      const catTokens = filteredTokens.filter(t => t.category === c).slice(0, 12);
      if (catTokens.length) tokenLines.push(`**${c}:** ${catTokens.map(t => tick(t.name)).join(' ')}`);
    });
    const tokenSections = tokenLines.length > 0
      ? ['## Token cheat-sheet', ...tokenLines, 'Full values: `docs/ai/design-tokens.md`']
      : [];

    const componentLines: string[] = [];
    if (topComponents.length > 0) {
      topComponents.forEach(c => {
        const v = formatVariants(c.variants);
        componentLines.push(`- ${tick(c.name)} ${v ? `(${v})` : ''}`);
      });
      if (dna.components.length > 25) componentLines.push(`- +${dna.components.length - 25} more: use get_component/list_components or docs/ai/components.md`);
    }
    const componentSections = componentLines.length > 0
      ? ['## Component inventory', ...componentLines]
      : [];

    const classSection = dna.patterns.topClasses.length > 0
      ? ['## Most-used classes', dna.patterns.topClasses.slice(0, 15).map(([c]) => tick(c)).join(' ')]
      : [];

    const antiPatternSection = (dna.patterns.antiPatterns.hardcodedColors > 0 || dna.patterns.antiPatterns.arbitraryValues > 0)
      ? ['## Anti-patterns', `- ${dna.patterns.antiPatterns.hardcodedColors} hard-coded colors, ${dna.patterns.antiPatterns.arbitraryValues} arbitrary values`]
      : [];

    const layoutLines = layoutSection(dna, profile);

    L.push(
      `# ${dna.name} — Design System Rules`,
      '',
      `Framework: ${dna.stack.framework} · Styling: ${dna.stack.styling.join(', ') || 'plain CSS'} · Dark mode: ${dna.stack.darkMode ? 'yes' : 'no'}`,
      '',
      '## MUST', ...rule('must'), '',
      '## SHOULD', ...rule('should'), '',
      ...tokenSections, '',
      ...componentSections, '',
      ...classSection, '',
      ...antiPatternSection, '',
      ...layoutLines, '',
      'Done when: tokens only, inventory components, light+dark OK, responsive, keyboard-accessible.',
      '',
      'See: `docs/ai/design-tokens.md`, `docs/ai/components.md`, `docs/ai/patterns.md` · MCP: list_components, get_component, list_tokens, check_code',
    );
    return L.filter((x): x is string => x !== null).join('\n') + '\n';
  }

  // full profile
  L.push(`# ${dna.name} — Design System Rules`, '',
    '> Generated by themedna from the real theme source. Regenerate with `themedna sync`; do not hand-edit this block.', '',
    '## Stack',
    `- Framework: ${dna.stack.framework}`,
    `- Styling: ${dna.stack.styling.join(', ') || 'plain CSS'}`,
    dna.stack.tailwindConfig ? `- Tailwind config: ${tick(dna.stack.tailwindConfig)}` : null,
    `- Dark mode: ${dna.stack.darkMode ? 'yes' : 'no'}`, '',
    '## MUST', ...rule('must'), '',
    rule('should').length ? '## SHOULD' : null, ...rule('should'), rule('should').length ? '' : null,
    '## Token cheat-sheet',
    colors.length ? `**Colors:** ${colors.map(t => t.utility ? `${tick(t.name)}→${tick(t.utility)}` : tick(t.name)).join(' ')}` : null,
    ...(['radius', 'shadow', 'typography', 'spacing'] as const).map(c => names(dna, c, 12).length ? `**${c}:** ${names(dna, c, 12).map(t => tick(t.name)).join(' ')}` : null),
    'Full values: `docs/ai/design-tokens.md`', '',
    '## Component inventory',
    ...dna.components.slice(0, 80).map(c => {
      const v = Object.entries(c.variants).map(([k, x]) => `${k}=[${x.join('|')}]`).join(', ');
      return `- ${tick(c.name)} — ${c.file}${v ? ' · ' + v : ''}`;
    }),
    dna.components.length > 80 ? `- …and ${dna.components.length - 80} more (see docs/ai/components.md)` : null,
    dna.components.length === 0 ? '_No components detected._' : null, '',
    '## Most-used classes (match this vocabulary)',
    dna.patterns.topClasses.map(([c]) => tick(c)).join(' ') || '_none detected_', '',
    '## Anti-patterns present in the codebase (do NOT copy)',
    `- ${dna.patterns.antiPatterns.hardcodedColors} hard-coded hex colors`,
    dna.patterns.antiPatterns.arbitraryValues ? `- ${dna.patterns.antiPatterns.arbitraryValues} arbitrary-value utilities` : null, '',
    ...layoutSection(dna, profile), '',
    '## Definition of done',
    '- [ ] No literal colors / spacing / radii / shadows',
    '- [ ] Only inventory components (or a justified new one beside its peers)',
    dna.stack.darkMode ? '- [ ] Correct in light AND dark mode' : null,
    '- [ ] Responsive and keyboard-navigable',
    '- [ ] Follows the `new-page` skill', '',
    '## More context',
    '- Tokens: `docs/ai/design-tokens.md` · Components: `docs/ai/components.md` · Patterns: `docs/ai/patterns.md`');
  return L.filter((x): x is string => x !== null).join('\n') + '\n';
}

const propTable = (c: Component) => c.props.length
  ? '| Name | Type | Notes |\n|---|---|---|\n' + c.props.map(p => {
    const kindLabel = p.kind === 'input' ? 'Input' : p.kind === 'output' ? 'Output (event)' : null;
    const notes = [
      kindLabel ? kindLabel + (p.isRequired ? ' (required)' : '') : (p.isRequired ? 'required' : 'optional'),
      p.defaultValue !== undefined ? `default: ${tick(esc(p.defaultValue))}` : null,
      p.jsDoc ? esc(p.jsDoc) : null,
    ].filter(Boolean).join(' · ');
    return `| ${tick(p.name)} | ${tick(esc(p.type))} | ${notes} |`;
  }).join('\n')
  : '_No typed API detected — read the source file._';

const label = (c: Component) => (c.framework === 'angular' ? selectorLabel(c.selector ?? c.name) : c.name);
const lang = (c: Component) => (c.framework === 'angular' ? 'html' : 'tsx');

export function componentSkill(c: Component, dna: Dna): OutFile {
  const slug = 'use-' + kebab(c.name.replace(/Component$/, ''));
  const imp = `import { ${c.name} } from '${c.importPath}';`;
  const variants = Object.entries(c.variants);
  return {
    path: `.claude/skills/${slug}/SKILL.md`,
    content: ['---', `name: ${slug}`,
      `description: Use when a page or feature needs ${label(c)} from the ${dna.name} design system. Provides import path, API, variants and a real usage example.`,
      '---', '', `# ${c.name}`, '', '```ts', imp, '```', '', '## API', propTable(c), '',
      ...(c.storybook?.args ? ['## Storybook args', '```json', JSON.stringify(c.storybook.args, null, 2), '```', ''] : []),
      ...(c.storybook?.argTypes ? ['## Storybook argTypes', '```json', JSON.stringify(c.storybook.argTypes, null, 2), '```', ''] : []),
      ...(variants.length ? ['## Variants', ...variants.map(([k, v]) => `- **${k}**: ${v.map(tick).join(', ')}`), ''] : []),
      c.example ? `## Real usage (${c.example.file})\n\`\`\`${lang(c)}\n${c.example.code}\n\`\`\`\n` : '## Usage\nNo existing usage found; follow the API table.\n',
      '## Rules', '- Theme through variants or tokens, never literal colors/spacing.', '- Use `className` only for layout (margin/width).', ''].join('\n'),
  };
}

/** Grouped design-system skill for standard/minimal profiles */
export function designSystemSkill(dna: Dna, profile: Profile): OutFile {
  const shortDesc = `All ${dna.name} components: imports, props, variants, and real usage examples.`;
  const desc = profile === 'minimal' ? shortDesc.slice(0, 200) : shortDesc;
  const lines: string[] = ['---', `name: design-system`, `description: ${desc}`, '---', '', `# ${dna.name} Components`, ''];
  for (const c of dna.components) {
    const kebabName = kebab(c.name.replace(/Component$/, ''));
    const v = formatVariants(c.variants);
    lines.push(`- ${c.name} ${v ? `— ${v}` : ''} — see components/${kebabName}.md`);
  }
  lines.push('', '## When to use', 'Use this skill to discover available components and their APIs. For a specific component, read its file in `components/`.');
  return {
    path: '.claude/skills/design-system/SKILL.md',
    content: lines.join('\n'),
  };
}

export function componentDetailFile(c: Component, dna: Dna): OutFile {
  const kebabName = kebab(c.name.replace(/Component$/, ''));
  const imp = `import { ${c.name} } from '${c.importPath}';`;
  const variants = Object.entries(c.variants);
  return {
    path: `.claude/skills/design-system/components/${kebabName}.md`,
    content: ['', `# ${c.name}`, '', '```ts', imp, '```', '', '## API', propTable(c), '',
      ...(c.storybook?.args ? ['## Storybook args', '```json', JSON.stringify(c.storybook.args, null, 2), '```', ''] : []),
      ...(c.storybook?.argTypes ? ['## Storybook argTypes', '```json', JSON.stringify(c.storybook.argTypes, null, 2), '```', ''] : []),
      ...(variants.length ? ['## Variants', ...variants.map(([k, v]) => `- **${k}**: ${v.map(tick).join(', ')}`), ''] : []),
      c.example ? `## Real usage (${c.example.file})\n\`\`\`${lang(c)}\n${c.example.code}\n\`\`\`\n` : '## Usage\nNo existing usage found; follow the API table.\n',
      '## Rules', '- Theme through variants or tokens, never literal colors/spacing.', '- Use `className` only for layout (margin/width).', ''].join('\n'),
  };
}

export function pageSkill(dna: Dna): OutFile {
  const layoutGuidance = dna.layout?.shell && dna.layout.shell.length > 0
    ? `\n## Layout Structure\nThe app uses a global shell with: ${dna.layout.shell.map(s => s.component).join(', ')}. New pages should be placed inside the route directory and will automatically inherit this shell. Do not re-render Header/Sidebar/Footer in page components.`
    : '';

  const routingGuidance = dna.layout?.routes && dna.layout.routes.length > 0
    ? `\n## Routing Conventions\nPages follow the route structure:\n${dna.layout.routes.slice(0, 10).map(r => `- ${r.path} → ${r.component}`).join('\n')}${dna.layout.routes.length > 10 ? '\n...' : ''}`
    : '';

  return {
    path: '.claude/skills/new-page/SKILL.md',
    content: ['---', 'name: new-page', `description: Use when asked to create a new page, screen or route in the ${dna.name} app. Gives the recipe and reference pages that match the design system.`, '---', '',
      '# Create a new page', '',
      '1. Read the project rules (`AGENTS.md` / `CLAUDE.md`) and `docs/ai/components.md`.',
      `2. Place the file following the existing convention shown below (${dna.stack.framework}).`,
      '3. Compose the page ONLY from inventory components and the same layout primitives as the reference.',
      '4. Colors, spacing, radius, shadow: tokens only.',
      dna.stack.darkMode ? '5. Verify light and dark mode.' : '5. Verify responsive behavior.',
      '6. Run the Definition of done checklist.', '',
      ...(layoutGuidance ? [layoutGuidance, ''] : []),
      ...(routingGuidance ? [routingGuidance, ''] : []),
      '## Reference pages',
      ...(dna.pages.slice(0, 2).flatMap(p => [`### ${p.file}`, '```tsx', p.snippet, '```'])),
      dna.pages.length ? '' : '_No pages detected; see the layout entry in docs/ai/patterns.md._', ''].join('\n'),
  };
}

export function docFiles(dna: Dna): OutFile[] {
  const cats = ['color', 'typography', 'spacing', 'radius', 'shadow', 'motion', 'breakpoints', 'layering', 'other'] as const;
  const table = (c: string) => '| Token | Value | Utility | Source |\n|---|---|---|---|\n' + dna.tokens.filter(t => t.category === c)
    .map(t => `| ${tick(t.name)} | ${tick(t.values.default)}${t.values.dark ? ` / dark: ${tick(t.values.dark)}` : ''} | ${t.utility ? tick(t.utility) : ''} | ${t.source} |`).join('\n');
  return [
    { path: 'docs/ai/design-tokens.md', content: ['# Design Tokens', '', ...cats.flatMap(c => dna.tokens.some(t => t.category === c) ? [`## ${c}`, '', table(c), ''] : [])].join('\n') },
    { path: 'docs/ai/components.md', content: ['# Component API Reference', '', ...dna.components.flatMap(c => [
      `## ${label(c)} — ${c.name}`, `File: ${tick(c.file)} · Import: ${tick(c.importPath)}`, '', propTable(c), '',
      ...(Object.keys(c.variants).length ? ['**Variants:** ' + Object.entries(c.variants).map(([k, v]) => `${tick(k)}: ${v.map(tick).join(', ')}`).join(' · '), ''] : []),
      ...(c.example ? ['```' + lang(c), c.example.code, '```', `_from ${c.example.file}_`, ''] : [])])].join('\n') },
    { path: 'docs/ai/patterns.md', content: ['# Patterns & Conventions', '', '## Layout entry point',
      dna.patterns.layoutSnippet ? `\`\`\`\n${dna.patterns.layoutSnippet}\n\`\`\`\n_${dna.patterns.layoutFile}_` : '_not found_', '',
      '## Top utility classes', dna.patterns.topClasses.map(([c, n]) => `- ${tick(c)} ×${n}`).join('\n') || '_none_', ''].join('\n') },
    { path: 'docs/ai/dna.json', content: JSON.stringify({ ...dna, generatedAt: undefined }, null, 2) + '\n' },
  ];
}