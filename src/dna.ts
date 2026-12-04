import { z } from 'zod';
import fs from 'node:fs';
import path from 'node:path';

export const TokenCategory = z.enum(['color', 'typography', 'spacing', 'radius', 'shadow', 'motion', 'breakpoints', 'layering', 'other']);

export const Token = z.object({
  name: z.string(),
  category: TokenCategory,
  values: z.object({ default: z.string(), dark: z.string().optional() }),
  source: z.string(),
  utility: z.string().optional(),
});

export const Prop = z.object({
  name: z.string(),
  type: z.string(),
  isRequired: z.boolean(),
  defaultValue: z.string().optional(),
  jsDoc: z.string().optional(),
  /** Angular inputs/outputs vs plain React props. Optional for backward compat. */
  kind: z.enum(['prop', 'input', 'output']).optional(),
});

export const StorybookData = z.object({
  componentName: z.string().optional(),
  args: z.record(z.string(), z.any()).optional(),
  argTypes: z.record(z.string(), z.any()).optional(),
  descriptions: z.record(z.string(), z.string()).optional(),
});

export const Component = z.object({
  name: z.string(),
  framework: z.enum(['react', 'angular']),
  file: z.string(),
  importPath: z.string(),
  selector: z.string().optional(),
  description: z.string().optional(),
  props: z.array(Prop),
  variants: z.record(z.string(), z.array(z.string())),
  storybook: StorybookData.optional(),
  templateUsage: z.array(z.string()).optional(),
  example: z.object({ code: z.string(), file: z.string() }).optional(),
  usage: z.number().optional(),
});

export const Page = z.object({ file: z.string(), snippet: z.string() });

export const Patterns = z.object({
  topClasses: z.array(z.tuple([z.string(), z.number()])),
  layoutFile: z.string().optional(),
  layoutSnippet: z.string().optional(),
  antiPatterns: z.object({ hardcodedColors: z.number(), arbitraryValues: z.number() }),
});

export const Rule = z.object({
  id: z.string(),
  text: z.string(),
  severity: z.enum(['must', 'should']),
  origin: z.enum(['generated', 'user']),
});

export const LayoutShell = z.object({
  component: z.string(),
  file: z.string().optional(),
});

export const LayoutRoute = z.object({
  path: z.string(),
  component: z.string(),
  layout: z.string().nullable(),
});

export const Layout = z.object({
  shell: z.array(LayoutShell).default([]),
  routes: z.array(LayoutRoute).default([]),
  graph: z.string().default(''),
});

export const Dna = z.object({
  version: z.literal(1),
  name: z.string(),
  generatedAt: z.string(),
  stack: z.object({ framework: z.string(), styling: z.array(z.string()), darkMode: z.boolean(), tailwindConfig: z.string().optional() }),
  tokens: z.array(Token),
  components: z.array(Component),
  pages: z.array(Page),
  patterns: Patterns,
  rules: z.array(Rule),
  layout: Layout.optional(),
});

export type Dna = z.infer<typeof Dna>;
export type Token = z.infer<typeof Token>;
export type Component = z.infer<typeof Component>;
export type Page = z.infer<typeof Page>;
export type Rule = z.infer<typeof Rule>;
export type StorybookData = z.infer<typeof StorybookData>;
export type Layout = z.infer<typeof Layout>;
export type LayoutShell = z.infer<typeof LayoutShell>;
export type LayoutRoute = z.infer<typeof LayoutRoute>;

export function emptyDna(name: string): Dna {
  return {
    version: 1, name, generatedAt: new Date().toISOString(),
    stack: { framework: 'Unknown', styling: [], darkMode: false },
    tokens: [], components: [], pages: [],
    patterns: { topClasses: [], antiPatterns: { hardcodedColors: 0, arbitraryValues: 0 } },
    rules: [],
    layout: { shell: [], routes: [], graph: '' },
  };
}

/** Stable string for drift detection (ignores the timestamp). */
export const stable = (d: Dna) => JSON.stringify({ ...d, generatedAt: '' });

export function writeDna(file: string, dna: Dna) {
  Dna.parse(dna);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(dna, null, 2) + '\n');
}

export function readDna(file: string): Dna {
  if (!fs.existsSync(file)) throw new Error(`DNA file not found: ${file}. Run "themedna extract" first.`);
  return Dna.parse(JSON.parse(fs.readFileSync(file, 'utf8')));
}
