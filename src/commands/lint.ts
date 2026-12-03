import fs from 'node:fs';
import path from 'node:path';
import pc from 'picocolors';
import { githubAnnotation } from '../lint/format.js';
import { lintProject } from '../lint/index.js';

export async function lintCommand(paths: string[], opts: { dir: string; dna?: string; json?: boolean; quiet?: boolean; maxWarnings?: string; format?: string }) {
  if (paths.length === 1 && opts.dir === '.' && fs.existsSync(path.join(paths[0], 'package.json'))) {
    opts.dir = paths[0];
    paths = [];
  }
  const { findings: all, filesScanned } = await lintProject(opts.dir, { paths, dnaFile: opts.dna });
  const findings = opts.quiet ? all.filter(f => f.severity === 'error') : all;
  const errors = all.filter(f => f.severity === 'error').length;
  const warnings = all.filter(f => f.severity === 'warn').length;
  const format = opts.json ? 'json' : (opts.format ?? 'pretty');
  const projectRoot = path.resolve(opts.dir);

  if (format === 'json') {
    console.log(JSON.stringify({ filesScanned, errors, warnings, findings }, null, 2));
  } else if (format === 'github') {
    const base = process.env.GITHUB_WORKSPACE ?? process.cwd();
    for (const f of findings) {
      const rel = path.relative(base, path.resolve(projectRoot, f.file)).replace(/\\/g, '/');
      console.log(githubAnnotation(f, rel));
    }
    const files = new Set(all.map(f => f.file)).size;
    console.log('');
    if (filesScanned === 0) console.log(pc.yellow('⚠ 0 files scanned — check your paths / lint.ignore config'));
    else if (!all.length) console.log(pc.green(`✓ No design-system violations (${filesScanned} files scanned)`));
    else console.log((errors ? pc.red : pc.yellow)(`✖ ${all.length} problem${all.length === 1 ? '' : 's'} (${errors} error${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'}) in ${files} file${files === 1 ? '' : 's'}`) + pc.dim(`  · ${filesScanned} scanned`));
    if (process.env.GITHUB_STEP_SUMMARY) {
      const counts = new Map<string, number>();
      for (const f of all) counts.set(f.rule, (counts.get(f.rule) ?? 0) + 1);
      const lines = ['### themedna lint', '', `${errors} errors, ${warnings} warnings in ${filesScanned} files`, '', '| Rule | Count |', '|---|---|'];
      for (const [rule, n] of counts) lines.push(`| ${rule} | ${n} |`);
      fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
    }
  } else {
    let cur = '';
    for (const f of findings) {
      if (f.file !== cur) { cur = f.file; console.log('\n' + pc.underline(f.file)); }
      const tag = f.severity === 'error' ? pc.red('error') : pc.yellow('warn ');
      console.log(`  ${pc.dim(`${f.line}:${f.col}`.padEnd(7))} ${tag}  ${f.message}${f.suggestion ? pc.dim(' → ' + f.suggestion) : ''}  ${pc.dim(f.rule)}`);
    }
    const files = new Set(all.map(f => f.file)).size;
    const rep = new Map<string, number>();
    for (const f of all) if (f.rule === 'arbitrary-value' && f.match) { const k = f.match.split(':').pop()!; rep.set(k, (rep.get(k) ?? 0) + 1); }
    const top = [...rep.entries()].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).slice(0, 8);
    if (top.length && !opts.quiet) {
      console.log(pc.bold('Repeated arbitrary values — candidates for a design token:'));
      top.forEach(([k, n]) => console.log(`  ${String(n).padStart(3)}×  ${k}`));
      console.log('');
    }
    console.log('');
    if (filesScanned === 0) console.log(pc.yellow('⚠ 0 files scanned — check your paths / lint.ignore config'));
    else if (!all.length) console.log(pc.green(`✓ No design-system violations (${filesScanned} files scanned)`));
    else console.log((errors ? pc.red : pc.yellow)(`✖ ${all.length} problem${all.length === 1 ? '' : 's'} (${errors} error${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'}) in ${files} file${files === 1 ? '' : 's'}`) + pc.dim(`  · ${filesScanned} scanned`));
  }
  const tooManyWarnings = opts.maxWarnings !== undefined && warnings > Number(opts.maxWarnings);
  if (errors > 0 || tooManyWarnings) process.exit(1);
}