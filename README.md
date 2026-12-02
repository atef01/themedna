<p align="center">
  <img src="assets/cover.png" alt="themedna — extract your theme's DNA into rules, skills and docs for AI coding agents" width="100%">
</p>

<p align="center">
  <a href="https://github.com/atef01/themedna/actions/workflows/ci.yml">
    <img src="https://github.com/atef01/themedna/actions/workflows/ci.yml/badge.svg" alt="CI">
  </a>
</p>

# themedna
Extract the DNA of an Angular / Next.js theme and generate **Rules**, **Skills** and **Docs** for AI coding agents (Cursor, GitHub Copilot, Windsurf, Claude Code, Codex / AGENTS.md).

```
Scan → Extract → dna.json → Adapters → agent files
```

## Quick start

```bash
npm install && npm run build
cd /path/to/your-app
npx themedna init          # optional: themedna.config.json (project rules, ignore, targets)
npx themedna sync          # extract + generate everything
npx themedna check         # CI: exit 1 if generated files are stale
npx themedna watch         # regenerate on theme changes
```

## Commands

| Command | What it does |
|---|---|
| `init [dir]` | Create `themedna.config.json` |
| `extract [dir] -o themedna/dna.json` | Scan the project and write the DNA file |
| `generate -i dna.json -t cursor,claude -o .` | Render agent files from DNA (`-t all` default) |
| `sync [dir]` | extract + generate |
| `check [dir]` | Fail if DNA or generated files are out of date |
| `watch [dir]` | `sync` on every change |

## Output

| Target | Files |
|---|---|
| `cursor` | `.cursor/rules/design-system.mdc` |
| `copilot` | `.github/copilot-instructions.md` |
| `windsurf` | `.windsurf/rules/design-system.md` |
| `agents` | `AGENTS.md` |
| `claude` | `CLAUDE.md`, `.claude/skills/use-<component>/SKILL.md`, `.claude/skills/new-page/SKILL.md` |
| docs (always, `--no-docs` to skip) | `docs/ai/design-tokens.md`, `components.md`, `patterns.md`, `dna.json` |

`AGENTS.md`, `CLAUDE.md` and `copilot-instructions.md` are **merged**: only the block between
`<!-- themedna:start -->` and `<!-- themedna:end -->` is managed, so your hand-written notes survive.

## Config (`themedna.config.json`)

```json
{
  "name": "Acme UI",
  "targets": ["cursor", "copilot", "claude"],
  "ignore": ["legacy"],
  "componentDirs": ["blocks"],
  "rules": [{ "id": "no-gradients", "text": "Never use gradients.", "severity": "must" }]
}
```

## Add a new agent

1. Create an adapter in `src/adapters/index.ts`:
   ```ts
   { id: 'myagent', label: 'My Agent', render: dna => [{ path: '.myagent/rules.md', content: rulesMarkdown(dna) }] }
   ```
2. That's it — `--targets myagent` and `all` pick it up.

## Layout

```
src/dna.ts          DNA schema (zod) — the contract
src/extractors/     stack, tokens, components, patterns, rules
src/adapters/       one file of output per agent; render.ts has shared renderers
src/commands/       init, extract, generate, sync, check, watch
test/               node:test + fixture Next.js app
```

## Limits

- Extraction is regex-based (fast, zero parsing deps). Swap in the TypeScript compiler API / PostCSS in `extractors/` for complex prop types.
- Tailwind `.ts` configs need Node 22+ to be evaluated; CSS variables are always captured.
- Tailwind v4 `@theme` tokens are read as CSS variables.

## License

MIT © atef01