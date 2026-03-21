---
name: ui-audit
description: Audit UI code against Vercel's Web Interface Guidelines — 100+ rules covering accessibility, typography, forms, animation, dark mode, touch interactions, and internationalization. Use when reviewing or building UI components.
allowed-tools: Read, Glob, Grep, WebFetch
model: sonnet
---

# Vercel Web Design Guidelines

Fetches and applies Vercel's Web Interface Guidelines — 100+ rules across accessibility, design patterns, and UI best practices.

## When to Invoke

Use `/ui-audit` when:
- Building any new page or component in `frontend/app/` or `frontend/components/`
- Reviewing UI code before PR merge
- User asks to "review my UI", "check accessibility", "audit design", "review UX", or "check against best practices"

## $ARGUMENTS

Accepts an optional space-separated list of file paths to audit.

- If provided, audit only those files.
- If omitted, defaults to the Maptelli priority files listed in the "Maptelli Files to Review" section below.

Example usage:
```
/ui-audit frontend/components/map/property-info-panel.tsx frontend/components/layout/side-nav.tsx
```

## Process

1. Fetch the current guidelines:
   ```
   GET https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md
   ```
2. Read the specified files (from `$ARGUMENTS`, or the Maptelli priority files if none provided)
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
