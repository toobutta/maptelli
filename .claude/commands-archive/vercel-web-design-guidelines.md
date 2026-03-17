---
name: vercel-web-design-guidelines
description: Audit UI code against Vercel's Web Interface Guidelines — 100+ rules covering accessibility, typography, forms, animation, dark mode, touch interactions, and internationalization. Use when reviewing or building UI components, pages, or layouts.
metadata:
  author: vercel
  version: "1.0.0"
  source: https://github.com/vercel-labs/agent-skills
---

# Vercel Web Design Guidelines

Fetches and applies Vercel's Web Interface Guidelines — 100+ rules across accessibility, design patterns, and UI best practices.

## When to Apply

Invoke when asked to:
- "Review my UI"
- "Check accessibility"
- "Audit design"
- "Review UX"
- "Check against best practices"
- Building any new page or component in `frontend/app/` or `frontend/components/`

## Process

1. Fetch the current guidelines:
   ```
   GET https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md
   ```
2. Read the specified files
3. Check each file against all fetched rules
4. Report findings in `file:line: [rule-id] description` format

## Rule Coverage (100+ rules)

Categories checked:
- **Accessibility** — ARIA labels, focus states, keyboard navigation, screen reader support
- **Forms** — Input labels, validation messages, submit states, error handling
- **Animation** — Respects prefers-reduced-motion, meaningful transitions only
- **Typography** — Hierarchy, line-height, reading width constraints
- **Images** — alt text, lazy loading, aspect ratios, responsive sizing
- **Performance** — Core Web Vitals considerations per component
- **Navigation** — Breadcrumbs, active states, mobile nav patterns
- **Dark mode** — CSS variable usage, no hardcoded colors
- **Touch interactions** — 44px minimum tap targets, swipe gestures
- **Internationalization** — No hardcoded strings, RTL-ready layouts

## Maptelli Files to Review

Priority files for audit:
- `frontend/components/map/property-info-panel.tsx`
- `frontend/components/layout/side-nav.tsx`
- `frontend/components/layout/top-nav.tsx`
- `frontend/app/(dashboard)/analytics/page.tsx`
- `frontend/app/(dashboard)/settings/page.tsx`
- `frontend/components/search/ai-search-bar.tsx`
- All new components before PR merge
