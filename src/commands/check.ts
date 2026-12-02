import path from 'node:path';
import pc from 'picocolors';
import { loadConfig } from '../config.js';
import { readDna, stable } from '../dna.js';
import { extractAll } from '../extractors/index.js';
import { plan } from './shared.js';
import fs from 'node:fs';

/** Exit 1 if committed dna/agent files are out of date with the theme (use in CI). */
export async function checkCommand(dir: string, opts: { targets?: string; docs: boolean; dna: string }) {
  const root = path.resolve(dir);
  const fresh = await extractAll(root);
  const problems: string[] = [];
  const dnaFile = path.join(root, opts.dna);
  if (!fs.existsSync(dnaFile)) problems.push(`${opts.dna} is missing`);
  else if (stable(readDna(dnaFile)) !== stable(fresh)) problems.push(`${opts.dna} is out of date`);
  for (const p of plan(fresh, opts.targets ?? loadConfig(root).targets?.join(',') ?? 'all', root, opts.docs)) if (p.changed) problems.push(`${p.path} is ${p.isNew ? 'missing' : 'out of date'}`);
  if (problems.length) {
    console.error(pc.red('✗ Agent context is stale:'));
    problems.forEach(p => console.error('  - ' + p));
    console.error(pc.dim('Run: themedna sync'));
    process.exit(1);
  }
  console.log(pc.green('✓ Agent context is up to date'));
}
