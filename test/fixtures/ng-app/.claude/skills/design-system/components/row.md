
# RowComponent

```ts
import { RowComponent } from 'src/app/shared/row.component';
```

## API
| Name | Type | Notes |
|---|---|---|
| `campaign` | `string` | Input (required) |

## Real usage (src/app/shared/table.html)
```html
<tr app-table-four-campaign-row [campaign]="c"></tr>
```

## Rules
- Theme through variants or tokens, never literal colors/spacing.
- Use `className` only for layout (margin/width).
