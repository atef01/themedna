import fs from 'node:fs';
import path from 'node:path';
import pc from 'picocolors';
import { CONFIG_FILE } from '../config.js';

export function initCommand(dir: string) {
  const file = path.join(path.resolve(dir), CONFIG_FILE);
  if (fs.existsSync(file)) return console.log(pc.yellow(`${CONFIG_FILE} already exists.`));
  fs.writeFileSync(file, JSON.stringify({
    name: 'My Design System',
    targets: ['cursor', 'copilot', 'windsurf', 'agents', 'claude'],
    ignore: [],
    componentDirs: [],
    rules: [{ id: 'example', text: 'Replace me with a project-specific rule.', severity: 'should' }],
  }, null, 2) + '\n');
  console.log(pc.green(`✓ Created ${CONFIG_FILE}`));
}
