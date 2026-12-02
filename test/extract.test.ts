import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { extractAll } from '../src/extractors/index.js';
import { apply, plan, START } from '../src/commands/shared.js';
import { resolveTargets } from '../src/adapters/index.js';

const FIX = path.join(import.meta.dirname, 'fixtures', 'next-app');

test('extracts stack, tokens (light+dark), components and variants', async () => {
  const dna = await extractAll(FIX);
  assert.match(dna.stack.framework, /Next\.js \(App Router\)/);
  assert.equal(dna.stack.darkMode, true);
  const primary = dna.tokens.find(t => t.name === '--primary')!;
  assert.equal(primary.values.dark, '210 40% 98%');
  assert.equal(primary.utility, 'bg-primary');
  assert.ok(dna.tokens.some(t => t.name === '--shadow-card'), 'last declaration without semicolon is captured');
  const button = dna.components.find(c => c.name === 'Button')!;
  assert.deepEqual(button.variants.variant, ['default', 'outline']);
  assert.deepEqual(button.props.map(p => p.name), ['variant', 'size', 'asChild']);
  assert.equal(button.importPath, '@/components/ui/button');
  assert.ok(button.example?.code.includes('<Button variant="outline"'));
  assert.equal(dna.patterns.antiPatterns.hardcodedColors, 1);
});

test('generate writes every target, preserves user content, and is idempotent', async () => {
  const dna = await extractAll(FIX);
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'themedna-'));
  fs.writeFileSync(path.join(out, 'AGENTS.md'), '# My own notes\nKeep this.\n');
  apply(plan(dna, 'all', out));
  for (const f of ['.cursor/rules/design-system.mdc', '.github/copilot-instructions.md', '.windsurf/rules/design-system.md', 'CLAUDE.md', '.claude/skills/use-button/SKILL.md', '.claude/skills/new-page/SKILL.md', 'docs/ai/components.md'])
    assert.ok(fs.existsSync(path.join(out, f)), f);
  const agents = fs.readFileSync(path.join(out, 'AGENTS.md'), 'utf8');
  assert.ok(agents.startsWith('# My own notes') && agents.includes(START));
  assert.equal(plan(dna, 'all', out).filter(p => p.changed).length, 0, 'second run changes nothing');
});

test('unknown target is rejected', () => {
  assert.throws(() => resolveTargets('cursor,nope'), /Unknown target/);
});

test('extracts Angular attribute-selector components without crashing', async () => {
  const NG = path.join(import.meta.dirname, 'fixtures', 'ng-app');
  const dna = await extractAll(NG);
  const row = dna.components.find(c => c.selector === '[app-table-four-campaign-row]')!;
  assert.ok(row, 'row component is detected');
  assert.ok(row.example && row.example.code.length > 0, 'row has a non-empty example');
  assert.ok(row.example!.code.includes('app-table-four-campaign-row'), 'example references the selector');
  const campaign = row.props.find(p => p.name === 'campaign')!;
  assert.equal(campaign.isRequired, true, 'campaign input is required');
  const badge = dna.components.find(c => c.name === 'BadgeComponent')!;
  assert.ok(badge.example!.code.startsWith('<app-badge'), 'badge example starts with <app-badge');
});
