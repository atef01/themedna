---
trigger: glob
globs: **/*.{tsx,jsx,html,scss,css}
description: acme-ui design system — tokens, components and UI conventions. Apply when creating or editing any UI.
---

# acme-ui — Design System Rules

Framework: Next.js (App Router) · Styling: Tailwind CSS 3.4.0, class-variance-authority (cva) · Dark mode: yes

## MUST
1. Use Tailwind utilities backed by design tokens (e.g. `bg-primary`, `text-foreground`, `rounded-lg`). Never use arbitrary values like `bg-[#123456]` or `p-[13px]`.
2. Before writing markup, check the component inventory. Compose existing components; only create a new one if none fits, and place it next to its peers.
3. Express visual variants with `cva` and typed `variant`/`size` props, never ad-hoc conditional class strings.
4. Use semantic elements (`button`, `a`, inputs), labels, `alt` text, and the existing visible focus style.
5. Every color must come from a token so light and dark themes both work. Never hardcode a color.

## SHOULD
1. Do not add dependencies or global CSS for something the design system already covers.
2. Components are Server Components by default; add `"use client"` only for state, effects or browser APIs.

## Token cheat-sheet
**Colors:** `--background` `--primary` `tw:colors.primary` `tw:colors.brand.500` `tw:colors.brand`
**radius:** `--radius` `tw:borderRadius.xl`
**shadow:** `--shadow-card`
Full values: `docs/ai/design-tokens.md`

## Component inventory
- `Button` (variant:default|outline, size:sm|lg)

## Most-used classes
`p-4` `bg-[#fff]` `inline-flex`

## Anti-patterns
- 1 hard-coded colors, 1 arbitrary values

## Application Layout & Routing

The following Mermaid diagram shows the UI shell and routing hierarchy. When creating a new page, ensure it is placed in the correct route directory. The global shell (Header, Sidebar, Footer) is handled automatically by the root layout.

```mermaid
graph TD
    Root[Root Layout / app/layout.tsx]
    app_layout_tsx[Layout: app/layout.tsx]
    Home[Home (/)]
    app_layout_tsx --> Home
```

### Route Map
- **/** → Home (layout: app/layout.tsx)


Done when: tokens only, inventory components, light+dark OK, responsive, keyboard-accessible.

See: `docs/ai/design-tokens.md`, `docs/ai/components.md`, `docs/ai/patterns.md` · MCP: list_components, get_component, list_tokens, check_code
