import type { Finding } from './index.js';

const esc = (s: string) => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const escProp = (s: string) => esc(s).replace(/:/g, '%3A').replace(/,/g, '%2C');

/** One GitHub workflow-command annotation line. `file` must be relative to the repo root. */
export function githubAnnotation(f: Finding, file: string): string {
  const level = f.severity === 'error' ? 'error' : 'warning';
  const msg = f.suggestion ? `${f.message} → ${f.suggestion}` : f.message;
  return `::${level} file=${escProp(file)},line=${f.line},col=${f.col},title=${escProp(f.rule)}::${esc(msg)}`;
}
