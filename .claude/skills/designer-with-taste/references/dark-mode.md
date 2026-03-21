---
# Dark Mode & Theming — Full Reference

Detailed implementation guidance for dark mode design, theme switching, and dual-theme systems.
Read SKILL.md first for the quick reference.

---

## SURFACE ELEVATION HIERARCHY

**Sources**: Material Design 3, Apple Human Interface Guidelines, Tailwind UI, Radix Themes

In light mode, elevation is communicated through shadows. In dark mode, shadows are invisible
against dark backgrounds. Instead, **lighter surfaces = higher elevation**.

### Elevation Scale (Material Design Inspired)

| Elevation | Overlay Opacity | Hex (on #121212) | Use Case |
|-----------|----------------|-------------------|----------|
| 0dp       | 0%             | `#121212`         | Canvas / page background |
| 1dp       | 5%             | `#1e1e1e`         | Cards, side sheets |
| 2dp       | 7%             | `#222222`         | Floating action bar |
| 3dp       | 8%             | `#242424`         | Search bar, nav bar |
| 4dp       | 9%             | `#272727`         | App bar, toolbar |
| 6dp       | 11%            | `#2c2c2c`         | Snackbar, floating UI |
| 8dp       | 12%            | `#2e2e2e`         | Menus, side sheets (expanded) |
| 12dp      | 14%            | `#333333`         | Dialogs, floating cards |
| 16dp      | 15%            | `#353535`         | Modal sheets |
| 24dp      | 16%            | `#383838`         | Pickers, top-level dialogs |

The overlay formula: `surface + (white x overlay%)`. Each step must be perceptibly distinct
from its neighbors — test in actual UI, not just a swatch.

---

## WHY NOT PURE BLACK

**Sources**: Material Design, Apple HIG, Tailwind UI, Vercel

Never use `#000000` as a background. Pure black:
- Creates excessive contrast with white text, causing eye strain
- Looks like a "hole" on OLED screens — jarring when scrolling
- Removes all sense of depth and elevation
- Makes the UI feel lifeless and flat

**Use instead:**
- `#0f0f0f` — near-black, minimal warmth
- `#121212` — Material Design canonical dark surface
- `#1a1a1a` — slightly lighter, good for main backgrounds
- `#0a0a0a` — very dark but still distinguishable from true black

Exception: OLED power-saving modes can use `#000` for static backgrounds only,
never for cards or interactive surfaces.

---

## SEMANTIC COLOR MAPPING

**Sources**: Radix Colors, Tailwind, shadcn/ui

Every color must have a semantic purpose. Map tokens between themes:

```css
:root {
  /* Light mode */
  --surface-0: #ffffff;
  --surface-1: #f8f8f8;
  --surface-2: #f0f0f0;
  --surface-3: #e8e8e8;
  --text-1: #1a1a1a;
  --text-2: #6b6b6b;
  --text-3: #9b9b9b;
  --border: #e5e5e5;
  --border-subtle: #f0f0f0;
}

[data-theme="dark"] {
  /* Dark mode — surfaces get lighter as elevation increases */
  --surface-0: #0f0f0f;
  --surface-1: #1a1a1a;
  --surface-2: #262626;
  --surface-3: #333333;
  --text-1: #ededed;
  --text-2: #a0a0a0;
  --text-3: #6b6b6b;
  --border: #2e2e2e;
  --border-subtle: #1f1f1f;
}
```

### Accent Colors in Dark Mode

Accent colors need adjustment — the same hue at the same saturation looks different on dark:
- **Reduce saturation** by 10-20% to avoid neon glow
- **Increase lightness** by 5-10% for readability
- **Test contrast ratios** — 4.5:1 minimum against the surface it sits on

```css
:root {
  --accent: #2563eb;        /* Blue 600 */
  --accent-hover: #1d4ed8;  /* Blue 700 */
}
[data-theme="dark"] {
  --accent: #60a5fa;        /* Blue 400 — lighter, less saturated */
  --accent-hover: #93c5fd;  /* Blue 300 */
}
```

---

## CONTRAST RATIOS IN DARK MODE

**Sources**: WCAG 2.1, Appt Foundation

Dark mode does not exempt you from WCAG. Common traps:

| Element | Minimum Ratio | Common Mistake |
|---------|--------------|----------------|
| Body text on surface | 4.5:1 | Gray text (#666) on dark gray (#1a1a1a) — fails |
| Large text (>18px bold) | 3:1 | Slightly better, but don't rely on it |
| Interactive elements | 3:1 against adjacent colors | Icon buttons blending into background |
| Focus indicators | 3:1 | Outline color invisible on dark surface |
| Disabled elements | No minimum, but must be perceivable | Completely invisible at 0.3 opacity |

**Testing tools:**
- Chrome DevTools → Rendering → Emulate CSS media → prefers-color-scheme: dark
- Contrast checker: WebAIM or Polypane
- Automated: axe-core, Lighthouse accessibility audit

---

## IMAGE TREATMENT

**Sources**: Material Design, Apple HIG, Medium, Notion

Images designed for light backgrounds look washed out or harsh in dark mode.

### Strategies

1. **Dim all images slightly:**
```css
[data-theme="dark"] img:not([data-no-dim]) {
  filter: brightness(0.85);
}
[data-theme="dark"] img:hover {
  filter: brightness(1); /* Restore on hover */
}
```

2. **Dark overlay for hero/banner images:**
```css
.hero-image {
  position: relative;
}
[data-theme="dark"] .hero-image::after {
  content: "";
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.2);
  pointer-events: none;
}
```

3. **Provide alternate assets:** For logos and illustrations with light backgrounds,
   supply dark-mode variants:
```html
<picture>
  <source srcset="logo-dark.svg" media="(prefers-color-scheme: dark)">
  <img src="logo-light.svg" alt="Logo">
</picture>
```

4. **SVG illustrations:** Use `currentColor` in SVGs so they inherit text color automatically.

---

## SHADOW REPLACEMENT STRATEGIES

**Sources**: Vercel, Linear, Radix Themes

Shadows are invisible in dark mode. Replace them with:

### 1. Borders
```css
:root {
  --card-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  --card-border: none;
}
[data-theme="dark"] {
  --card-shadow: none;
  --card-border: 1px solid var(--border);
}
```

### 2. Subtle Top/Bottom Highlights
A 1px top border in a slightly lighter color simulates light hitting the top edge:
```css
[data-theme="dark"] .card {
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}
```

### 3. Glow for Elevated Elements
For truly floating elements (modals, popovers), a subtle glow:
```css
[data-theme="dark"] .modal {
  box-shadow: 0 0 0 1px var(--border),
              0 16px 48px rgba(0, 0, 0, 0.4);
}
```

### 4. Background Differentiation
Simply using a lighter background color than the canvas creates perceived elevation
without any shadow or border.

---

## SYSTEM PREFERENCE DETECTION

### CSS Only
```css
@media (prefers-color-scheme: dark) {
  :root {
    --surface-0: #0f0f0f;
    /* ... dark tokens ... */
  }
}
```

### JavaScript Detection + Manual Toggle
```js
// Detect system preference
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

// Check saved preference, fall back to system
function getTheme() {
  const saved = localStorage.getItem("theme");
  if (saved) return saved;
  return systemDark.matches ? "dark" : "light";
}

// Apply theme
function setTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("theme", theme);
  // Update meta theme-color for browser chrome
  document.querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", theme === "dark" ? "#0f0f0f" : "#ffffff");
}

// Initialize
setTheme(getTheme());

// Listen for system changes (only if no manual override)
systemDark.addEventListener("change", (e) => {
  if (!localStorage.getItem("theme")) {
    setTheme(e.matches ? "dark" : "light");
  }
});
```

### The Three-State Toggle
Best practice is a three-state toggle: Light / Dark / System. Store the user choice;
if "system", delete the localStorage key and follow the media query.

---

## THEME TRANSITION ANIMATIONS

Switching themes should feel smooth, not jarring:

```css
/* Apply transition to all themed properties */
:root {
  --theme-transition: background-color 200ms ease, color 200ms ease,
                      border-color 200ms ease, box-shadow 200ms ease;
}

body, .card, .button, .input, nav, footer, aside {
  transition: var(--theme-transition);
}

/* Disable transitions on page load to prevent flash */
.no-transitions * {
  transition: none !important;
}
```

```js
// Prevent transition flash on load
document.documentElement.classList.add("no-transitions");
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    document.documentElement.classList.remove("no-transitions");
  });
});
```

**Never transition:** `transform`, `opacity` of content, font properties — these cause
layout shifts and text flickering.

---

## DARK MODE TYPOGRAPHY ADJUSTMENTS

**Sources**: Apple HIG, Figma engineering blog

White text on dark backgrounds appears visually heavier than black text on light:

- **Reduce font-weight by one step** for body text: if light mode uses 400, dark uses 350
  (or use `font-synthesis` / variable fonts)
- **Increase letter-spacing slightly** (+0.01em) for dense text blocks
- **Avoid pure white (#fff) for body text** — use `#ededed` or `#e0e0e0` to reduce glare
- **Increase line-height** by 0.05-0.1 for large text blocks

```css
[data-theme="dark"] {
  --text-1: #ededed; /* Not #ffffff */
  --body-weight: 350;
  --body-tracking: 0.01em;
}
```

Variable fonts make this trivial: `font-variation-settings: 'wght' var(--body-weight)`.

---

## ICON AND ILLUSTRATION ADAPTATION

- **Line icons:** Use `currentColor` — they adapt automatically
- **Filled icons:** Swap fill colors using CSS custom properties
- **Multicolor illustrations:** Provide dark variants or add a dimming filter
- **Emoji:** No adjustment needed — they render identically
- **Brand logos:** Provide monochrome or dark-bg variants

```css
.icon {
  color: var(--text-2); /* Adapts with theme */
}
[data-theme="dark"] .illustration {
  filter: brightness(0.9) saturate(0.9);
}
```

---

## COMMON DARK MODE MISTAKES

1. **Using pure black (#000)** — looks like a void, zero depth
2. **Not adjusting accent colors** — neon blue on dark gray screams
3. **Forgetting borders when removing shadows** — cards disappear into the background
4. **Same opacity for disabled states** — 0.5 opacity on dark is nearly invisible
5. **Not testing with real content** — placeholder text hides contrast issues
6. **Flash of wrong theme on load** — script must run before first paint
7. **Ignoring scrollbar styling** — light scrollbars on dark UI look broken
8. **Using inverted colors instead of designed colors** — `filter: invert(1)` is not dark mode
9. **Forgetting about third-party embeds** — iframes, maps, code blocks have their own themes
10. **Not providing a manual toggle** — system preference alone is insufficient

---

## TESTING CHECKLIST

Before shipping dark mode:

- [ ] All text meets 4.5:1 contrast on its background
- [ ] No pure black (#000) backgrounds
- [ ] Cards are visually distinct from the canvas (border or elevation)
- [ ] Images are dimmed appropriately
- [ ] Accent colors are adjusted (less saturated, lighter)
- [ ] Focus indicators are visible
- [ ] Disabled states are perceivable
- [ ] Scrollbars are styled or neutral
- [ ] No flash of wrong theme on page load
- [ ] Manual toggle works and persists
- [ ] System preference is respected when no manual override
- [ ] Form inputs have visible borders
- [ ] Placeholder text is readable
- [ ] Shadows are replaced with borders/elevation
- [ ] Hover/active states are visible
- [ ] SVG icons use currentColor or themed fills
- [ ] Code blocks / syntax highlighting has a dark variant
- [ ] Third-party embeds (maps, videos, widgets) are not jarring

---

## CSS CUSTOM PROPERTIES STRUCTURE

Recommended organization for a dual-theme system:

```css
/* 1. Design tokens (theme-independent) */
:root {
  --radius-sm: 4px;
  --radius-md: 8px;
  --space-sm: 8px;
  --space-md: 16px;
  --duration-fast: 150ms;
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
}

/* 2. Light theme (default) */
:root {
  --bg: #ffffff;
  --fg: #1a1a1a;
  --muted: #6b6b6b;
  --border: #e5e5e5;
  --accent: #2563eb;
  --card-bg: #ffffff;
  --card-shadow: 0 1px 3px rgba(0,0,0,0.08);
  --card-border: transparent;
}

/* 3. Dark theme — system preference */
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --bg: #0f0f0f;
    --fg: #ededed;
    --muted: #a0a0a0;
    --border: #2e2e2e;
    --accent: #60a5fa;
    --card-bg: #1a1a1a;
    --card-shadow: none;
    --card-border: var(--border);
  }
}

/* 4. Dark theme — manual override */
[data-theme="dark"] {
  --bg: #0f0f0f;
  --fg: #ededed;
  --muted: #a0a0a0;
  --border: #2e2e2e;
  --accent: #60a5fa;
  --card-bg: #1a1a1a;
  --card-shadow: none;
  --card-border: var(--border);
}

/* 5. Components consume tokens — never raw values */
.card {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  box-shadow: var(--card-shadow);
  border-radius: var(--radius-md);
  padding: var(--space-md);
}
```

The key insight: `:root:not([data-theme="light"])` in the media query allows the manual
toggle to override system preference in both directions.
