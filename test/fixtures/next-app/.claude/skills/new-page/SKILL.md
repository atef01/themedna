---
name: new-page
description: Use when asked to create a new page, screen or route in the acme-ui app. Gives the recipe and reference pages that match the design system.
---

# Create a new page

1. Read the project rules (`AGENTS.md` / `CLAUDE.md`) and `docs/ai/components.md`.
2. Place the file following the existing convention shown below (Next.js (App Router)).
3. Compose the page ONLY from inventory components and the same layout primitives as the reference.
4. Colors, spacing, radius, shadow: tokens only.
5. Verify light and dark mode.
6. Run the Definition of done checklist.


## Routing Conventions
Pages follow the route structure:
- / → Home

## Reference pages
### app/page.tsx
```tsx
import { Button } from "@/components/ui/button"
export default function Home(){ return <main className="p-4 bg-[#fff]"><Button variant="outline" size="lg">Go</Button></main> }

```

