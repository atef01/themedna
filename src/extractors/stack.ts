import type { Ctx } from '../context.js';
import type { Dna } from '../dna.js';
import { uniq } from '../util.js';

export function detectStack(ctx: Ctx): Dna['stack'] {
  const deps = { ...ctx.pkg.dependencies, ...ctx.pkg.devDependencies };
  const has = (k: string) => k in deps;
  const appRouter = ctx.files.some(f => /[\\/]app[\\/]layout\.[tj]sx$/.test(f));
  const framework = has('next') ? `Next.js (${appRouter ? 'App Router' : 'Pages Router'})`
    : has('@angular/core') ? 'Angular' + (has('@angular/material') ? ' + Angular Material' : '')
    : has('react') ? 'React' : has('vue') ? 'Vue' : 'Unknown';
  const styling = uniq([
    has('tailwindcss') && `Tailwind CSS ${deps.tailwindcss}`,
    has('class-variance-authority') && 'class-variance-authority (cva)',
    has('tailwind-merge') && 'tailwind-merge',
    has('@radix-ui/react-slot') && 'Radix UI',
    has('styled-components') && 'styled-components',
    has('@emotion/react') && 'Emotion',
    ctx.styles.some(f => f.endsWith('.scss')) && 'SCSS',
  ].filter((x): x is string => typeof x === 'string'));
  return { framework, styling, darkMode: false };
}
