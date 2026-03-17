---
name: anthropic-frontend-design
description: Anthropic's official frontend design skill — bold, non-generic UI decisions with React and Tailwind CSS, avoiding cookie-cutter aesthetics
---

# Anthropic Frontend Design

Create distinctive, production-grade frontend interfaces that reject generic AI aesthetics. For Maptelli: bold geospatial data visualization with a professional mapping platform aesthetic.

## Core Purpose

Build web components, pages, and applications with creative, polished code and UI design that avoids generic AI aesthetics. Every interface should have intentional, context-specific character.

## Design Methodology

Before writing any code, establish a bold aesthetic direction:

1. **Understand purpose and audience** — Who uses this? What problem does it solve?
2. **Select a specific tone** — Commit to an extreme: brutalist, minimalist, data-dense, luxury, technical precision, etc.
3. **Define technical constraints** — Framework (Next.js 16 + React 19), performance requirements, Tailwind/shadcn constraints
4. **Identify the differentiator** — What makes this design memorable vs. every other SaaS dashboard?

"Intentionality, not intensity" — refined minimalism and bold maximalism both succeed when executed with precision.

## Key Aesthetic Principles

### Typography

Choose fonts that are beautiful, unique, and interesting. Avoid generic fonts like Arial and Inter in favor of distinctive, characterful selections paired strategically.

For Maptelli: consider **Space Grotesk** (technical, geometric) paired with **JetBrains Mono** for data values. Or **Syne** (bold, architectural) for headings.

```css
/* Example: Maptelli data-forward aesthetic */
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');

:root {
  --font-display: 'Space Grotesk', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
}

/* Data values always in mono */
.property-value, .coordinate, .metric-number {
  font-family: var(--font-mono);
}
```

### Color & Theme

Commit to cohesive palettes using CSS variables. Use dominant colors with sharp accents — avoid evenly-distributed palettes.

Maptelli's existing primary: `HSL 142.1` (green). Build around it with intention:

```css
/* Maptelli: dark map interface aesthetic */
:root {
  --color-map-dark: hsl(220 20% 8%);      /* map background */
  --color-panel-bg: hsl(220 15% 12%);     /* panel backgrounds */
  --color-panel-border: hsl(220 15% 20%); /* subtle borders */
  --color-primary: hsl(142 71% 45%);      /* Maptelli green — territory highlights */
  --color-accent: hsl(200 100% 60%);      /* data pulse — property markers */
  --color-danger: hsl(0 84% 60%);         /* alert indicators */
  --color-text: hsl(220 15% 92%);         /* primary text */
  --color-muted: hsl(220 10% 55%);        /* secondary text / coordinates */
}
```

### Motion

Use animations strategically for high-impact moments. Prioritize:
- **Orchestrated page load** (staggered panel entry) over scattered micro-interactions
- **Map layer transitions** — smooth opacity fades when toggling layers
- **Alert pulse** — subtle heartbeat animation on active alert indicators
- **Property card hover** — translate + shadow lift (not color change alone)

```tsx
// High-impact: territory polygon draw completion
const territoryDrawComplete = {
  initial: { opacity: 0, scale: 0.97 },
  animate: { opacity: 1, scale: 1, transition: { duration: 0.25, ease: "easeOut" } }
};

// NOT this: random hover sparkle on every button
```

### Spatial Composition

Use unexpected layouts with asymmetry, overlap, and grid-breaking elements.

For Maptelli's map interface:
- Property panel slides in from right and **overlaps** the map by 40px — creates depth
- Analytics cards use **variable column widths** (not uniform 3-col grids)
- Territory list items use left-border accent lines of varying heights

```tsx
// Property panel overlapping the map
<div className="relative flex h-screen">
  <div className="flex-1">
    <MapContainer />
  </div>
  {selectedProperty && (
    <div
      className="absolute right-0 top-0 h-full w-96 -translate-x-0
                 bg-panel-bg/95 backdrop-blur-sm border-l border-panel-border
                 shadow-2xl z-10"
      style={{ marginLeft: '-40px' }} // overlap
    >
      <PropertyPanel property={selectedProperty} />
    </div>
  )}
</div>
```

### Visual Details

Create atmosphere through contextual effects matching the overall aesthetic.

For Maptelli's dark map theme:
```css
/* Coordinate grid texture on analytics panels */
.analytics-panel {
  background-image:
    linear-gradient(var(--color-panel-border) 1px, transparent 1px),
    linear-gradient(90deg, var(--color-panel-border) 1px, transparent 1px);
  background-size: 24px 24px;
  background-color: var(--color-panel-bg);
}

/* Green glow on active territory borders */
.territory-active {
  filter: drop-shadow(0 0 8px hsl(142 71% 45% / 0.5));
}

/* Data value emphasis */
.metric-primary {
  font-size: 2.5rem;
  font-family: var(--font-mono);
  background: linear-gradient(135deg, hsl(142 71% 65%), hsl(200 100% 70%));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
```

## What to Avoid

- Generic AI-generated aesthetics
- Overused font families (Inter, Roboto, Arial)
- Clichéd blue/gray SaaS color schemes
- Predictable 3-column equal-width layouts
- Cookie-cutter designs lacking context-specific character
- Scattered micro-animations on every interactive element
- Card designs indistinguishable from every other dashboard

## Maptelli-Specific Design Decisions

| Element | Generic | Maptelli |
|---------|---------|---------|
| Property cards | White bg, rounded, shadow | Dark bg, left-accent border, mono data values |
| Map controls | Top-right button stack | Bottom-left pill cluster, backdrop-blur |
| Analytics numbers | Large bold sans-serif | JetBrains Mono with gradient fill |
| Alert badges | Red dot | Pulsing ring animation |
| Territory colors | Random palette | Semantic: green=active, amber=alert, red=critical |

## Implementation Checklist

Before shipping a UI component:
- [ ] Fonts are intentional, not default Inter
- [ ] Colors use CSS variables from the design system
- [ ] Hover/focus states are designed, not browser-default
- [ ] Loading states are designed (skeleton shape matches content)
- [ ] Empty states have character — not just "No data found"
- [ ] Mobile breakpoints are considered
- [ ] Animation has purpose — not decoration

## References

- shadcn/ui components: `frontend/components/ui/`
- Theme CSS variables: `frontend/app/globals.css`
- Design tokens: primary HSL 142.1 (green), component uses `components.json`
