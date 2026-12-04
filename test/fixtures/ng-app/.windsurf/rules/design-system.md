---
trigger: glob
globs: **/*.{tsx,jsx,html,scss,css}
description: ng-demo design system — tokens, components and UI conventions. Apply when creating or editing any UI.
---

# ng-demo — Design System Rules

Framework: Angular · Styling: plain CSS · Dark mode: no

## MUST
1. Use design tokens via `var(--token)` / SCSS variables. Never write literal colors, pixel spacing, radii or shadows.
2. Before writing markup, check the component inventory. Compose existing components; only create a new one if none fits, and place it next to its peers.
3. Express visual variants with typed props/inputs, never ad-hoc conditional styles.
4. Use semantic elements (`button`, `a`, inputs), labels, `alt` text, and the existing visible focus style.

## SHOULD
1. Do not add dependencies or global CSS for something the design system already covers.
2. Match existing components: standalone, typed inputs, and `ChangeDetectionStrategy.OnPush` where the codebase uses it.


## Component inventory
- `BadgeComponent` 
- `RowComponent` 



## Application Layout & Routing

The following Mermaid diagram shows the UI shell and routing hierarchy. When creating a new page, ensure it is placed in the correct route directory. The global shell (Header, Sidebar, Footer) is handled automatically by the root layout.

```mermaid
graph TD
    Root[Root Component / app.component.ts]
    RouterOutlet[Router Outlet]
    Root --> RouterOutlet
```


Done when: tokens only, inventory components, light+dark OK, responsive, keyboard-accessible.

See: `docs/ai/design-tokens.md`, `docs/ai/components.md`, `docs/ai/patterns.md` · MCP: list_components, get_component, list_tokens, check_code
