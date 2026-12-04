import path from 'node:path';
import chokidar from 'chokidar';
import pc from 'picocolors';
import { syncCommand } from './sync.js';

const GENERATED = /(node_modules|[\\/]\.git[\\/]|[\\/]dist[\\/]|[\\/]\.next[\\/]|[\\/]themedna[\\/]|[\\/]\.cursor[\\/]|[\\/]\.claude[\\/]|[\\/]\.windsurf[\\/]|[\\/]docs[\\/]ai[\\/]|AGENTS\.md|CLAUDE\.md|copilot-instructions\.md)/;

export async function watchCommand(dir: string, opts: { targets?: string; docs: boolean; dna: string; profile?: string }) {
  const root = path.resolve(dir);
  let timer: NodeJS.Timeout | undefined;
  const run = () => syncCommand(root, opts).catch(e => console.error(pc.red(String(e.message ?? e))));
  await run();
  console.log(pc.cyan('Watching for theme changes… (Ctrl+C to stop)'));
  chokidar.watch(root, { ignoreInitial: true, ignored: p => GENERATED.test(p) })
    .on('all', (_ev, file) => {
      if (!/\.(css|scss|sass|less|tsx|jsx|ts|html|json|js|mjs|cjs)$/.test(file)) return;
      clearTimeout(timer);
      timer = setTimeout(run, 400);
    });
}
