
# BadgeComponent

```ts
import { BadgeComponent } from 'src/app/shared/badge.component';
```

## API
| Name | Type | Notes |
|---|---|---|
| `tone` | `string` | Input · default: `'info'` |

## Real usage (src/app/shared/table.html)
```html
<app-badge tone="x"></app-badge>
```

## Rules
- Theme through variants or tokens, never literal colors/spacing.
- Use `className` only for layout (margin/width).
