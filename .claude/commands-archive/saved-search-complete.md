---
name: saved-search-complete
description: Complete the saved search page — wire the "View on map" navigation action and add alert history display to the search cards
---

# Saved Search Complete

## What This Builds

Two concrete fixes to the saved searches feature: (1) the `handleView` function in `searches/page.tsx` is wired to push filters from the saved search into the Zustand map store and navigate to `/map`, so clicking "View on map" actually takes the user there with filters pre-applied; (2) each `SavedSearchCard` is extended with a collapsible alert history panel showing the last N `SearchAlert` records (sent_at, property_count, email_opened status) fetched via the existing `useAlertHistory` hook. The `SavedSearchDialog` is already well-implemented — the only gap is the filter summary display, which shows a human-readable description of the saved filters.

## Current State

- `frontend/app/(dashboard)/searches/page.tsx` — `handleView` at line 36-39 is a `console.log` stub. `useMapStore` is already imported (line 12) but `setFilters` is not called.
- `frontend/components/saved-search/saved-search-card.tsx` — read this file before starting; it likely renders the card with Edit/View buttons but no alert history section.
- `frontend/components/saved-search/saved-search-dialog.tsx` — fully implemented form. One gap: the dialog shows no human-readable summary of `currentFilters` passed to it. This should be added as a read-only display above the name field when `currentFilters` has values.
- `frontend/lib/hooks/use-saved-searches.ts` — `useAlertHistory(searchId, params)` hook at line 126-136 is implemented and ready to use.
- `frontend/types/saved-search.ts` — `SearchAlert` type at line 28-36: `{ id, sent_at, property_count, email_sent, email_opened, email_clicked, error_message? }`.
- `frontend/types/saved-search.ts` — `AlertFrequency` enum at line 7: `'instant' | 'daily' | 'weekly' | 'monthly'`.

## Implementation Steps

1. **Fix `handleView` in `searches/page.tsx`**:
   - Import `useRouter` from `'next/navigation'` at the top of the file (it is not currently imported).
   - Call `const router = useRouter()` inside the component.
   - Replace the `handleView` body with:
     ```
     useMapStore.getState().setFilters(search.filters)
     router.push('/map')
     ```
   - No other changes to this file are needed.

2. **Read `frontend/components/saved-search/saved-search-card.tsx`** to understand its current structure before modifying it.

3. **Add alert history to `SavedSearchCard`**:
   - Add a collapsible section at the bottom of the card, toggled by a "Alert History" button with a chevron icon.
   - When expanded, call `useAlertHistory(search.id, { limit: 5 })` — only fetch when expanded (use `enabled: isExpanded` in the query options).
   - While loading: show three `Skeleton` rows.
   - When loaded: render a compact table or list of alert rows. Columns: Date (format `sent_at` as relative time, e.g. "3 days ago"), Properties (property_count), Status (if `email_opened`: green "Opened" Badge; else if `email_sent`: slate "Sent" Badge; else if `error_message`: red "Failed" Badge with tooltip showing `error_message`).
   - If `alert_history` is empty: show "No alerts sent yet" in muted text.
   - The collapsible can use simple local `useState<boolean>` — no shadcn Accordion needed unless it's already imported.

4. **Add filter summary to `SavedSearchDialog`**:
   - In `saved-search-dialog.tsx`, before the "Search Name" `FormField`, add a conditional block: `if (Object.keys(currentFilters).length > 0)` render a read-only Card with a human-readable summary.
   - Write a pure function `formatFilters(filters: PropertyFilters): string[]` that returns an array of readable strings, e.g.:
     - `solar_score_min: 70` → `"Solar score ≥ 70"`
     - `roof_condition: ['fair', 'poor']` → `"Roof: fair, poor"`
     - `property_type: 'residential'` → `"Residential properties"`
     - `city: 'Atlanta'` → `"City: Atlanta"`
   - Render each string as a `Badge variant="secondary"` in a flex-wrap container. Label the section "Active Filters".
   - This is display-only and requires no additional API calls.

5. **Delete saved search action** — `SavedSearchCard` should have a Delete button (or a dropdown menu) that calls `useDeleteSavedSearch`. Read the card's current implementation to confirm if this already exists; add it if missing. Require a single confirmation click (e.g., the button text changes to "Confirm Delete" on first click, executes on second click) — no modal needed.

## Key Files to Read First

- `frontend/app/(dashboard)/searches/page.tsx` — current page with `handleView` stub (lines 36-39)
- `frontend/components/saved-search/saved-search-card.tsx` — card component to extend
- `frontend/components/saved-search/saved-search-dialog.tsx` — dialog to add filter summary to
- `frontend/lib/hooks/use-saved-searches.ts` — `useAlertHistory` hook (lines 126-136) and `useDeleteSavedSearch` (lines 96-106)
- `frontend/types/saved-search.ts` — `SearchAlert`, `SavedSearch`, `AlertFrequency` type shapes
- `frontend/types/property.ts` — `PropertyFilters` shape for the `formatFilters` helper (lines 98-137)
- `frontend/lib/stores/map-store.ts` — `setFilters` action (line 82)

## Acceptance Criteria

- [ ] Clicking "View on map" on any saved search card navigates to `/map` without a full page reload
- [ ] After navigation, the map's active filters match the saved search's `filters` field — confirmed by opening the map filter panel
- [ ] Expanding "Alert History" on a card with alerts renders a list of rows with date, property count, and status badge
- [ ] Expanding "Alert History" on a card with no alerts shows "No alerts sent yet"
- [ ] Alert history is not fetched until the section is expanded (network tab shows no request for collapsed cards)
- [ ] The SavedSearchDialog shows an "Active Filters" badges section when `currentFilters` has at least one key
- [ ] Delete action is available on each card; executing it removes the card from the list without page reload
- [ ] `npm run build` passes with no TypeScript errors
