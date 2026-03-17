---
name: shadcn-ui-expert
description: Expert guidance for integrating and building applications with shadcn/ui components — component discovery, installation, customization, and best practices. Use when adding, modifying, or troubleshooting shadcn/ui components in the Maptelli frontend.
metadata:
  author: google-labs-stitch
  version: "1.0.0"
  source: https://github.com/google-labs-code/stitch-skills
---

# shadcn/ui Component Integration

Expert guidance for building with shadcn/ui — the component collection used throughout Maptelli (`frontend/components/ui/`, configured in `frontend/components.json`).

## Core Principle

shadcn/ui is **not a component library** — it's components you copy into your project. This gives full ownership, complete customization, and zero runtime overhead.

## Maptelli's Current shadcn/ui Components

Already installed in `frontend/components/ui/`:
- avatar, badge, button, card, dialog, input, separator, skeleton, tabs
- dropdown-menu, label, progress, select, switch, textarea (recently added)

Theme: Green primary (HSL 142.1), CSS variables in `frontend/app/globals.css`.

## Adding New Components

```bash
cd frontend
npx shadcn@latest add [component-name]
```

Components auto-install to `components/ui/` and update `components.json`.

## Components Needed for Maptelli Features

| Feature | Components to Add |
|---------|------------------|
| Settings page | `form`, `radio-group`, `checkbox`, `toggle` |
| Analytics dashboard | `chart` (recharts wrapper), `table` |
| Territory drawing | `popover`, `color-picker`, `tooltip` |
| Alert history | `table`, `collapsible`, `accordion` |
| Property comparison | `table`, `hover-card` |
| AI search bar | `command`, `popover`, `badge` |
| Auth pages | `form`, `alert`, `input-otp` |

## Customization — Maptelli Theme

CSS variables in `globals.css` use HSL 142.1 for primary green. When adding components:
```css
/* Already configured */
--primary: 142.1 76.2% 36.3%;
--primary-foreground: 355.7 100% 97.3%;
```

## cn() Utility

All components use `cn()` from `frontend/lib/utils.ts`:
```typescript
import { cn } from "@/lib/utils"
// Use for conditional classes on any component
```

## Component Extension Pattern

Create wrappers in `components/` not `components/ui/`:
```typescript
// frontend/components/property/condition-badge.tsx
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

export function ConditionBadge({ condition }: { condition: RoofCondition }) {
  return (
    <Badge className={cn(conditionColors[condition])}>
      {condition}
    </Badge>
  )
}
```

## Accessibility

All components inherit Radix UI keyboard navigation, ARIA, and focus management. Preserve these when customizing.

## Troubleshooting

- **Import errors**: Check `@/` alias in `tsconfig.json` paths
- **Style conflicts**: Ensure `globals.css` imported in `frontend/app/layout.tsx`
- **Missing deps**: Run `npx shadcn@latest add` — it auto-installs Radix packages
