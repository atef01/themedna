import path from 'node:path';
import fs from 'node:fs';
import pc from 'picocolors';
import { loadConfig } from '../config.js';
import { buildCtx } from '../context.js';
import { extractAll } from '../extractors/index.js';
import { extractionWarnings } from '../extractors/warnings.js';

function countByExt(files: string[], extensions: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const ext of extensions) counts[ext] = 0;
  for (const f of files) {
    const ext = path.extname(f);
    if (ext && counts.hasOwnProperty(ext)) counts[ext]++;
  }
  return counts;
}

export async function doctorCommand(dir: string) {
  const root = path.resolve(dir);
  const config = loadConfig(root);
  let ctx = buildCtx(root, config);

  // Use the same framework enhancement as extractAll
  const { enhanceCtxWithFramework } = await import('../extractors/stack.js');
  ctx = enhanceCtxWithFramework(ctx);

  const { dna, warnings } = await extractAll(root);

  console.log(pc.bold('themedna doctor'));
  console.log(pc.dim('─'.repeat(50)));
  console.log(pc.bold('Resolved root:'), root);
  console.log(pc.bold('Package.json:'), fs.existsSync(path.join(root, 'package.json')) ? path.join(root, 'package.json') : pc.red('NOT FOUND'));
  if (fs.existsSync(path.join(root, 'package.json'))) {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    console.log(pc.bold('  name:'), pkg.name ?? '(unnamed)');
  }
  console.log(pc.bold('Framework:'), dna.stack.framework);
  console.log(pc.bold('Styling:'), dna.stack.styling.join(', ') || 'plain CSS');
  console.log(pc.dim('─'.repeat(50)));

  console.log(pc.bold('Source files by extension:'));
  const extCounts = countByExt(ctx.files, ['.tsx', '.jsx', '.ts', '.html', '.vue', '.svelte']);
  for (const [ext, count] of Object.entries(extCounts)) {
    if (count > 0) console.log(`  ${ext}: ${count}`);
  }
  console.log(pc.bold('Style files:'), ctx.styles.length);
  console.log(pc.bold('Tokens by category:'));
  const tokensByCat: Record<string, number> = {};
  for (const t of dna.tokens) tokensByCat[t.category] = (tokensByCat[t.category] ?? 0) + 1;
  for (const [cat, count] of Object.entries(tokensByCat)) console.log(`  ${cat}: ${count}`);
  if (Object.keys(tokensByCat).length === 0) console.log(pc.dim('  (none)'));
  console.log(pc.bold('Components:'), dna.components.length);
  console.log(pc.dim('─'.repeat(50)));

  console.log(pc.bold('Config file:'), fs.existsSync(path.join(root, 'themedna.config.json')) ? 'themedna.config.json' : pc.dim('(none, using defaults)'));
  console.log(pc.bold('Ignored folders:'), config.ignore?.length ? config.ignore.join(', ') : '(defaults only)');
  console.log(pc.dim('─'.repeat(50)));

  if (warnings.length) {
    console.log(pc.yellow('Warnings:'));
    warnings.forEach(w => console.log(pc.yellow('  - ' + w)));
    console.log(pc.dim('─'.repeat(50)));
    console.log(pc.red(`${warnings.length} problem(s) found`));
    process.exit(1);
  } else {
    console.log(pc.green('Looks healthy'));
  }
}