# Typography Reference

## Core Rule

**Maximum 2 fonts.** One display font (headings only). One body font (everything else).

---

## Display Fonts

Strong personality fonts for headings, hero text, and feature titles. Never use Inter for display.

| Font | Personality | Best for |
|------|------------|----------|
| **Fraunces** | Literary, warm | Editorial, media, premium |
| **Playfair Display** | Refined, elegant | Luxury, finance, wellness |
| **Cormorant Garamond** | Ultra-refined | High-end, minimal |
| **Syne** | Geometric, contemporary | Tech, design tools |
| **Bebas Neue** | Bold, condensed | Sports, entertainment |
| **Archivo Black** | Heavy, confident | Brutalist, startup |
| **Instrument Serif** | Modern editorial | Content, publishing |

---

## Body Fonts

Clean, readable fonts for body text, labels, and UI elements. Not Inter.

| Font | Personality | Pairs with |
|------|------------|------------|
| **Geist** | Clean, technical | Fraunces, Syne |
| **DM Sans** | Humanist, friendly | Playfair, Cormorant |
| **Outfit** | Modern geometric | Bebas, Archivo |
| **Sora** | Round, approachable | Instrument Serif |
| **Jost** | Minimal, elegant | Cormorant, Playfair |

---

## Typographic Scale

Define exactly 6 levels. Use consistently throughout the app.

| Level | Font | Size | Weight | Leading | Notes |
|-------|------|------|--------|---------|-------|
| **Hero** | Display | `3.5rem` (56px) | 700 | 1.1 | Landing pages, main headings only |
| **Display** | Display | `2rem` (32px) | 600 | 1.2 | Section headings, card featured titles |
| **Title** | Body sans | `1.25rem` (20px) | 600 | 1.3 | Card titles, sub-section headings |
| **Body** | Body sans | `0.9375rem` (15px) | 400 | 1.6 | Paragraphs, descriptions |
| **Label** | Body sans | `0.75rem` (12px) | 500 | 1.4 | `letter-spacing: 0.08em`, `uppercase` |
| **Caption** | Body sans | `0.8125rem` (13px) | 400 | 1.5 | Muted colour, timestamps, metadata |

### Implementation example (Tailwind):

```css
/* In your global CSS or Tailwind layer */
@layer base {
  .text-hero {
    font-family: var(--font-display);
    font-size: 3.5rem;
    font-weight: 700;
    line-height: 1.1;
  }
  .text-display {
    font-family: var(--font-display);
    font-size: 2rem;
    font-weight: 600;
    line-height: 1.2;
  }
  .text-title {
    font-family: var(--font-body);
    font-size: 1.25rem;
    font-weight: 600;
    line-height: 1.3;
  }
  .text-body {
    font-family: var(--font-body);
    font-size: 0.9375rem;
    font-weight: 400;
    line-height: 1.6;
  }
  .text-label {
    font-family: var(--font-body);
    font-size: 0.75rem;
    font-weight: 500;
    line-height: 1.4;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .text-caption {
    font-family: var(--font-body);
    font-size: 0.8125rem;
    font-weight: 400;
    line-height: 1.5;
    color: var(--muted);
  }
}
```

---

## Font Loading

### Google Fonts (Next.js)
```tsx
import { Fraunces, Geist } from 'next/font/google'

const display = Fraunces({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
})

const body = Geist({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
})

// In layout:
<body className={`${display.variable} ${body.variable} font-body`}>
```

### Google Fonts (HTML)
```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&family=Geist:wght@400;500;600&display=swap" rel="stylesheet">
```

### Tailwind Config
```js
module.exports = {
  theme: {
    extend: {
      fontFamily: {
        display: ['var(--font-display)', 'serif'],
        body: ['var(--font-body)', 'sans-serif'],
      },
    },
  },
}
```

---

## Rules — Never Do These

- **Inter for display/headings** — it's fine as body text in some contexts but never distinctive enough for headings
- **More than 2 font families** — creates visual noise, looks uncoordinated
- **All-caps body text** — reserve uppercase for labels only
- **Font weight below 300 on dark backgrounds** — becomes unreadable
- **Serif body + serif display together** — use serif display + sans body, or sans display + sans body
- **Poppins/Montserrat for everything** — these are the new "generic" fonts. Use only in Playful Product direction where they fit

---

## Font Feature Settings

For fonts that support OpenType features, enable ligatures and other refinements:

```css
.font-display {
  font-feature-settings: 'liga' 1, 'calt' 1;
}

/* For tabular numbers in data displays */
.tabular-nums {
  font-variant-numeric: tabular-nums;
}

/* For old-style figures in editorial content */
.oldstyle-nums {
  font-variant-numeric: oldstyle-nums;
}
```
