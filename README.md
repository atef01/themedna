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
npm install themedna
# or globally: npm install -g themedna

cd /path/to/your-app
npx themedna init          # interactive: answer a few questions to generate config (or pass --yes to skip)
npx themedna sync          # extract + generate everything
npx themedna check         # CI: exit 1 if generated files are stale
npx themedna watch         # regenerate on theme changes
npx themedna lint          # check your code against the extracted theme
npx themedna stats         # analyze token budget and context size
npx themedna mcp           # start an MCP server for live AI querying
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
| `stats [dir]` | Analyze token budget and context size for AI agents |
| `import-tokens <file>` | Import W3C design tokens from a JSON file |
| `mcp` | Start an MCP server (stdio) exposing the design system to AI agents |

## Output

| Target | Files |
| --- | --- |
| `cursor` | `.cursor/rules/design-system.mdc` |
| `copilot` | `.github/copilot-instructions.md` |
| `windsurf` | `.windsurf/rules/design-system.md` |
| `agents` | `AGENTS.md` |
| `claude` | `CLAUDE.md`, `.claude/skills/design-system/SKILL.md`, `.claude/skills/new-page/SKILL.md` |
| `gemini` | `GEMINI.md` |
| `cline` | `.clinerules` |
| `aider` | `.aider.instructions.md` |
| `zed` | `.zed/rules.md` |
| `jetbrains` | `.ai/assistant.md` |
| `amazonq` | `.amazonq/rules.md` |
| `kilo` | `.kilocode/rules.md` |
| docs (always, `--no-docs` to skip) | `docs/ai/design-tokens.md`, `components.md`, `patterns.md`, `dna.json` |

> `AGENTS.md`, `CLAUDE.md` and `copilot-instructions.md` are **merged**: only the block between `<!-- themedna:start -->` and `<!-- themedna:end -->` is managed, so your hand-written notes survive.

## Token Budget & Profiles

Control the size of the AI context window using `--profile <minimal|standard|full>` (default: `standard`).
- **full**: Complete documentation, all components, all tokens, per-component skills.
- **standard**: Top 25 most-used components, grouped skills, token names only (no values). ~50% cheaper in LLM tokens.
- **minimal**: Only MUST/SHOULD rules and stack context. Ultra-lightweight.

Run `npx themedna stats` to see exactly how many tokens each agent will load.

## Layout & Architecture Mapping

`themedna` extracts your application shell (Header, Sidebar, Navbar) and routing hierarchy, generating a Mermaid.js graph. This ensures AI agents know exactly where to inject new pages and how they relate to the global UI.

## Importing Design Tokens

Bridge the gap between design tools and code by importing standard W3C Design Tokens (exported from Figma, Tokens Studio, etc.).

```bash
npx themedna import-tokens ./tokens.json
```
Imported tokens are merged into `themedna/dna.json` and take precedence over extracted tokens. Tailwind v4 `@theme` blocks are also parsed natively.

## Config (`themedna.config.json`)

```json
{
  "name": "Acme UI",
  "profile": "standard",
  "targets": ["cursor", "copilot", "claude"],
  "ignore": ["legacy"],
  "componentDirs": ["blocks"],
  "budget": { "alwaysLoadedTokens": 5000 },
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
{ id: 'myagent', label: 'My Agent', render: (dna, profile) => [{ path: '.myagent/rules.md', content: rulesMarkdown(dna, profile) }] }
```
2. That's it — `--targets myagent` and `all` pick it up.

## Layout

```text
src/dna.ts          DNA schema (zod) — the contract
src/budget.ts       Token estimation and profile logic
src/extractors/     stack, tokens, components, patterns, rules, storybook, layout
src/adapters/       one file of output per agent; render.ts has shared renderers
src/commands/       init, extract, generate, sync, check, watch, lint, stats, mcp, import-tokens
test/               node:test + fixture Next.js app
```

## Limits

- **Component extraction** uses AST parsing (`ts-morph` and `@angular/compiler`) for exact React and Angular prop types, inputs, outputs, and JSDoc.
- **Storybook integration** extracts `args`, `argTypes`, and usage examples to enrich AI context.
- **Layout extraction** supports Next.js App Router and Angular Routing.
- CSS and Tailwind extraction remains regex-based for zero-config speed.
- Tailwind `.ts` configs need Node 22+ to be evaluated; CSS variables are always captured.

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
      - uses: atef01/themedna@v2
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

## Contributing & Support

Report bugs & request features: [GitHub Issues](https://github.com/atef01/themedna/issues)

Found a bug, or want support for a new agent (adapter)? Open an issue — bug reports and new adapter requests are very welcome.

Source & documentation: [github.com/atef01/themedna](https://github.com/atef01/themedna)

## License

MIT © [atef01](https://github.com/atef01)