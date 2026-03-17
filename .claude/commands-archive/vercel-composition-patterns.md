---
name: vercel-composition-patterns
description: React component composition patterns from Vercel — use instead of boolean props, prefer compound components, context-based state, and React 19 patterns. Apply when designing or refactoring component APIs.
metadata:
  author: vercel
  version: "1.0.0"
  source: https://github.com/vercel-labs/agent-skills
---

# Vercel React Composition Patterns

Architectural guidance for building scalable, composable React components. Maintained by Vercel.

## Core Principle

> **Don't add boolean props to customize behavior — use composition.**

Boolean props (`isLoading`, `hasIcon`, `isDisabled`) create combinatorial explosion and tight coupling. Composition patterns eliminate this.

## Pattern 1: Compound Components (HIGH PRIORITY)

Instead of:
```tsx
<PropertyCard loading={true} showMap={false} highlighted={true} />
```

Use compound components:
```tsx
<PropertyCard.Root>
  <PropertyCard.Header />
  <PropertyCard.Body>
    <PropertyCard.Score type="roofiq" />
    <PropertyCard.Score type="solarfit" />
  </PropertyCard.Body>
  <PropertyCard.Actions />
</PropertyCard.Root>
```

## Pattern 2: Context-Based State (MEDIUM)

Decouple implementation details — lift state into a provider:
```tsx
// Define generic interface with state, actions, meta
interface TerritoryContextValue {
  state: TerritoryState
  actions: TerritoryActions
  meta: { isLoading: boolean }
}
```

## Pattern 3: Explicit Variant Components (MEDIUM)

Instead of:
```tsx
<Button primary />
<Button secondary />
```

Use:
```tsx
<PrimaryButton />
<SecondaryButton />
// or
<Button variant="primary" />
```

## Pattern 4: Children Composition over Render Props

Prefer `children` composition over render props for simple cases:
```tsx
// Prefer
<MapPanel>
  <PropertyList />
</MapPanel>

// Over render props unless complex logic needed
<MapPanel render={(props) => <PropertyList {...props} />} />
```

## React 19 Notes

For Maptelli (React 19):
- Avoid `forwardRef` — use `use()` hook for context access instead
- Use `useOptimistic` for instant UI feedback on territory saves
- Use `useTransition` for non-urgent map filter updates

## Maptelli Applications

| Anti-pattern | Refactor to |
|---|---|
| `<MapLayer showRoofIQ={bool} showSolar={bool} showStorm={bool} />` | `<MapLayers><RoofIQLayer /><SolarLayer /></MapLayers>` |
| `<PropertyPanel tab="roofiq" isLoading={bool} hasData={bool} />` | Compound: `<PropertyPanel.Tab name="roofiq">` |
| `<AlertCard isInstant={bool} isDaily={bool} />` | `<InstantAlert />` or `<DailyAlert />` |
