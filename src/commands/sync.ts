import path from 'node:path';
import pc from 'picocolors';
import { loadConfig } from '../config.js';
import { writeDna } from '../dna.js';
import { extractAll } from '../extractors/index.js';
import { apply, plan } from './shared.js';

export async function syncCommand(dir: string, opts: { targets?: string; docs: boolean; dna: string }) {
  const root = path.resolve(dir);
  const dna = await extractAll(root);
  writeDna(path.join(root, opts.dna), dna);
  const planned = plan(dna, opts.targets ?? loadConfig(root).targets?.join(',') ?? 'all', root, opts.docs);
  apply(planned);
  const changed = planned.filter(p => p.changed).length;
  console.log(pc.green(`✓ synced`) + pc.dim(`  ${dna.tokens.length} tokens · ${dna.components.length} components · ${changed}/${planned.length} files changed`));
}
