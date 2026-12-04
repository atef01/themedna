import { componentSkill, designSystemSkill, componentDetailFile, pageSkill, rulesMarkdown, docFiles } from './render.js';
import type { Adapter } from './types.js';
import type { Profile } from '../config.js';
import type { Dna } from '../dna.js';

const desc = (n: string) => `${n} design system — tokens, components and UI conventions. Apply when creating or editing any UI.`;

function buildClaudeOutput(dna: Dna, profile: Profile) {
  if (profile === 'full') {
    return [
      { path: 'CLAUDE.md', content: rulesMarkdown(dna, 'full'), merge: true },
      pageSkill(dna),
      ...dna.components.slice(0, 80).map(c => componentSkill(c, dna)),
    ];
  }
  // standard or minimal
  return [
    { path: 'CLAUDE.md', content: rulesMarkdown(dna, profile), merge: true },
    pageSkill(dna),
    designSystemSkill(dna, profile),
    ...dna.components.map(c => componentDetailFile(c, dna)),
  ];
}

export const adapters: Adapter[] = [
  {
    id: 'cursor',
    label: 'Cursor',
    render: (dna: Dna, profile: Profile = 'standard') => [{
      path: '.cursor/rules/design-system.mdc',
      content: `---\ndescription: ${desc(dna.name)}\nglobs: ["**/*.tsx","**/*.jsx","**/*.html","**/*.component.ts","**/*.css","**/*.scss"]\nalwaysApply: false\n---\n\n${rulesMarkdown(dna, profile)}`,
    }]
  },
  {
    id: 'copilot',
    label: 'GitHub Copilot',
    render: (dna: Dna, profile: Profile = 'standard') => [{ path: '.github/copilot-instructions.md', content: rulesMarkdown(dna, profile), merge: true }]
  },
  {
    id: 'windsurf',
    label: 'Windsurf',
    render: (dna: Dna, profile: Profile = 'standard') => [{
      path: '.windsurf/rules/design-system.md',
      content: `---\ntrigger: glob\nglobs: **/*.{tsx,jsx,html,scss,css}\ndescription: ${desc(dna.name)}\n---\n\n${rulesMarkdown(dna, profile)}`,
    }]
  },
  {
    id: 'agents',
    label: 'AGENTS.md (Codex & generic)',
    render: (dna: Dna, profile: Profile = 'standard') => [{ path: 'AGENTS.md', content: rulesMarkdown(dna, profile), merge: true }]
  },
  {
    id: 'claude',
    label: 'Claude Code',
    render: (dna: Dna, profile: Profile = 'standard') => buildClaudeOutput(dna, profile)
  },
  {
    id: 'gemini',
    label: 'Gemini CLI',
    render: (dna: Dna, profile: Profile = 'standard') => [{ path: 'GEMINI.md', content: rulesMarkdown(dna, profile), merge: true }]
  },
  {
    id: 'cline',
    label: 'Cline',
    render: (dna: Dna, profile: Profile = 'standard') => [{ path: '.clinerules', content: rulesMarkdown(dna, profile), merge: true }]
  },
  {
    id: 'aider',
    label: 'Aider',
    render: (dna: Dna, profile: Profile = 'standard') => [{ path: '.aider.instructions.md', content: rulesMarkdown(dna, profile), merge: true }]
  },
  {
    id: 'zed',
    label: 'Zed',
    render: (dna: Dna, profile: Profile = 'standard') => [{ path: '.zed/rules.md', content: rulesMarkdown(dna, profile), merge: true }]
  },
  {
    id: 'jetbrains',
    label: 'JetBrains AI',
    render: (dna: Dna, profile: Profile = 'standard') => [{ path: '.ai/assistant.md', content: rulesMarkdown(dna, profile), merge: true }]
  },
  {
    id: 'amazonq',
    label: 'Amazon Q',
    render: (dna: Dna, profile: Profile = 'standard') => [{ path: '.amazonq/rules.md', content: rulesMarkdown(dna, profile), merge: true }]
  },
  {
    id: 'kilo',
    label: 'Kilo Code',
    render: (dna: Dna, profile: Profile = 'standard') => [{ path: '.kilocode/rules.md', content: rulesMarkdown(dna, profile), merge: true }]
  },
];

export const adapterIds = adapters.map(a => a.id);

export function resolveTargets(list: string | string[]): Adapter[] {
  const ids = (Array.isArray(list) ? list : list.split(',')).map(s => s.trim()).filter(Boolean);
  if (ids.includes('all')) return adapters;
  const unknown = ids.filter(i => !adapterIds.includes(i));
  if (unknown.length) throw new Error(`Unknown target(s): ${unknown.join(', ')}. Available: ${adapterIds.join(', ')}, all`);
  return adapters.filter(a => ids.includes(a.id));
}