import path from 'node:path';
import fs from 'node:fs';
import type { Ctx } from '../context.js';
import type { Dna } from '../dna.js';

export function extractionWarnings(ctx: Ctx, dna: Dna): string[] {
  const warnings: string[] = [];

  // No package.json found at the project root
  const pkgPath = path.join(ctx.root, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    warnings.push(`No package.json in ${ctx.root}. Run themedna from your app folder or pass the folder: themedna sync ./my-app`);
  }

  // Zero source files scanned
  if (ctx.src.length === 0) {
    warnings.push(`No .tsx/.jsx/.ts/.html files found under ${ctx.root}. Wrong folder, or everything is in an ignored directory.`);
  }

  // Framework is Unknown
  if (dna.stack.framework === 'Unknown') {
    warnings.push(`No framework detected (react/next/@angular/core/vue). Check dependencies in package.json.`);
  }

  // Zero tokens
  if (dna.tokens.length === 0) {
    warnings.push(`No design tokens found. Tokens come from CSS variables (--name: value), SCSS variables ($name) or a Tailwind config.`);
  }

  // Zero components but source files exist
  if (dna.components.length === 0 && ctx.src.length > 0) {
    warnings.push(`No components detected. Components are recognized in folders named components, ui, shared, elements, primitives, widgets, atoms or molecules; add folders with \`componentDirs\` in themedna.config.json.`);
  }

  return warnings;
}