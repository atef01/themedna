import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import fs from 'node:fs';
import path from 'node:path';
import { readDna } from '../dna.js';
import type { Dna } from '../dna.js';

function loadDna(): Dna | null {
  const file = path.resolve(process.cwd(), 'themedna', 'dna.json');
  if (!fs.existsSync(file)) return null;
  try { return readDna(file); } catch { return null; }
}

export async function mcpCommand() {
  const server = new McpServer({ name: 'themedna', version: '0.1.0' });

  server.tool('list_components', 'List all available components in the design system', async () => {
    const dna = loadDna();
    if (!dna) return { content: [{ type: 'text', text: 'No dna.json found. Run "themedna sync" first.' }] };
    const list = dna.components.map(c => ({ name: c.name, framework: c.framework, file: c.file, importPath: c.importPath }));
    return { content: [{ type: 'text', text: JSON.stringify(list, null, 2) }] };
  });

  server.tool('get_component', 'Get full component data (props, types, JSDoc, variants) by name', { componentName: z.string() }, async ({ componentName }) => {
    const dna = loadDna();
    if (!dna) return { content: [{ type: 'text', text: 'No dna.json found. Run "themedna sync" first.' }] };
    const c = dna.components.find(x => x.name === componentName);
    if (!c) return { content: [{ type: 'text', text: `Component "${componentName}" not found.` }] };
    return { content: [{ type: 'text', text: JSON.stringify(c, null, 2) }] };
  });

  server.tool('find_token', 'Find a design token by name (e.g. "primary", "spacing-md")', { tokenName: z.string() }, async ({ tokenName }) => {
    const dna = loadDna();
    if (!dna) return { content: [{ type: 'text', text: 'No dna.json found. Run "themedna sync" first.' }] };
    const q = tokenName.toLowerCase();
    const matches = dna.tokens.filter(t => t.name.toLowerCase().includes(q) || (t.utility ?? '').toLowerCase().includes(q));
    if (!matches.length) return { content: [{ type: 'text', text: `No token matching "${tokenName}".` }] };
    return { content: [{ type: 'text', text: JSON.stringify(matches, null, 2) }] };
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}
