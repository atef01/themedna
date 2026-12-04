/** Rough token estimate: ~3.7 chars per token for typical English+code text. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 3.7);
}

/** File categories for token budgeting. */
export type LoadCategory = 'always' | 'on-match' | 'on-demand';

/** A planned output file with its estimated token cost and when it's loaded. */
export interface BudgetItem {
  path: string;
  category: LoadCategory;
  tokens: number;
  /** For 'always' category: the agent this file belongs to. */
  agent?: string;
}

/** Compute the token budget for a set of planned files. */
export function computeBudget(items: BudgetItem[]): {
  byCategory: Record<LoadCategory, number>;
  byAgent: Record<string, number>;
  total: number;
  details: BudgetItem[];
} {
  const byCategory: Record<LoadCategory, number> = { always: 0, 'on-match': 0, 'on-demand': 0 };
  const byAgent: Record<string, number> = {};
  let total = 0;
  for (const item of items) {
    byCategory[item.category] += item.tokens;
    total += item.tokens;
    if (item.category === 'always' && item.agent) {
      byAgent[item.agent] = (byAgent[item.agent] || 0) + item.tokens;
    }
  }
  return { byCategory, byAgent, total, details: items };
}

/** Categorize a file path by when it's loaded. */
export function categorizeFile(path: string, agentId?: string): LoadCategory {
  // Always loaded: AGENTS.md, CLAUDE.md, copilot-instructions.md, skill frontmatter
  if (
    path === 'AGENTS.md' ||
    path === 'CLAUDE.md' ||
    path === '.github/copilot-instructions.md' ||
    path.endsWith('.kilocode/rules.md') ||
    path.endsWith('.zed/rules.md') ||
    path.endsWith('.ai/assistant.md') ||
    path.endsWith('.amazonq/rules.md') ||
    path.endsWith('.clinerules') ||
    path.endsWith('GEMINI.md') ||
    path.endsWith('.aider.instructions.md')
  ) {
    return 'always';
  }
  // Cursor and Windsurf rules are glob-triggered (on-match)
  if (path.startsWith('.cursor/rules/') || path.startsWith('.windsurf/rules/')) {
    return 'on-match';
  }
  // Everything else is on-demand (skill bodies, component files, docs)
  return 'on-demand';
}

/** Estimate tokens for a skill file's frontmatter only (description field). */
export function estimateSkillFrontmatterTokens(description: string): number {
  const frontmatter = `---\nname: skill-name\ndescription: ${description}\n---`;
  return estimateTokens(frontmatter);
}