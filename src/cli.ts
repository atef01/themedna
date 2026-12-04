#!/usr/bin/env node
import { Command } from 'commander';
import pc from 'picocolors';
import { adapterIds } from './adapters/index.js';
import { checkCommand } from './commands/check.js';
import { doctorCommand } from './commands/doctor.js';
import { extractCommand } from './commands/extract.js';
import { generateCommand } from './commands/generate.js';
import { importTokensCommand } from './commands/import-tokens.js';
import { initCommand } from './commands/init.js';
import { lintCommand } from './commands/lint.js';
import { mcpCommand } from './commands/mcp.js';
import { statsCommand } from './commands/stats.js';
import { syncCommand } from './commands/sync.js';
import { watchCommand } from './commands/watch.js';

const program = new Command();
const T = `comma list of: ${adapterIds.join(', ')} | all`;
const DNA = 'themedna/dna.json';
const PROFILE_OPT = '--profile <minimal|standard|full>';

program.name('themedna').description('Extract design-system DNA and generate rules, skills and docs for AI coding agents').version('0.1.0');

program.command('init').description('Create themedna.config.json').argument('[dir]', 'project directory', '.').option('--yes', 'skip interactive wizard').action(initCommand);

program.command('extract').description('Scan a theme and write dna.json')
  .argument('[dir]', 'project directory', '.').option('-o, --out <file>', 'output file', DNA).action(extractCommand);

program.command('generate').description('Render agent files from dna.json')
  .option('-i, --in <file>', 'dna file', DNA).option('-t, --targets <list>', T)
  .option('-o, --out <dir>', 'project root to write into', '.').option('--no-docs', 'skip docs/ai/*')
  .option(PROFILE_OPT, 'output profile (default: standard)')
  .action(generateCommand);

program.command('lint').description('Check code against the design system (hard-coded colors, arbitrary values, native elements, unknown tokens)')
  .argument('[paths...]', 'files or folders to check (default: whole project)')
  .option('-C, --dir <dir>', 'project root', '.').option('--dna <file>', 'use an existing dna.json instead of re-extracting')
  .option('--json', 'machine-readable output').option('--quiet', 'show errors only').option('--max-warnings <n>', 'fail if warnings exceed n')
  .option('--format <format>', 'pretty | json | github', 'pretty')
  .action(lintCommand);

for (const [name, desc, fn] of [
  ['sync', 'extract + generate in one step', syncCommand],
  ['check', 'fail (exit 1) if generated files are stale — for CI', checkCommand],
  ['watch', 'regenerate on theme changes', watchCommand],
] as const) {
  program.command(name).description(desc).argument('[dir]', 'project directory', '.')
    .option('-t, --targets <list>', T).option('--dna <file>', 'dna file (relative to dir)', DNA).option('--no-docs', 'skip docs/ai/*')
    .option(PROFILE_OPT, 'output profile (default: standard)')
    .option('--strict', 'exit 1 if any extraction warnings')
    .action(fn as any);
}

program.command('mcp').description('Start an MCP server (stdio) exposing the design system to AI agents').action(mcpCommand);

program.command('import-tokens')
  .description('Import W3C design tokens from a JSON file (Figma, Tokens Studio)')
  .argument('<file>', 'path to W3C design tokens JSON')
  .action(importTokensCommand);

program.command('stats')
  .description('Show token budget statistics for generated agent files')
  .argument('[dir]', 'project directory', '.')
  .option('-t, --targets <list>', T)
  .option(PROFILE_OPT, 'output profile (default: standard)')
  .option('--max-always-loaded <n>', 'fail if any agent exceeds this token budget')
  .option('--json', 'machine-readable output')
  .action(statsCommand);

program.command('doctor')
  .description('Diagnose extraction health: show resolved paths, framework, counts, and warnings')
  .argument('[dir]', 'project directory', '.')
  .action(doctorCommand);

program.parseAsync().catch(e => { console.error(pc.red('✗ ' + (e?.message ?? e))); process.exit(1); });
