import path from 'node:path';
import { loadConfig } from '../config.js';
import { buildCtx } from '../context.js';
import { Dna, emptyDna } from '../dna.js';
import { extractComponents } from './components.js';
import { extractPatterns } from './patterns.js';
import { generatedRules } from './rules.js';
import { detectStack } from './stack.js';
import { extractTokens } from './tokens.js';
import { extractStorybookData } from './storybook.js';

export async function extractAll(rootDir: string): Promise<Dna> {
  const root = path.resolve(rootDir);
  const config = loadConfig(root);
  const ctx = buildCtx(root, config);
  const dna = emptyDna(config.name ?? ctx.pkg.name ?? path.basename(root));
  dna.stack = detectStack(ctx);
  const { tokens, tailwindConfig } = await extractTokens(ctx);
  dna.tokens = tokens;
  dna.stack.tailwindConfig = tailwindConfig;
  dna.stack.darkMode = tokens.some(t => t.values.dark !== undefined);
  const { components, pages } = extractComponents(ctx);
  const storyFiles = ctx.files.filter(f => /\.stories\.[tj]sx?$/.test(f));
  const storyData = extractStorybookData(storyFiles);
  for (const c of components) {
    const sd = storyData.find(s => s.componentName === c.name);
    if (sd) c.storybook = sd;
  }
  dna.components = components;
  dna.pages = pages;
  dna.patterns = extractPatterns(ctx);
  dna.rules = generatedRules(ctx, dna);
  return dna;
}
