import path from 'node:path';
import pc from 'picocolors';
import { loadConfig } from '../config.js';
import { writeDna } from '../dna.js';
import { extractAll } from '../extractors/index.js';
import { apply, plan } from './shared.js';
import fs from 'node:fs';

export async function syncCommand(dir: string, opts: { targets?: string; docs: boolean; dna: string; profile?: string; strict?: boolean }) {
  const root = path.resolve(dir);
  const config = loadConfig(root);
  const profile = (opts.profile ?? config.profile ?? 'standard') as 'minimal' | 'standard' | 'full';
  const { dna, warnings } = await extractAll(root);
  writeDna(path.join(root, opts.dna), dna);
  const planned = plan(dna, opts.targets ?? config.targets?.join(',') ?? 'all', root, opts.docs, profile);
  apply(planned);

  // Remove stale generated files that don't belong to the current profile
  if (profile !== 'full') {
    const claudeSkillsDir = path.join(root, '.claude', 'skills');
    if (fs.existsSync(claudeSkillsDir)) {
      for (const entry of fs.readdirSync(claudeSkillsDir, { withFileTypes: true })) {
        if (entry.isDirectory() && entry.name.startsWith('use-')) {
          const skillFile = path.join(claudeSkillsDir, entry.name, 'SKILL.md');
          if (fs.existsSync(skillFile)) {
            const content = fs.readFileSync(skillFile, 'utf8');
            if (content.includes('name: use-')) {
              fs.rmSync(path.join(claudeSkillsDir, entry.name), { recursive: true, force: true });
            }
          }
        }
      }
    }
  }

  const changed = planned.filter(p => p.changed).length;
  console.log(pc.green(`✓ synced (${profile})`) + pc.dim(`  ${dna.tokens.length} tokens · ${dna.components.length} components · ${changed}/${planned.length} files changed`));

  if (warnings.length) {
    console.error(pc.yellow('\nWarnings:'));
    warnings.forEach(w => console.error(pc.yellow('  - ' + w)));
    if (opts.strict) process.exit(1);
  }
}
