import type { Ctx } from '../context.js';
import type { Dna } from '../dna.js';
import { uniq } from '../util.js';
import fs from 'node:fs';
import path from 'node:path';

function findPackageJsonWithFramework(startDir: string, maxLevels = 3): { pkg: any; dir: string } | null {
  let current = startDir;
  for (let i = 0; i <= maxLevels; i++) {
    const pkgPath = path.join(current, 'package.json');
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      const deps = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies };
      if (deps.react || deps.next || deps['@angular/core'] || deps.vue) {
        return { pkg, dir: current };
      }
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return null;
}

export function detectStack(ctx: Ctx): Dna['stack'] {
  const pkg = ctx.pkg ?? {};
  const deps = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies };
  const has = (k: string) => k in deps;

  const appRouter = ctx.files.some(f => /[\\/]app[\\/]layout\.[tj]sx$/.test(f));

  let framework = 'Unknown';
  let frameworkLabel = '';

  if (has('next')) {
    framework = 'Next.js';
    frameworkLabel = appRouter ? 'Next.js (App Router)' : 'Next.js (Pages Router)';
  } else if (has('@angular/core')) {
    framework = 'Angular';
    frameworkLabel = 'Angular' + (has('@angular/material') ? ' + Angular Material' : '');
  } else if (has('react')) {
    framework = 'React';
    frameworkLabel = 'React';
  } else if (has('vue')) {
    framework = 'Vue';
    frameworkLabel = 'Vue';
  }

  // Extra framework labels
  if (has('vite') && framework !== 'Unknown') {
    frameworkLabel += ' + Vite';
  } else if (has('vite') && framework === 'Unknown') {
    framework = 'Vite';
    frameworkLabel = 'Vite';
  }
  if (has('react-scripts') && framework !== 'Unknown') {
    frameworkLabel += ' + Create React App';
  }
  if (has('@remix-run/react') && framework !== 'Unknown') {
    frameworkLabel += ' + Remix';
  }
  if (has('astro') && framework !== 'Unknown') {
    frameworkLabel += ' + Astro';
  } else if (has('astro') && framework === 'Unknown') {
    framework = 'Astro';
    frameworkLabel = 'Astro';
  }

  const styling = uniq([
    has('tailwindcss') && `Tailwind CSS ${deps.tailwindcss}`,
    has('class-variance-authority') && 'class-variance-authority (cva)',
    has('tailwind-merge') && 'tailwind-merge',
    has('@radix-ui/react-slot') && 'Radix UI',
    has('styled-components') && 'styled-components',
    has('@emotion/react') && 'Emotion',
    ctx.styles.some(f => f.endsWith('.scss')) && 'SCSS',
  ].filter((x): x is string => typeof x === 'string'));

  return { framework: frameworkLabel || 'Unknown', styling, darkMode: false };
}

/** Try to find a better package.json with framework info by walking up parent directories. */
export function enhanceCtxWithFramework(ctx: Ctx): Ctx {
  if (ctx.pkg && (ctx.pkg.dependencies?.react || ctx.pkg.dependencies?.next || ctx.pkg.dependencies?.['@angular/core'] || ctx.pkg.dependencies?.vue || ctx.pkg.devDependencies?.react || ctx.pkg.devDependencies?.next || ctx.pkg.devDependencies?.['@angular/core'] || ctx.pkg.devDependencies?.vue || ctx.pkg.peerDependencies?.react || ctx.pkg.peerDependencies?.next || ctx.pkg.peerDependencies?.['@angular/core'] || ctx.pkg.peerDependencies?.vue)) {
    return ctx; // already has framework info
  }
  const found = findPackageJsonWithFramework(ctx.root);
  if (found) {
    return { ...ctx, pkg: found.pkg };
  }
  return ctx;
}