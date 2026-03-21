# Antipatterns — Generic "Vibe-Coded" UI

Use this reference to classify components during the audit phase. Patterns are ranked by severity.

---

## SEVERITY 3 — Replace Immediately

These patterns scream "AI-generated template." Fix them first.

### The Uniform Card Grid
All cards are the same size, same rounding, same padding, arranged in a perfectly symmetric grid.

**Detection:** Look for `grid-cols-3` or `grid-cols-4` where every child has identical classes.

**Fix:** 3-tier sizing system — featured (col-span-2 row-span-2), standard (col-span-1), compact (col-span-2 horizontal layout).

---

### The Purple Gradient Hero
`bg-gradient-to-br from-purple-600 to-blue-600` or similar purple/blue/indigo gradient as the primary visual element.

**Detection:** Search for `from-purple`, `from-indigo`, `from-blue` combined with `to-` gradient classes in hero sections.

**Fix:** Single brand colour. If gradients are needed, keep them within the same colour family (e.g., amber-500 to amber-700), not across the spectrum.

---

### Rounded-Everything
`rounded-2xl` on every element indiscriminately — cards, buttons, inputs, containers, images.

**Detection:** Count `rounded-2xl` and `rounded-xl` usage. If it appears on >60% of elements, it's a problem.

**Fix:** Vary corner radius intentionally by element type:
- Containers/cards: `rounded-lg` or sharp (depends on design direction)
- Buttons: `rounded-md` or `rounded-full` (pick one, be consistent)
- Inputs: `rounded-md`
- Tags/badges: `rounded-full` for pills, `rounded-sm` for labels
- Images: match their container

---

### Backdrop Blur Overuse
`backdrop-blur-md bg-white/10` (or similar) on every card, creating a frosted glass effect everywhere.

**Detection:** Search for `backdrop-blur` — if it appears on more than 2 elements per page, it's overused.

**Fix:** Reserve backdrop-blur for ONE elevated element type only (modals, tooltips, floating nav). Regular cards should use solid or semi-transparent backgrounds.

---

### The Symmetric Info Grid
4 equal stat cards in a row, no visual hierarchy. Every stat looks equally important.

**Detection:** Look for 3-4 identical stat/metric cards in a grid with the same size and styling.

**Fix:** Give one stat prominence (larger, accent background, col-span-2). Others support it with smaller, muted styling.

---

## SEVERITY 2 — Improve

These aren't terrible but make the app feel generic.

### Typography Monoculture
All text in Inter/Roboto/system-ui with no hierarchy beyond font size and weight changes.

**Detection:** Check if only one font family is used. Check if headings use the same font as body text.

**Fix:** Add a distinctive display font for headings only. See `references/typography.md`.

---

### The Status Badge Template
Every status indicator is a small `rounded-full` pill with a flat background colour (`bg-green-100 text-green-800`).

**Detection:** Search for badge/pill components. If they all use the same structure with only colour changes, flag it.

**Fix:** Use 2-3 badge variants:
- Dot + text (small coloured circle next to label)
- Outline only (border, no background)
- Solid accent (for primary/active states)
- Ghost (subtle background, no border)

---

### Flat Icon Buttons
Every action is a ghost button with a Lucide/Heroicon, all the same size and weight.

**Detection:** Look for rows of icon buttons with identical styling regardless of action importance.

**Fix:** Vary interactive affordances by action importance:
- Primary action: filled button with accent colour
- Secondary: outlined or ghost
- Destructive: red variant, visually distinct
- Overflow/menu: icon-only with tooltip

---

## SEVERITY 1 — Polish

These are minor but add up to make the UI feel unfinished.

### Lazy Hover States
Hover effect is just `opacity-75` or `hover:opacity-80`.

**Fix:** Use meaningful hover states — background colour shift, subtle scale, border colour change, or shadow elevation.

---

### Skeleton Loading States
Loading is just `animate-pulse` on grey rounded rectangles.

**Fix:** Match skeleton shapes to actual content layout. Use subtle shimmer gradient animation instead of pulse.

---

### Empty States
Empty state is just centred plain text like "No items found."

**Fix:** Add an illustration or icon, a descriptive message, and a CTA button.

---

### Default Focus Rings
Using browser default focus rings or Tailwind's default `ring-2 ring-blue-500`.

**Fix:** Style focus rings to match the design system's accent colour and style.

---

## PATTERNS THAT ARE FINE — Never Touch

These are not antipatterns. Do not "improve" them:

- Accessible color contrast ratios
- Semantic HTML structure
- Working keyboard navigation
- Existing data flow and state management
- ARIA labels and roles
- Responsive breakpoint logic (unless layout is being redesigned)
