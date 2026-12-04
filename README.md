<p align="center">
  <img src="assets/cover.png" alt="themedna — extract your theme's DNA into rules, skills and docs for AI coding agents" width="100%">
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/themedna"><img src="https://img.shields.io/npm/v/themedna?color=cb3837&logo=npm" alt="npm version"></a>
  <a href="https://www.npmjs.com/package/themedna"><img src="https://img.shields.io/npm/dm/themedna?color=cb3837&logo=npm" alt="npm downloads"></a>
  <a href="https://github.com/atef01/themedna/blob/main/LICENSE"><img src="https://img.shields.io/npm/l/themedna?color=blue" alt="License: MIT"></a>
  <a href="https://github.com/atef01/themedna/actions/workflows/ci.yml"><img src="https://github.com/atef01/themedna/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

# themedna

Extract the DNA of an Angular / Next.js theme and generate **Rules**, **Skills** and **Docs** for AI coding agents (Cursor, GitHub Copilot, Windsurf, Claude Code, Codex / AGENTS.md).

Stop re-explaining your design system to every agent. Point `themedna` at your app once — it reads the real theme source and writes the agent files for you.

```text
Scan → Extract → dna.json → Adapters → agent files
```

## Quick start

```bash
# Install the published package (or use `npx themedna` for one-off runs)
npm install themedna

# Prefer a global CLI? npm i themedna -g   → then run `themedna` instead of `npx themedna`
cd /path/to/your-app

npx themedna init          # interactive: answer a few questions to generate config (or pass --yes to skip)
npx themedna sync          # extract + generate everything
npx themedna check         # CI: exit 1 if generated files are stale
npx themedna watch         # regenerate on theme changes
npx themedna lint          # check your code against the extracted theme
npx themedna mcp           # start an MCP server for live AI querying
npx themedna stats         # show token budget for agent context
```

## Commands

| Command | What it does |
| --- | --- |
| `init [dir]` | Interactive wizard to create `themedna.config.json` (use `--yes` for defaults) |
| `extract [dir] -o themedna/dna.json` | Scan the project and write the DNA file |
| `generate -i dna.json -t cursor,claude -o .` | Render agent files from DNA (`-t all` default) |
| `sync [dir]` | extract + generate |
| `check [dir]` | Fail if DNA or generated files are out of date |
| `watch [dir]` | `sync` on every change |
| `lint [dir]` | Check code against the design system rules |
| `mcp` | Start an MCP server (stdio) exposing the design system to AI agents |
| `import-tokens <file>` | Import W3C design tokens from a JSON file |
| `stats [dir]` | Show token budget for generated agent files (`--profile`, `--max-always-loaded`, `--json`) |

## Output

| Target | Files |
| --- | --- |
| `cursor` | `.cursor/rules/design-system.mdc` |
| `copilot` | `.github/copilot-instructions.md` |
| `windsurf` | `.windsurf/rules/design-system.md` |
| `agents` | `AGENTS.md` |
| `claude` | `CLAUDE.md`, `.claude/skills/design-system/SKILL.md` + `components/*.md` (standard/minimal) or `use-<component>/SKILL.md` (full), `.claude/skills/new-page/SKILL.md` |
| `gemini` | `GEMINI.md` |
| `cline` | `.clinerules` |
| `aider` | `.aider.instructions.md` |
| `zed` | `.zed/rules.md` |
| `jetbrains` | `.ai/assistant.md` |
| `amazonq` | `.amazonq/rules.md` |
| `kilo` | `.kilocode/rules.md` |
| docs (always, `--no-docs` to skip) | `docs/ai/design-tokens.md`, `components.md`, `patterns.md`, `dna.json` |

> `AGENTS.md`, `CLAUDE.md` and `copilot-instructions.md` are **merged**: only the block between `<!-- themedna:start -->` and `<!-- themedna:end -->` is managed, so your hand-written notes survive.

## Importing Design Tokens

Bridge the gap between design tools and code by importing standard W3C Design Tokens (exported from Figma, Tokens Studio, etc.).

```bash
npx themedna import-tokens ./tokens.json
```

**Example `tokens.json`:**
```json
{
  "color": {
    "primary": {
      "$value": "#3b82f6",
      "$type": "color",
      "$description": "Primary brand color"
    }
  }
}
```
Imported tokens are merged into `themedna/dna.json` and take precedence over extracted tokens.

## Config (`themedna.config.json`)

```json
{
  "name": "Acme UI",
  "targets": ["cursor", "copilot", "claude"],
  "ignore": ["legacy"],
  "componentDirs": ["blocks"],
  "rules": [{ "id": "no-gradients", "text": "Never use gradients.", "severity": "must" }],
  "lint": { 
    "rules": { "arbitrary-value": "off" }, 
    "allowColors": ["#fff", "#000"], 
    "ignore": ["src/legacy/**"] 
  }
}
```

## Add a new agent

1. Create an adapter in `src/adapters/index.ts`:
```ts
{ id: 'myagent', label: 'My Agent', render: dna => [{ path: '.myagent/rules.md', content: rulesMarkdown(dna) }] }
```
2. That's it — `--targets myagent` and `all` pick it up.

## Layout

```text
src/dna.ts          DNA schema (zod) — the contract
src/extractors/     stack, tokens, components, patterns, rules, storybook
src/adapters/       one file of output per agent; render.ts has shared renderers
src/commands/       init, extract, generate, sync, check, watch, lint, mcp, import-tokens
test/               node:test + fixture Next.js app
```

## Limits

- **Component extraction** uses AST parsing (`ts-morph` and `@angular/compiler`) for exact React and Angular prop types, inputs, outputs, and JSDoc.
- **Storybook integration** extracts `args`, `argTypes`, and usage examples to enrich AI context.
- **Tailwind v4** `@theme` tokens are parsed natively. W3C design tokens (Figma/Tokens Studio) can be imported directly.
- CSS and Tailwind extraction remains regex-based for zero-config speed.
- Tailwind `.ts` configs need Node 22+ to be evaluated; CSS variables are always captured.

## Token budget — profiles & `stats`

### Profiles (`--profile`, `config.profile`)

| Profile | Use case | Output |
|---|---|---|
| `minimal` | Ultra-low token budget | Stack line, MUST/SHOULD rules, Done-when line, pointer to docs + MCP tools. No inventory, no tokens, no classes. |
| `standard` (default) | Balanced | Rules (one line each), top 25 components by usage (name + variants), token names by category (max 30 colors), top 15 classes, anti-pattern counts, Done-when line, pointer. |
| `full` | Maximum context | Today's complete output: rule IDs, full token table with values, all 80 components with file paths, full Definition of done checklist. |

### Grouped design-system skill (standard & minimal)

For the `claude` target, `standard` and `minimal` replace the per-component `use-<component>` skills with:

- `.claude/skills/design-system/SKILL.md` — short description (≤200 chars) + index of all components linking to detail files
- `.claude/skills/design-system/components/<kebab-name>.md` — one file per component with import, props, variants, real example

This is cheaper because every skill's frontmatter (`description`) is **always loaded**; the body is only read on demand. Fewer skill files = fewer always-loaded frontmatters.

### `themedna stats [dir]`

Shows a token budget table for the planned output.

```bash
themedna stats                       # standard profile
themedna stats --profile full        # compare profiles
themedna stats --max-always-loaded 500 --json  # CI gate
```

**Sample output (standard):**

```
Token Budget (profile: standard)
File                                               Category    ~Tokens Agent
-------------------------------------------------------------------------------------
.cursor/rules/design-system.mdc                    on-match          510
.github/copilot-instructions.md                    always            461 copilot
.windsurf/rules/design-system.md                   on-match          496
AGENTS.md                                          always            461 agents
CLAUDE.md                                          always            461 claude
.claude/skills/new-page/SKILL.md                   on-demand         221
.claude/skills/design-system/SKILL.md              on-demand          95
.claude/skills/design-system/components/button.md  on-demand         140
GEMINI.md                                          always            461 gemini
... (other agents)
-------------------------------------------------------------------------------------
Total: 7815 tokens

By category:
  always: 4610 tokens
  on-match: 1006 tokens
  on-demand: 2199 tokens

Always loaded per agent:
  copilot: 461 tokens
  agents: 461 tokens
  claude: 461 tokens
  ...
```

**Always-loaded totals for the fixture (next-app):**

| Profile | Always-loaded (per agent) | Total tokens |
|---|---|---|
| `minimal` | ~348 | 6,458 |
| `standard` | ~461 | 7,815 |
| `full` | ~589 | 9,301 |

### Config additions

```json
{
  "profile": "standard",
  "budget": { "alwaysLoadedTokens": 500 }
}
```

- `profile`: default profile for `sync`, `generate`, `check`, `watch` (CLI `--profile` overrides).
- `budget.alwaysLoadedTokens`: default for `stats --max-always-loaded`; CI fails if any single agent's always-loaded total exceeds this.

## Lint — enforce the design system

`themedna lint` checks your code against the extracted theme, so you can verify that agent-generated code actually follows the rules.

```bash
themedna lint                      # whole project
themedna lint src/app/pricing      # specific files / folders
themedna lint --quiet --json       # CI-friendly
themedna lint --max-warnings 0     # fail on warnings too
```

| Rule | Default | Catches |
| --- | --- | --- |
| `hardcoded-color` | error | `#hex`, `rgb()`, `hsl()` literals — suggests the matching token/utility |
| `arbitrary-value` | warn | Tailwind `p-[13px]`-style values (`var(--x)` is allowed) |
| `prefer-component` | warn | native `<button>` / `<input>` /… when the design system has one |
| `unknown-token` | error | `var(--typo)` not defined in the theme |

Exit code is `1` when there are errors. Suppress a line with `// themedna-ignore-next-line`, `/* themedna-ignore-line hardcoded-color */` or `{/* themedna-ignore-next-line */}`.

## GitHub Action

```yaml
# .github/workflows/design-system.yml
name: Design system
on: pull_request
jobs:
  themedna:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: atef01/themedna@main
        with:
          command: lint        # or: check, both
```

| Input | Default | Description |
| --- | --- | --- |
| `command` | `lint` | `lint`, `check`, or `both` |
| `working-directory` | `.` | Project directory to analyze |
| `targets` | `` | Agent targets for `check` (e.g. `cursor,claude`) |
| `max-warnings` | `` | Fail lint if warnings exceed this number |
| `annotations` | `true` | Show findings as inline PR annotations |
| `node-version` | `20` | Node version used to run themedna |

Findings appear as inline annotations on the pull request diff.

## MCP Server

Run `npx themedna mcp` to start a Model Context Protocol server over stdio, letting AI agents query the design system live (components, props, tokens) instead of reading a large static file. Requires `themedna/dna.json` (run `themedna sync` first).

## Troubleshooting

### `themedna doctor`

Run `themedna doctor` to diagnose extraction health. It prints:
- Resolved project root and package.json location
- Detected framework and styling
- Counts of source files, style files, tokens by category, components
- Config file used and ignored folders
- All extraction warnings (see below)
- Final verdict: "Looks healthy" or "N problem(s) found" (exits 1 if problems)

### Extraction Warnings

Each warning explains what's missing and how to fix it:

| Warning | Meaning | Fix |
|---|---|---|
| `No package.json in <root>...` | No package.json at the project root | Run themedna from your app folder, or pass the folder: `themedna sync ./my-app` |
| `No .tsx/.jsx/.ts/.html files found under <root>...` | No source files scanned | Wrong folder, or everything is in an ignored directory. Check `ignore` in config. |
| `No framework detected (react/next/@angular/core/vue)...` | No known framework in dependencies | Add the framework to `dependencies` or `peerDependencies` in package.json. |
| `No design tokens found...` | Zero tokens extracted | Tokens come from CSS variables (`--name: value`), SCSS variables (`$name`), or a Tailwind config. |
| `No components detected...` | Zero components but source files exist | Components are recognized in folders named `components`, `ui`, `shared`, `elements`, `primitives`, `widgets`, `atoms`, `molecules`; add folders with `componentDirs` in `themedna.config.json`. |

### `componentDirs` config

If your components live in non-standard folders, add them to `themedna.config.json`:

```json
{
  "componentDirs": ["blocks", "features", "custom-ui"]
}
```

This tells the extractor where to look for component files.

## Contributing & Support

Report bugs & request features: [GitHub Issues](https://github.com/atef01/themedna/issues)

Found a bug, or want support for a new agent (adapter)? Open an issue — bug reports and new adapter requests are very welcome.

Source & documentation: [github.com/atef01/themedna](https://github.com/atef01/themedna)

## License

MIT © [atef01](https://github.com/atef01)