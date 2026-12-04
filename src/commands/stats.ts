import path from 'node:path';
import fs from 'node:fs';
import pc from 'picocolors';
import { loadConfig } from '../config.js';
import { readDna } from '../dna.js';
import { resolveTargets } from '../adapters/index.js';
import { docFiles } from '../adapters/render.js';
import { plan } from './shared.js';
import { estimateTokens, categorizeFile, computeBudget, type BudgetItem } from '../budget.js';
import type { Profile } from '../config.js';

function getSkillFrontmatterTokens(content: string): number {
  const match = content.match(/^---[\s\S]*?---/);
  if (!match) return 0;
  return estimateTokens(match[0]);
}

export async function statsCommand(dir: string, opts: { targets?: string; profile?: string; maxAlwaysLoaded?: string; json?: boolean }) {
  const root = path.resolve(dir);
  const config = loadConfig(root);
  const profile = (opts.profile ?? config.profile ?? 'standard') as Profile;
  const dnaPath = path.join(root, 'themedna', 'dna.json');
  if (!fs.existsSync(dnaPath)) {
    console.error(pc.red('✗ themedna/dna.json not found. Run "themedna sync" first.'));
    process.exit(1);
  }
  const dna = readDna(dnaPath);
  const targets = opts.targets ?? config.targets?.join(',') ?? 'all';
  const planned = plan(dna, targets, root, true, profile);

  const budgetItems: BudgetItem[] = [];
  const skillFrontmatterTokens: Record<string, number> = {};

  for (const p of planned) {
    const tokens = estimateTokens(p.final);
    const category = categorizeFile(p.path);
    let agent: string | undefined;

    // Determine agent for always-loaded files
    if (category === 'always') {
      if (p.path === 'AGENTS.md') agent = 'agents';
      else if (p.path === 'CLAUDE.md') agent = 'claude';
      else if (p.path === '.github/copilot-instructions.md') agent = 'copilot';
      else if (p.path.endsWith('.kilocode/rules.md')) agent = 'kilo';
      else if (p.path.endsWith('.zed/rules.md')) agent = 'zed';
      else if (p.path.endsWith('.ai/assistant.md')) agent = 'jetbrains';
      else if (p.path.endsWith('.amazonq/rules.md')) agent = 'amazonq';
      else if (p.path.endsWith('.clinerules')) agent = 'cline';
      else if (p.path.endsWith('GEMINI.md')) agent = 'gemini';
      else if (p.path.endsWith('.aider.instructions.md')) agent = 'aider';
      else if (p.path.startsWith('.cursor/rules/')) agent = 'cursor';
      else if (p.path.startsWith('.windsurf/rules/')) agent = 'windsurf';
    }

    // For SKILL.md files, only count frontmatter as always-loaded
    if (p.path.endsWith('SKILL.md') && category === 'always') {
      const fmTokens = getSkillFrontmatterTokens(p.final);
      skillFrontmatterTokens[p.path] = fmTokens;
      budgetItems.push({ path: p.path, category: 'always', tokens: fmTokens, agent });
      // Body is on-demand
      budgetItems.push({ path: p.path + ' (body)', category: 'on-demand', tokens: tokens - fmTokens });
    } else {
      budgetItems.push({ path: p.path, category, tokens, agent });
    }
  }

  const budget = computeBudget(budgetItems);
  const maxAlwaysLoaded = opts.maxAlwaysLoaded ? parseInt(opts.maxAlwaysLoaded, 10) : config.budget?.alwaysLoadedTokens;

  if (opts.json) {
    console.log(JSON.stringify({
      profile,
      byCategory: budget.byCategory,
      byAgent: budget.byAgent,
      total: budget.total,
      files: budget.details.map(d => ({ path: d.path, category: d.category, tokens: d.tokens, agent: d.agent })),
      maxAlwaysLoaded,
      overBudget: maxAlwaysLoaded ? Object.entries(budget.byAgent).filter(([, v]) => v > maxAlwaysLoaded).map(([k]) => k) : [],
    }, null, 2));
    if (maxAlwaysLoaded && Object.values(budget.byAgent).some(v => v > maxAlwaysLoaded)) process.exit(1);
    return;
  }

  // Print table
  console.log(pc.bold(`Token Budget (profile: ${profile})`));
  console.log('');
  console.log(pc.dim('File'.padEnd(50) + ' Category'.padEnd(12) + ' ~Tokens'.padStart(8) + ' Agent'));
  console.log(pc.dim('-'.repeat(85)));
  for (const item of budget.details) {
    const agentStr = item.agent ? pc.cyan(item.agent) : '';
    console.log(`${item.path.padEnd(50)} ${item.category.padEnd(12)} ${String(item.tokens).padStart(8)} ${agentStr}`);
  }
  console.log(pc.dim('-'.repeat(85)));
  console.log(pc.bold(`Total: ${budget.total} tokens`));
  console.log('');
  console.log(pc.bold('By category:'));
  for (const [cat, tokens] of Object.entries(budget.byCategory)) {
    console.log(`  ${cat}: ${tokens} tokens`);
  }
  console.log('');
  console.log(pc.bold('Always loaded per agent:'));
  for (const [agent, tokens] of Object.entries(budget.byAgent)) {
    const status = maxAlwaysLoaded && tokens > maxAlwaysLoaded ? pc.red(` (OVER ${maxAlwaysLoaded})`) : '';
    console.log(`  ${agent}: ${tokens} tokens${status}`);
  }
  if (maxAlwaysLoaded) {
    console.log(pc.dim(`\nBudget limit: ${maxAlwaysLoaded} tokens per agent (config: budget.alwaysLoadedTokens or --max-always-loaded)`));
    const over = Object.entries(budget.byAgent).filter(([, v]) => v > maxAlwaysLoaded);
    if (over.length) {
      console.log(pc.red(`\n✗ ${over.length} agent(s) exceed budget: ${over.map(([k]) => k).join(', ')}`));
      process.exit(1);
    } else {
      console.log(pc.green('\n✓ All agents within budget'));
    }
  }
}