
# Button

```ts
import { Button } from '@/components/ui/button';
```

## API
| Name | Type | Notes |
|---|---|---|
| `variant` | `"default"\|"outline"` | optional |
| `size` | `"sm"\|"lg"` | optional |
| `asChild` | `boolean` | optional |

## Variants
- **variant**: `default`, `outline`
- **size**: `sm`, `lg`

## Real usage (app/page.tsx)
```tsx
<Button variant="outline" size="lg">
```

## Rules
- Theme through variants or tokens, never literal colors/spacing.
- Use `className` only for layout (margin/width).
