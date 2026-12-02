import path from 'node:path';
import pc from 'picocolors';
import { loadConfig } from '../config.js';
import { readDna } from '../dna.js';
import { apply, plan } from './shared.js';

export async function generateCommand(opts: { in: string; targets?: string; out: string; docs: boolean }) {
  const dna = readDna(path.resolve(opts.in));
  const outDir = path.resolve(opts.out);
  const targets = opts.targets ?? loadConfig(outDir).targets?.join(',') ?? 'all';
  const planned = plan(dna, targets, outDir, opts.docs);
  apply(planned);
  for (const p of planned) console.log(p.changed ? pc.green(`✓ ${p.isNew ? 'created' : 'updated'}`) : pc.dim('· unchanged'), p.path);
}
