import path from 'node:path';
import pc from 'picocolors';
import { loadConfig } from '../config.js';
import { readDna, stable } from '../dna.js';
import { extractAll } from '../extractors/index.js';
import { plan } from './shared.js';
import fs from 'node:fs';

/** Exit 1 if committed dna/agent files are out of date with the theme (use in CI). */
export async function checkCommand(dir: string, opts: { targets?: string; docs: boolean; dna: string; profile?: string; strict?: boolean }) {
  const root = path.resolve(dir);
  const config = loadConfig(root);
  const profile = (opts.profile ?? config.profile ?? 'standard') as 'minimal' | 'standard' | 'full';
  const { dna: fresh, warnings } = await extractAll(root);
  const problems: string[] = [];
  const dnaFile = path.join(root, opts.dna);
  if (!fs.existsSync(dnaFile)) problems.push(`${opts.dna} is missing`);
  else if (stable(readDna(dnaFile)) !== stable(fresh)) problems.push(`${opts.dna} is out of date`);
  for (const p of plan(fresh, opts.targets ?? config.targets?.join(',') ?? 'all', root, opts.docs, profile)) if (p.changed) problems.push(`${p.path} is ${p.isNew ? 'missing' : 'out of date'}`);

  // Detect stale generated files that don't belong to the current profile
  if (profile !== 'full') {
    const claudeSkillsDir = path.join(root, '.claude', 'skills');
    if (fs.existsSync(claudeSkillsDir)) {
      for (const entry of fs.readdirSync(claudeSkillsDir, { withFileTypes: true })) {
        if (entry.isDirectory() && entry.name.startsWith('use-')) {
          const skillFile = path.join(claudeSkillsDir, entry.name, 'SKILL.md');
          if (fs.existsSync(skillFile)) {
            const content = fs.readFileSync(skillFile, 'utf8');
            if (content.includes('name: use-')) {
              problems.push(`${path.relative(root, skillFile)} is stale (belongs to 'full' profile, current is '${profile}')`);
            }
          }
        }
      }
    }
  }

  if (problems.length) {
    console.error(pc.red('✗ Agent context is stale:'));
    problems.forEach(p => console.error('  - ' + p));
    console.error(pc.dim('Run: themedna sync'));
    process.exit(1);
  }

  console.log(pc.green(`✓ Agent context is up to date (${profile})`));

  if (warnings.length) {
    console.error(pc.yellow('\nWarnings:'));
    warnings.forEach(w => console.error(pc.yellow('  - ' + w)));
    if (opts.strict) process.exit(1);
  }
}
