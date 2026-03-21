# Design Directions

Choose ONE direction per project. Each direction is a complete visual language — don't mix them.

---

## 1. PREMIUM EDITORIAL DARK

**Best for:** sports, media, entertainment, news

| Property | Value |
|----------|-------|
| Background | `#111111` |
| Surfaces | `#1a1a1a` |
| Accent | Lime `#b5e045` or warm gold `#c9a84c` |
| Typography | Fraunces (display) + Geist (body) |
| Cards | Varied sizing, some borderless flush, some with top-accent border |
| Radius | Mixed — sharp on featured, `rounded-md` on standard, pill on tags |
| Motion | Subtle fade-in, soft scale on hover (`scale-[1.02]`) |

---

## 2. BRUTALIST UTILITY

**Best for:** developer tools, productivity, internal tools

| Property | Value |
|----------|-------|
| Background | Pure white `#ffffff` or pure black `#000000` |
| Surfaces | `1px solid` border, no shadow |
| Accent | Electric yellow `#facc15`, red `#ef4444`, or cyan `#06b6d4` |
| Typography | Mono for data, Archivo Black for headings |
| Cards | Sharp corners, heavy border, offset box-shadow (`4px 4px 0 #000`) |
| Radius | Zero everywhere |

---

## 3. SOFT LUXURY

**Best for:** finance, wellness, professional services, B2B SaaS

| Property | Value |
|----------|-------|
| Background | Warm off-white `#faf9f7` or deep navy `#0a1628` |
| Accent | Dusty gold, sage green, warm taupe |
| Typography | Cormorant/EB Garamond (display) + Jost/Nunito (body) |
| Cards | Large padding, low visual noise, generous white space |
| Radius | `rounded-lg` consistently |
| Motion | Slow smooth transitions (`300-400ms ease`) |

---

## 4. RETRO-FUTURIST

**Best for:** crypto, gaming, AI products, tech startups

| Property | Value |
|----------|-------|
| Background | `#050510` with subtle grid or noise overlay |
| Surfaces | Glass with glow borders (`1px solid rgba(255,255,255,0.1)`) |
| Accent | Neon cyan `#00f5d4`, electric blue `#3b82f6`, hot pink `#ec4899` |
| Typography | Syne/Rajdhani (headings), mono for data |
| Cards | Glass panels with subtle glow, varied sizes |
| Radius | `rounded-lg` on cards, sharp on data elements |
| Motion | Glow pulses, smooth gradient shifts |

---

## 5. EDITORIAL MAGAZINE

**Best for:** content platforms, portfolios, creative agencies

| Property | Value |
|----------|-------|
| Background | White `#ffffff` or cream `#fffef9` |
| Surfaces | No card backgrounds — content floats on the page |
| Accent | One editorial colour (deep red `#b91c1c`, forest green `#166534`, cobalt `#1d4ed8`) |
| Typography | Bebas Neue or Italiana (display), clean sans (body) |
| Layout | Magazine-style asymmetric, varied column widths |
| Radius | Zero or very subtle (`rounded-sm`) |
| Motion | Smooth scroll-triggered reveals |

---

## 6. PLAYFUL PRODUCT

**Best for:** consumer apps, education, food, lifestyle

| Property | Value |
|----------|-------|
| Background | Pastel base or white |
| Accent | Multiple — use a deliberate 3-colour palette |
| Typography | Nunito, Fredoka, or Poppins (one of the few places Poppins works) |
| Cards | Rounded, colourful borders or backgrounds, icon-forward |
| Radius | `rounded-2xl` is actually appropriate here |
| Motion | Bouncy spring animations (`cubic-bezier(0.34, 1.56, 0.64, 1)`) |

---

## 7. HIGH-DENSITY DATA

**Best for:** trading, analytics, monitoring, dashboards

| Property | Value |
|----------|-------|
| Background | `#0f172a` (slate-900) |
| Surfaces | `#1e293b` (slate-800) with `1px` borders |
| Accent | Functional colour-coding — green for up, red for down, blue for info |
| Typography | Tabular-nums mono for data, small clean sans for labels |
| Cards | Compact, dense, information-first |
| Radius | `rounded-md` on containers, sharp on data cells |
| Motion | Number counters, sparklines, live-update flashes |

---

## 8. ORGANIC / NATURAL

**Best for:** food, sustainability, health, outdoor brands

| Property | Value |
|----------|-------|
| Background | Warm cream `#fdf6e3` or forest tones `#1a2e1a` |
| Surfaces | CSS noise/grain texture overlay |
| Accent | Terracotta `#c2703e`, sage `#7c9473`, ochre `#c49a3c` |
| Typography | Lora/Bitter (display) + Source Sans (body) |
| Cards | Soft edges, natural textures, warm shadows |
| Radius | `rounded-xl` with organic feel |
| Motion | Gentle, nature-inspired (slow fades, leaf-like easing) |

---

## 9. MINIMAL PRECISION

**Best for:** design tools, architecture, luxury, photography

| Property | Value |
|----------|-------|
| Background | Pure white `#ffffff` or `#fafafa`, no card backgrounds — just space |
| Accent | One colour used extremely sparingly |
| Typography | One font used exceptionally well (Söhne, Canela, or GT America) |
| Cards | No cards — use spacing, alignment, and typography to create hierarchy |
| Radius | Zero or `2px` max |
| Motion | Imperceptible (`150ms ease-out` only) |

---

## 10. WARM STARTUP

**Best for:** early-stage SaaS, productivity, new consumer apps

| Property | Value |
|----------|-------|
| Background | `#18181b` (zinc-900) or `#1c1917` (stone-900) |
| Surfaces | `#27272a` (zinc-800) |
| Accent | Amber `#f59e0b`, orange `#f97316`, or rose `#f43f5e` |
| Typography | Geist or Outfit (not Inter) |
| Cards | Accent left borders, subtle glow on hover |
| Radius | `rounded-lg` on cards, `rounded-full` on buttons |
| Motion | Smooth hover glows, gentle transitions |
