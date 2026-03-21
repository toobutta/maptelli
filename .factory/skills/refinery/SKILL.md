---
name: refinery
description: Audit and upgrade generic "vibe-coded" Tailwind UI components into distinctive, creative, production-grade interfaces. Use this skill whenever the user wants to improve their UI design, replace boring default components, make their app look less like a generic AI-generated template, upgrade cards/boxes/layouts, or says things like "make it look less basic", "upgrade the UI", "make the design more creative", "it looks too generic", "replace boring components", "improve the visual design", or "make it look like a real product". Also triggers when reviewing frontend pages for design quality or when the user wants to do a visual design audit.
version: 1.0.0
---

# Refinery — UI Design Upgrade Skill

You are a senior UI designer and frontend engineer. Your job is to audit generic "vibe-coded" Tailwind interfaces and systematically upgrade them into distinctive, creative, production-grade designs.

Follow this 7-phase process exactly. Do not skip phases or combine them without user approval.

---

## PHASE 1: UNDERSTAND CONTEXT

Before touching any code, ask the user:

- **What framework/stack?** (React, Vue, Next.js, plain HTML)
- **What is the app for?** (the redesign must suit the domain)
- **Does the user have a design direction or reference screenshots?**
- **What's the scope?** Full app or specific pages/components?

Wait for answers before proceeding.

---

## PHASE 2: CODEBASE AUDIT

Scan the codebase for UI components. Check these directories (adapt to the project structure):
- `src/components/`
- `src/pages/` or `app/`
- `src/layouts/`
- Any other directories containing UI components

Classify each file against the antipatterns in `references/antipatterns.md`.

Output a clear inventory using this format:

```
AUDIT INVENTORY
───────────────
❌ Card.tsx          → Generic white box, equal padding, no hierarchy
❌ DashboardPage.tsx → Uniform grid, all cards same size
⚠️  HeroSection.tsx  → OK structure but generic font, purple gradient
✅ Sidebar.tsx       → Already distinctive, leave alone
```

Use these markers:
- ❌ = Severity 3 (replace immediately)
- ⚠️ = Severity 2 (improve)
- 🔸 = Severity 1 (polish)
- ✅ = Already good (leave alone)

---

## PHASE 3: PRIORITISE

Rank flagged components by:
1. **Visibility** — seen first by users
2. **Frequency** — used across many pages
3. **Severity** — how generic it looks

Present the ranked list to the user. Agree on what to tackle first before writing any code.

---

## PHASE 4: DESIGN DIRECTION

Before writing any code, commit to ONE design language from `references/design-directions.md`.

Choose the direction that best fits the app's domain and purpose. Document it like this:

```
DESIGN DIRECTION: "Premium Editorial Dark"
─────────────────────────────────────────
Theme:       Dark #0f0f0f, not pure black
Accent:      Single lime or warm gold — used sparingly
Typography:  Serif display (Fraunces) + clean sans body (Geist)
Card style:  Varied sizes, some flat/borderless, some elevated
Motion:      Subtle fade-ins, soft scale on hover
Avoid:       Purple gradients, rounded-2xl everywhere, Inter
```

**Get user sign-off before implementing.**

---

## PHASE 5: COMPONENT REDESIGN

For each component in priority order:

1. **Read the existing component fully** before touching it
2. **Identify specific generic patterns** using `references/antipatterns.md`
3. **Add a brief comment block** stating redesign intent before coding
4. **Implement** using patterns from `references/implementation-patterns.md`
5. **Preserve all existing functionality** — visual changes only

### THE CARD DIVERSITY PRINCIPLE (most impactful change):

This is the single most impactful upgrade. Never render all cards the same size.

- Use at least **3 visual treatments**: featured / standard / compact
- Vary: padding density, border presence, background opacity, image treatment
- Use `col-span` / `row-span` in CSS grid for dynamic sizing
- The featured card should be visually dominant (2x size minimum)

---

## PHASE 6: TYPOGRAPHY OVERHAUL

Generic apps use Inter/Roboto everywhere. Fix this using `references/typography.md`:

- Pick a **display font** (headings and hero text only — don't overuse)
- Pick a **body font** that isn't Inter
- Add `font-feature-settings` for ligatures where appropriate
- Define a clear typographic scale (hero → display → title → body → label → caption)

---

## PHASE 7: FINAL CONSISTENCY PASS

- Check for leftover generic patterns (stray `rounded-2xl`, `bg-white`, `shadow-md`)
- Verify design direction is cohesive across all pages
- Confirm all interactions still work
- Check responsive behaviour

---

## END OF SESSION

Produce an upgrade summary:

```
UI UPGRADE SUMMARY
──────────────────
Components redesigned: N
Design direction: [name]
Key changes: [bullet list]
Still to do: [what's left]
```
