import path from 'node:path';
import { Config } from './config.js';
import { IGNORE, read, readJson, walk } from './util.js';

export interface SrcFile { f: string; rel: string; text: string }
export interface Ctx {
  root: string;
  files: string[];
  src: SrcFile[];
  styles: string[];
  pkg: any;
  tsconfig: any;
  config: Config;
  isTailwind: boolean;
  isAngular: boolean;
  hasCva: boolean;
  rel: (p: string) => string;
}

export function buildCtx(root: string, config: Config): Ctx {
  const ignore = new Set([...IGNORE, ...(config.ignore ?? [])]);
  const files = walk(root, ignore);
  const rel = (p: string) => path.relative(root, p).split(path.sep).join('/');
  const pkg = readJson(path.join(root, 'package.json')) ?? {};
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  return {
    root, files, rel, config, pkg,
    tsconfig: readJson(path.join(root, 'tsconfig.json')) ?? {},
    styles: files.filter(f => /\.(css|scss|sass|less)$/.test(f)),
    src: files.filter(f => /\.(tsx|jsx|ts|html)$/.test(f) && !/\.(spec|test|stories|d)\.[tj]sx?$/.test(f)).map(f => ({ f, rel: rel(f), text: read(f) })),
    isTailwind: 'tailwindcss' in deps,
    isAngular: '@angular/core' in deps,
    hasCva: 'class-variance-authority' in deps,
  };
}
