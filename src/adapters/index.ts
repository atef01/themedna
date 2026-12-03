import { componentSkill, pageSkill, rulesMarkdown } from './render.js';
import type { Adapter } from './types.js';

const desc = (n: string) => `${n} design system — tokens, components and UI conventions. Apply when creating or editing any UI.`;

export const adapters: Adapter[] = [
  { id: 'cursor', label: 'Cursor', render: dna => [{
    path: '.cursor/rules/design-system.mdc',
    content: `---\ndescription: ${desc(dna.name)}\nglobs: ["**/*.tsx","**/*.jsx","**/*.html","**/*.component.ts","**/*.css","**/*.scss"]\nalwaysApply: false\n---\n\n${rulesMarkdown(dna)}`,
  }] },
  { id: 'copilot', label: 'GitHub Copilot', render: dna => [{ path: '.github/copilot-instructions.md', content: rulesMarkdown(dna), merge: true }] },
  { id: 'windsurf', label: 'Windsurf', render: dna => [{
    path: '.windsurf/rules/design-system.md',
    content: `---\ntrigger: glob\nglobs: **/*.{tsx,jsx,html,scss,css}\ndescription: ${desc(dna.name)}\n---\n\n${rulesMarkdown(dna)}`,
  }] },
  { id: 'agents', label: 'AGENTS.md (Codex & generic)', render: dna => [{ path: 'AGENTS.md', content: rulesMarkdown(dna), merge: true }] },
  { id: 'claude', label: 'Claude Code', render: dna => [
    { path: 'CLAUDE.md', content: rulesMarkdown(dna), merge: true },
    pageSkill(dna),
    ...dna.components.slice(0, 80).map(c => componentSkill(c, dna)),
  ] },
  { id: 'gemini', label: 'Gemini CLI', render: dna => [{ path: 'GEMINI.md', content: rulesMarkdown(dna), merge: true }] },
  { id: 'cline', label: 'Cline', render: dna => [{ path: '.clinerules', content: rulesMarkdown(dna), merge: true }] },
  { id: 'aider', label: 'Aider', render: dna => [{ path: '.aider.instructions.md', content: rulesMarkdown(dna), merge: true }] },
  { id: 'zed', label: 'Zed', render: dna => [{ path: '.zed/rules.md', content: rulesMarkdown(dna), merge: true }] },
  { id: 'jetbrains', label: 'JetBrains AI', render: dna => [{ path: '.ai/assistant.md', content: rulesMarkdown(dna), merge: true }] },
  { id: 'amazonq', label: 'Amazon Q', render: dna => [{ path: '.amazonq/rules.md', content: rulesMarkdown(dna), merge: true }] },
  { id: 'kilo', label: 'Kilo Code', render: dna => [{ path: '.kilocode/rules.md', content: rulesMarkdown(dna), merge: true }] },
];

export const adapterIds = adapters.map(a => a.id);

export function resolveTargets(list: string | string[]): Adapter[] {
  const ids = (Array.isArray(list) ? list : list.split(',')).map(s => s.trim()).filter(Boolean);
  if (ids.includes('all')) return adapters;
  const unknown = ids.filter(i => !adapterIds.includes(i));
  if (unknown.length) throw new Error(`Unknown target(s): ${unknown.join(', ')}. Available: ${adapterIds.join(', ')}, all`);
  return adapters.filter(a => ids.includes(a.id));
}
