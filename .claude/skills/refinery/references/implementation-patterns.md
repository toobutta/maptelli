# Implementation Patterns

Concrete code patterns to use when redesigning components. Copy and adapt these — don't reinvent from scratch.

---

## CARD SYSTEMS

### The 3-Tier Card Grid (CSS Grid)

The most impactful single change. Replace uniform card grids with varied sizing.

```html
<div class="grid grid-cols-4 gap-4">
  <!-- Featured card: col-span-2 row-span-2 -->
  <div class="col-span-2 row-span-2 relative overflow-hidden rounded-lg">
    <img src="..." class="absolute inset-0 w-full h-full object-cover" />
    <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
    <div class="absolute bottom-0 p-6">
      <span class="text-xs font-medium uppercase tracking-wider text-accent">Category</span>
      <h2 class="mt-2 font-display text-2xl font-bold text-white leading-tight">
        Featured Title Here
      </h2>
    </div>
  </div>

  <!-- Standard cards: col-span-1 row-span-1 -->
  <div class="col-span-1 row-span-1 rounded-lg bg-surface p-4">
    <span class="text-xs font-medium uppercase tracking-wider text-muted">Category</span>
    <h3 class="mt-1 font-medium text-foreground">Standard Card Title</h3>
    <p class="mt-1 text-sm text-muted line-clamp-2">Brief description...</p>
  </div>

  <!-- Compact card: col-span-2 row-span-1, horizontal layout -->
  <div class="col-span-2 row-span-1 flex gap-4 rounded-lg bg-surface p-3">
    <img src="..." class="h-16 w-16 rounded-md object-cover flex-shrink-0" />
    <div>
      <span class="text-xs font-medium uppercase tracking-wider text-muted">Category</span>
      <h3 class="font-medium text-foreground">Compact Card Title</h3>
    </div>
  </div>
</div>
```

---

### Accent-Border Card

Subtle left-border accent. Works well for lists, settings, notifications.

```html
<div class="relative pl-4 py-3 pr-4 bg-surface rounded-r-lg">
  <div class="absolute left-0 top-2 bottom-2 w-[3px] bg-accent rounded-full"></div>
  <h3 class="font-medium text-foreground">Card Title</h3>
  <p class="mt-1 text-sm text-muted">Description text here.</p>
</div>
```

---

### Flat Flush Card (No Background)

Minimal, editorial feel. Content breathes on the page.

```html
<a href="#" class="group flex items-center justify-between py-4 border-b border-border hover:pl-2 transition-all">
  <div>
    <span class="text-xs font-medium uppercase tracking-wider text-muted">Category</span>
    <h3 class="font-medium text-foreground group-hover:text-accent transition-colors">
      Article Title Here
    </h3>
  </div>
  <svg class="w-4 h-4 text-muted group-hover:text-accent group-hover:translate-x-1 transition-all" ...>
    <!-- Arrow icon -->
  </svg>
</a>
```

---

## TAG / BADGE SYSTEM

Never use the same pill badge for everything. Mix these variants:

### Variant 1: Outlined
```html
<span class="inline-flex items-center border border-border text-muted rounded-full px-3 py-1 text-xs">
  Status
</span>
```

### Variant 2: Dot + Text
```html
<span class="inline-flex items-center gap-1.5 text-xs text-muted">
  <span class="w-1.5 h-1.5 rounded-full bg-green-400"></span>
  Active
</span>
```

### Variant 3: Solid Accent
```html
<span class="inline-flex items-center bg-accent text-accent-foreground font-semibold uppercase tracking-wider rounded-sm px-2 py-0.5 text-[10px]">
  Featured
</span>
```

### Variant 4: Ghost
```html
<span class="inline-flex items-center bg-foreground/5 text-muted rounded px-2 py-0.5 text-xs">
  Draft
</span>
```

---

## BUTTONS

### Primary CTA with Glow
```html
<button class="rounded-full bg-accent px-6 py-2.5 font-medium text-accent-foreground shadow-[0_0_20px_rgba(var(--accent-rgb),0.3)] hover:shadow-[0_0_30px_rgba(var(--accent-rgb),0.5)] transition-shadow">
  Get Started
</button>
```

### Secondary
```html
<button class="rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-foreground/5 transition-colors">
  Learn More
</button>
```

### Ghost/Text with Arrow
```html
<a href="#" class="group inline-flex items-center gap-1 text-sm font-medium text-accent hover:gap-2 transition-all">
  View all
  <svg class="w-4 h-4" ...><!-- Arrow right --></svg>
</a>
```

---

## ASYMMETRIC LAYOUTS

### 2-Column (Not Equal)
```html
<!-- Use 3fr + 2fr instead of equal columns -->
<div class="grid grid-cols-[3fr_2fr] gap-8">
  <div><!-- Main content --></div>
  <div><!-- Sidebar/secondary --></div>
</div>
```

### Stats Row with Hero Stat
```html
<div class="grid grid-cols-4 gap-4">
  <!-- Hero stat: accent background, spans 2 columns -->
  <div class="col-span-2 rounded-lg bg-accent p-6">
    <span class="text-sm font-medium text-accent-foreground/70">Total Revenue</span>
    <p class="mt-1 text-3xl font-bold text-accent-foreground tabular-nums">$142,384</p>
  </div>
  <!-- Supporting stats -->
  <div class="col-span-1 rounded-lg bg-surface p-4">
    <span class="text-xs text-muted">Orders</span>
    <p class="mt-1 text-xl font-semibold text-foreground tabular-nums">1,284</p>
  </div>
  <div class="col-span-1 rounded-lg bg-surface p-4">
    <span class="text-xs text-muted">Conversion</span>
    <p class="mt-1 text-xl font-semibold text-foreground tabular-nums">3.2%</p>
  </div>
</div>
```

---

## CSS VARIABLES SETUP

Define these at the root level for consistent theming:

```css
:root {
  --background: #111111;
  --surface: #1a1a1a;
  --surface-elevated: #222222;
  --surface-hover: #2a2a2a;
  --foreground: #fafafa;
  --muted: #a1a1aa;
  --border: #27272a;
  --accent: #b5e045;
  --accent-hover: #c8f055;
  --accent-foreground: #111111;
  --accent-rgb: 181, 224, 69;
}
```

In Tailwind config, map these to utility classes:

```js
// tailwind.config.js
module.exports = {
  theme: {
    extend: {
      colors: {
        background: 'var(--background)',
        surface: 'var(--surface)',
        'surface-elevated': 'var(--surface-elevated)',
        'surface-hover': 'var(--surface-hover)',
        foreground: 'var(--foreground)',
        muted: 'var(--muted)',
        border: 'var(--border)',
        accent: 'var(--accent)',
        'accent-hover': 'var(--accent-hover)',
        'accent-foreground': 'var(--accent-foreground)',
      },
    },
  },
}
```

---

## TEXTURE / ATMOSPHERE

### Noise Overlay
Adds subtle grain texture to the entire page:

```html
<div class="pointer-events-none fixed inset-0 z-50 opacity-[0.15]"
     style="background-image: url(&quot;data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E&quot;)">
</div>
```

### Top Glow
Radial gradient glow from the accent colour at the top of the page:

```html
<div class="pointer-events-none fixed top-0 left-0 right-0 h-[500px] z-0"
     style="background: radial-gradient(ellipse 80% 50% at 50% -20%, rgba(var(--accent-rgb), 0.15), transparent)">
</div>
```

---

## IMAGE GRIDS

### Upload Button
```html
<button class="flex flex-col items-center justify-center aspect-square rounded-xl border-2 border-dashed border-border text-muted hover:border-accent/50 hover:bg-accent/5 hover:text-accent transition-all">
  <svg class="w-6 h-6 mb-1" ...><!-- Plus icon --></svg>
  <span class="text-xs">Upload</span>
</button>
```

### Image with Hover Overlay
```html
<div class="group relative aspect-square rounded-xl overflow-hidden cursor-pointer">
  <img src="..." class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110" />
  <div class="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300 flex items-center justify-center">
    <svg class="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" ...>
      <!-- Expand/view icon -->
    </svg>
  </div>
</div>
```
