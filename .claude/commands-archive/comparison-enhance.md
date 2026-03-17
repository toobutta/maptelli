---
name: comparison-enhance
description: Enhance property comparison with AI analysis data, color-coded best/worst highlighting, property selector, and map "Compare selected" integration
---

# Comparison Enhance

## What This Builds

A fully usable property comparison page: a property selector that lets users add/remove properties (up to 5) by ID or address search, a side-by-side Card grid showing all four AI analysis products (RoofIQ, SolarFit, DrivewayPro, PermitScope) with green/red highlighting for best/worst numeric values across the compared set, a backend update to include analysis sub-objects in the comparison response, and a "Compare selected" button on the map's property info panel that pushes the property ID into the comparison page.

## Current State

- `frontend/app/(dashboard)/comparison/page.tsx` — `propertyIds` is initialized to `[]` and never changes. The page shows "Select properties to compare" permanently. The existing data rendering (lines 59-131) references `property.roofiq.score` which does not match the `RoofIQData` type (no `score` field — it has `condition`, `age_years`, etc.). The comparison matrix reads `data.comparison_matrix.roof_scores` — verify this matches the backend response.
- `backend/app/api/v1/comparison.py` — read before starting; confirm what is returned in `properties[]` and `comparison_matrix`. Determine if RoofIQ/SolarFit sub-objects are included or just scalar scores.
- `backend/app/schemas/comparison.py` — read before starting; the `ComparisonResponse` schema determines what the frontend can use.
- `frontend/types/property.ts` — `RoofIQData`, `SolarFitData`, `DrivewayProData`, `PermitScopeData` all fully typed — use these exact field names, not invented ones like `roofiq.score`.
- `frontend/components/map/property-info-panel.tsx` — read before starting; this is where "Compare" CTA should be added.
- `frontend/lib/api/comparison.ts` — `compareProperties(ids)` function; read to confirm request/response contract.

## Implementation Steps

### Backend

1. **Read `backend/app/api/v1/comparison.py` and `backend/app/schemas/comparison.py`** to understand the current response shape.

2. **Ensure AI analysis data is included** — the comparison endpoint should eager-load `roofiq`, `solarfit`, `drivewaypro`, and `permitscope` relationships on each `Property`. If the current query uses `select(Property)` without joins, add `selectinload` or `joinedload` for each analysis relationship. Confirm the model structure in `backend/app/models/property.py` — the relationships may be via foreign key to separate analysis tables.

3. **Update `ComparisonResponse`** schema if needed to include the full analysis sub-objects, not just scalar scores.

4. **Add `comparison_matrix` fields** for the new data: `driveway_conditions`, `permitscope_scores`, alongside the existing `roof_scores` and `solar_scores`. Each entry: `{ property_id: str, value: number | str | None }`.

### Frontend

5. **Fix the field reference bug** — `property.roofiq.score` does not exist. Replace with correct fields from `RoofIQData`:
   - RoofIQ: display `condition` (string), `age_years`, `cost_low`/`cost_high` range.
   - SolarFit: display `score` (this one exists on `SolarFitData`), `roi_years`, `annual_savings`.
   - DrivewayPro: display `condition`, `cracking_severity`.
   - PermitScope: display `construction_activity_score`, `total_permits`, `last_permit_date`.

6. **Add property selector** — above the comparison grid, render a search/add interface:
   - An Input field where the user types a property address or ID.
   - Call `GET /api/v1/properties/search` with `{ limit: 5 }` and the typed query (debounced 300ms) to get candidate properties.
   - Show a dropdown list of results; clicking one adds the `property.id` to `propertyIds` state.
   - Each selected property shows a dismissal badge in a horizontal strip above the grid with an "x" to remove it.
   - Cap at 5 properties; disable the input and show "Maximum 5 properties" when the cap is reached.
   - Persist `propertyIds` in URL search params (`?ids=id1,id2,id3`) so the comparison survives page refresh and can be linked. Use `useSearchParams` and `useRouter` from `next/navigation`.

7. **Color-coded best/worst highlighting** — for each numeric metric across all compared properties, compute the min and max value. Apply:
   - Best value (highest for scores, lowest for cost/years): green background on the cell — `className="bg-green-50 dark:bg-green-950"` with `text-green-700 dark:text-green-300`.
   - Worst value (lowest for scores, highest for cost/years): red background — `className="bg-red-50 dark:bg-red-950"` with `text-red-700 dark:text-red-300`.
   - Middle values: default background.
   - Write a helper function `getRank(values: (number | null)[], value: number | null, higherIsBetter: boolean): 'best' | 'worst' | 'middle' | 'na'` that handles null/undefined gracefully.
   - Apply to: SolarFit `score`, SolarFit `roi_years` (lower is better), SolarFit `annual_savings`, RoofIQ `age_years` (lower is better), PermitScope `construction_activity_score`.

8. **"Compare" action on property info panel** — read `frontend/components/map/property-info-panel.tsx`. Add a "Compare" Button that:
   - Reads current `propertyIds` from URL params (`useSearchParams`).
   - Appends the current property's ID if not already present.
   - Calls `router.push('/comparison?ids=' + updatedIds.join(','))`.
   - If the current property is already in the comparison, show "Remove from comparison" instead.

9. **Layout update** — the comparison grid currently uses `md:grid-cols-2 lg:grid-cols-3`. Update to `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4` (max 4 visible per row, 5th wraps). Each card should have equal width — use `min-w-[240px]` with horizontal scroll on small screens.

## Key Files to Read First

- `frontend/app/(dashboard)/comparison/page.tsx` — current comparison page with field reference bugs
- `backend/app/api/v1/comparison.py` — response shape, what analysis data is currently returned
- `backend/app/schemas/comparison.py` — `ComparisonResponse` schema definition
- `backend/app/models/property.py` — ORM relationships for roofiq/solarfit/drivewaypro/permitscope
- `frontend/types/property.ts` — correct field names on all four analysis types (lines 32-96)
- `frontend/lib/api/comparison.ts` — `compareProperties` function signature
- `frontend/components/map/property-info-panel.tsx` — where to add the "Compare" CTA

## Acceptance Criteria

- [ ] `POST /api/v1/comparison/` returns full `roofiq`, `solarfit`, `drivewaypro`, `permitscope` sub-objects (not just scalars) — verified with curl
- [ ] Comparison page: typing in the search input returns property suggestions from the API (not hardcoded)
- [ ] Adding and removing properties from the comparison via the selector updates the URL params
- [ ] Refreshing the page with `?ids=...` in the URL restores the same comparison
- [ ] Best numeric value in each metric row is highlighted green; worst is highlighted red
- [ ] No TypeScript errors around `roofiq.score` — all field references use correct `RoofIQData` field names
- [ ] Property info panel on the map has a "Compare" / "Remove from comparison" button that routes to `/comparison`
- [ ] Comparing 5 properties disables the property selector input
- [ ] `npm run build` passes with no TypeScript errors
