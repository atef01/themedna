import path from 'node:path';
import pc from 'picocolors';
import { writeDna } from '../dna.js';
import { extractAll } from '../extractors/index.js';

export async function extractCommand(dir: string, opts: { out: string }) {
  const dna = await extractAll(dir);
  writeDna(path.resolve(opts.out), dna);
  console.log(pc.green(`✓ ${opts.out}`) + pc.dim(`  ${dna.stack.framework} · ${dna.tokens.length} tokens · ${dna.components.length} components · ${dna.pages.length} pages`));
}
