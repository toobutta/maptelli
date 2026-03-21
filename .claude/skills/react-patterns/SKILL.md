---
name: react-patterns
description: React 19 performance optimization (62 rules) and composition patterns from Vercel Engineering — eliminates waterfalls, optimizes bundles, enforces compound components over boolean props. Auto-applies when writing React components.
allowed-tools: Read, Glob, Grep, WebFetch
model: inherit
---

# React Patterns

Architectural composition patterns and performance optimization rules for React 19 and Next.js applications. Sourced from Vercel Engineering.

## When to Apply

Reference these guidelines when:
- Writing new React components or Next.js pages
- Implementing data fetching (client or server-side)
- Reviewing code for performance issues
- Refactoring existing React/Next.js code
- Optimizing bundle size or load times
- Designing or refactoring component APIs

---

## Section 1: Composition Patterns

### Core Principle

> **Don't add boolean props to customize behavior — use composition.**

Boolean props (`isLoading`, `hasIcon`, `isDisabled`) create combinatorial explosion and tight coupling. Composition patterns eliminate this.

### Pattern 1: Compound Components (HIGH PRIORITY)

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

### Pattern 2: Context-Based State (MEDIUM)

Decouple implementation details — lift state into a provider:
```tsx
// Define generic interface with state, actions, meta
interface TerritoryContextValue {
  state: TerritoryState
  actions: TerritoryActions
  meta: { isLoading: boolean }
}
```

### Pattern 3: Explicit Variant Components (MEDIUM)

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

### Pattern 4: Children Composition over Render Props

Prefer `children` composition over render props for simple cases:
```tsx
// Prefer
<MapPanel>
  <PropertyList />
</MapPanel>

// Over render props unless complex logic needed
<MapPanel render={(props) => <PropertyList {...props} />} />
```

### React 19 Notes

For Maptelli (React 19):
- Avoid `forwardRef` — use `use()` hook for context access instead
- Use `useOptimistic` for instant UI feedback on territory saves
- Use `useTransition` for non-urgent map filter updates

### Maptelli Composition Applications

| Anti-pattern | Refactor to |
|---|---|
| `<MapLayer showRoofIQ={bool} showSolar={bool} showStorm={bool} />` | `<MapLayers><RoofIQLayer /><SolarLayer /></MapLayers>` |
| `<PropertyPanel tab="roofiq" isLoading={bool} hasData={bool} />` | Compound: `<PropertyPanel.Tab name="roofiq">` |
| `<AlertCard isInstant={bool} isDaily={bool} />` | `<InstantAlert />` or `<DailyAlert />` |

---

## Section 2: Performance Rules by Priority

Comprehensive performance optimization guide containing 62 rules across 8 categories, prioritized by impact.

### Rule Categories by Priority

| Priority | Category | Impact | Prefix |
|----------|----------|--------|--------|
| 1 | Eliminating Waterfalls | CRITICAL | `async-` |
| 2 | Bundle Size Optimization | CRITICAL | `bundle-` |
| 3 | Server-Side Performance | HIGH | `server-` |
| 4 | Client-Side Data Fetching | MEDIUM-HIGH | `client-` |
| 5 | Re-render Optimization | MEDIUM | `rerender-` |
| 6 | Rendering Performance | MEDIUM | `rendering-` |
| 7 | JavaScript Performance | LOW-MEDIUM | `js-` |
| 8 | Advanced Patterns | LOW | `advanced-` |

### 1. Eliminating Waterfalls (CRITICAL)
- `async-parallel` — Use Promise.all() for independent operations
- `async-suspense-boundaries` — Use Suspense to stream content
- `async-api-routes` — Start promises early, await late in API routes
- `async-defer-await` — Move await into branches where actually used

### 2. Bundle Size (CRITICAL)
- `bundle-barrel-imports` — Import directly, avoid barrel files
- `bundle-dynamic-imports` — Use next/dynamic for heavy components
- `bundle-defer-third-party` — Load analytics/logging after hydration
- `bundle-conditional` — Load modules only when feature is activated

### 3. Server-Side Performance (HIGH)
- `server-cache-react` — Use React.cache() for per-request deduplication
- `server-parallel-fetching` — Restructure components to parallelize fetches
- `server-serialization` — Minimize data passed to client components
- `server-hoist-static-io` — Hoist static I/O (fonts, logos) to module level
- `server-after-nonblocking` — Use after() for non-blocking operations

### 4. Client-Side Data Fetching (MEDIUM-HIGH)
- `client-swr-dedup` — Use SWR/React Query for automatic request deduplication
- `client-event-listeners` — Deduplicate global event listeners
- `client-passive-event-listeners` — Use passive listeners for scroll/touch
- `client-localstorage-schema` — Version and minimize localStorage data

### 5. Re-render Optimization (MEDIUM)
- `rerender-memo` — Extract expensive work into memoized components
- `rerender-derived-state` — Subscribe to derived booleans, not raw values
- `rerender-functional-setstate` — Use functional setState for stable callbacks
- `rerender-lazy-state-init` — Pass function to useState for expensive values
- `rerender-no-inline-components` — Don't define components inside components
- `rerender-transitions` — Use startTransition for non-urgent updates
- `rerender-use-ref-transient-values` — Use refs for transient frequent values

### 6. Rendering Performance (MEDIUM)
- `rendering-content-visibility` — Use content-visibility for long lists
- `rendering-hoist-jsx` — Extract static JSX outside components
- `rendering-conditional-render` — Use ternary, not && for conditionals
- `rendering-usetransition-loading` — Prefer useTransition for loading state
- `rendering-hydration-no-flicker` — Use inline script for client-only data
- `rendering-activity` — Use Activity component for show/hide

### 7. JavaScript Performance (LOW-MEDIUM)
- `js-index-maps` — Build Map for repeated lookups
- `js-combine-iterations` — Combine multiple filter/map into one loop
- `js-early-exit` — Return early from functions
- `js-set-map-lookups` — Use Set/Map for O(1) lookups
- `js-flatmap-filter` — Use flatMap to map and filter in one pass

### 8. Advanced Patterns (LOW)
- `advanced-event-handler-refs` — Store event handlers in refs
- `advanced-init-once` — Initialize app once per app load
- `advanced-use-latest` — useLatest for stable callback refs

### Maptelli Performance Applications

| Pattern | Where to Apply in Maptelli |
|---------|---------------------------|
| `async-parallel` | React Query hooks fetching property + territory data simultaneously |
| `bundle-dynamic-imports` | MapLibre GL JS, Deck.gl — heavy map libraries |
| `server-cache-react` | Next.js server components fetching property data |
| `rerender-use-ref-transient-values` | Map pan/zoom event coordinates |
| `rendering-content-visibility` | Property list in search results panel |
| `client-swr-dedup` | React Query already handles this — verify `staleTime` matches backend TTLs |
| `rerender-no-inline-components` | Property markers in MapLibre render loop |
