import fs from 'node:fs';
import path from 'node:path';
import pc from 'picocolors';
import prompts from 'prompts';
import { CONFIG_FILE } from '../config.js';

interface InitOptions {
  yes?: boolean;
}

export async function initCommand(dir: string, options: InitOptions = {}) {
  const file = path.join(path.resolve(dir), CONFIG_FILE);
  if (fs.existsSync(file)) return console.log(pc.yellow(`${CONFIG_FILE} already exists.`));

  const interactive = process.stdin.isTTY && !options.yes;

  let config: Record<string, unknown> = {
    name: 'My Design System',
    targets: ['cursor', 'copilot', 'windsurf', 'agents', 'claude'],
    ignore: [],
    componentDirs: [],
    rules: [{ id: 'example', text: 'Replace me with a project-specific rule.', severity: 'should' }],
  };

  if (interactive) {
    try {
      const answers = await prompts([
        {
          type: 'select',
          name: 'framework',
          message: 'Which framework are you using?',
          choices: [
            { title: 'Next.js/React', value: 'react' },
            { title: 'Angular', value: 'angular' },
            { title: 'Both', value: 'both' },
          ],
          initial: 0,
        },
        {
          type: 'multiselect',
          name: 'agents',
          message: 'Which AI coding agents do you use?',
          choices: [
            { title: 'cursor', value: 'cursor' },
            { title: 'copilot', value: 'copilot' },
            { title: 'windsurf', value: 'windsurf' },
            { title: 'claude', value: 'claude' },
            { title: 'gemini', value: 'gemini' },
            { title: 'cline', value: 'cline' },
            { title: 'aider', value: 'aider' },
            { title: 'zed', value: 'zed' },
            { title: 'jetbrains', value: 'jetbrains' },
            { title: 'amazonq', value: 'amazonq' },
            { title: 'kilo', value: 'kilo' },
          ],
          min: 1,
        },
        {
          type: 'confirm',
          name: 'storybook',
          message: 'Do you use Storybook in this project?',
          initial: false,
        },
        {
          type: 'confirm',
          name: 'linting',
          message: 'Do you want to enable design system linting?',
          initial: true,
        },
      ]);

      if (answers.framework === undefined || answers.agents === undefined) {
        console.log(pc.yellow('Init cancelled.'));
        return;
      }

      config = {
        name: 'My Design System',
        targets: answers.agents,
        ignore: [],
        componentDirs: [],
        rules: [{ id: 'example', text: 'Replace me with a project-specific rule.', severity: 'should' }],
      };

      if (answers.framework === 'angular' || answers.framework === 'both') {
        config.framework = answers.framework;
      }
      if (answers.storybook) {
        config.storybook = true;
      }
      if (answers.linting) {
        config.lint = { rules: { 'arbitrary-value': 'warn' }, allowColors: [], ignore: [] };
      }
    } catch {
      console.log(pc.yellow('Init cancelled.'));
      return;
    }
  }

  fs.writeFileSync(file, JSON.stringify(config, null, 2) + '\n');
  console.log(pc.green(`✓ Created ${CONFIG_FILE}`));
}