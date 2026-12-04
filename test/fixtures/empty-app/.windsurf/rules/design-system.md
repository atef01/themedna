---
trigger: glob
globs: **/*.{tsx,jsx,html,scss,css}
description: empty-app design system — tokens, components and UI conventions. Apply when creating or editing any UI.
---

# empty-app — Design System Rules

Framework: Unknown · Styling: plain CSS · Dark mode: no

## MUST
1. Use design tokens via `var(--token)` / SCSS variables. Never write literal colors, pixel spacing, radii or shadows.
2. Before writing markup, check the component inventory. Compose existing components; only create a new one if none fits, and place it next to its peers.
3. Express visual variants with typed props/inputs, never ad-hoc conditional styles.
4. Use semantic elements (`button`, `a`, inputs), labels, `alt` text, and the existing visible focus style.

## SHOULD
1. Do not add dependencies or global CSS for something the design system already covers.





Done when: tokens only, inventory components, light+dark OK, responsive, keyboard-accessible.

See: `docs/ai/design-tokens.md`, `docs/ai/components.md`, `docs/ai/patterns.md` · MCP: list_components, get_component, list_tokens, check_code
