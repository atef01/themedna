import path from 'node:path';
import fs from 'node:fs';
import pc from 'picocolors';
import { readDna, writeDna, type Token } from '../dna.js';

interface W3CToken {
  $value: string;
  $type?: string;
  $description?: string;
  $extensions?: Record<string, unknown>;
  [key: string]: unknown;
}

interface W3CTokensFile {
  [group: string]: W3CToken | W3CTokensFile;
}

const W3C_TYPE_TO_CATEGORY: Record<string, Token['category']> = {
  color: 'color',
  dimension: 'spacing',
  fontFamily: 'typography',
  fontWeight: 'typography',
  fontSize: 'typography',
  lineHeight: 'typography',
  letterSpacing: 'typography',
  duration: 'motion',
  cubicBezier: 'motion',
  borderRadius: 'radius',
  boxShadow: 'shadow',
  opacity: 'other',
  border: 'other',
  gradient: 'color',
  stroke: 'color',
  fill: 'color',
};

function flattenW3CTokens(obj: W3CTokensFile, prefix = ''): Array<{ name: string; value: string; type?: string; description?: string }> {
  const result: Array<{ name: string; value: string; type?: string; description?: string }> = [];
  for (const [key, value] of Object.entries(obj)) {
    const newPrefix = prefix ? `${prefix}-${key}` : key;
    if (value && typeof value === 'object' && '$value' in value) {
      const token = value as W3CToken;
      result.push({
        name: newPrefix,
        value: String(token.$value),
        type: token.$type,
        description: token.$description,
      });
    } else if (value && typeof value === 'object') {
      result.push(...flattenW3CTokens(value as W3CTokensFile, newPrefix));
    }
  }
  return result;
}

function categorizeW3CToken(name: string, type?: string): Token['category'] {
  if (type && W3C_TYPE_TO_CATEGORY[type]) return W3C_TYPE_TO_CATEGORY[type];
  const s = name.toLowerCase();
  if (/color|palette|brand|surface|background|foreground|primary|secondary|accent|muted|border|ring|destructive|card|popover|input|success|warning|danger|info|sidebar|chart/.test(s)) return 'color';
  if (/radius|rounded/.test(s)) return 'radius';
  if (/shadow|elevation/.test(s)) return 'shadow';
  if (/font|typeface|family/.test(s)) return 'typography';
  if (/(^|-)(text|leading|tracking|line-height|letter)/.test(s)) return 'typography';
  if (/spacing|space|gap|padding|margin|gutter/.test(s)) return 'spacing';
  if (/duration|ease|transition|animation/.test(s)) return 'motion';
  if (/breakpoint|screen/.test(s)) return 'breakpoints';
  if (/z-?index|(^|-)z-/.test(s)) return 'layering';
  return 'other';
}

function w3cTokenToToken(t: { name: string; value: string; type?: string; description?: string }): Token {
  const cat = categorizeW3CToken(t.name, t.type);
  return {
    name: `--${t.name}`,
    category: cat,
    values: { default: t.value },
    source: 'w3c-import',
    utility: cat === 'color' ? `bg-${t.name.replace(/\./g, '-')}` : undefined,
  };
}

export async function importTokensCommand(file: string) {
  const dnaPath = path.join(process.cwd(), 'themedna', 'dna.json');
  if (!fs.existsSync(dnaPath)) {
    console.error(pc.red('✗ themedna/dna.json not found. Run "themedna sync" or "themedna extract" first.'));
    process.exit(1);
  }

  let raw: string;
  try {
    raw = fs.readFileSync(path.resolve(file), 'utf8');
  } catch {
    console.error(pc.red(`✗ Could not read file: ${file}`));
    process.exit(1);
  }

  let w3cData: W3CTokensFile;
  try {
    w3cData = JSON.parse(raw);
  } catch {
    console.error(pc.red(`✗ Invalid JSON in: ${file}`));
    process.exit(1);
  }

  const flat = flattenW3CTokens(w3cData);
  if (flat.length === 0) {
    console.log(pc.yellow('No W3C design tokens found (expected $value fields).'));
    return;
  }

  const dna = readDna(dnaPath);
  const existingNames = new Set(dna.tokens.map(t => t.name));
  let added = 0, updated = 0;

  for (const w3cToken of flat) {
    const token = w3cTokenToToken(w3cToken);
    const existingIdx = dna.tokens.findIndex(t => t.name === token.name);
    if (existingIdx >= 0) {
      dna.tokens[existingIdx] = { ...dna.tokens[existingIdx], ...token };
      updated++;
    } else {
      dna.tokens.push(token);
      added++;
    }
  }

  writeDna(dnaPath, dna);
  console.log(pc.green(`✓ Imported ${added} new, updated ${updated} existing tokens from ${file}`));
}