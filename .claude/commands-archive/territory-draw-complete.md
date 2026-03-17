---
name: territory-draw-complete
description: Complete territory drawing — wire MapLibre draw events, save GeoJSON to the backend, and run property count after save
---

# Territory Draw Complete

## What This Builds

A fully operational territory drawing flow: the user clicks a draw mode button (polygon, circle, rectangle), draws on the MapLibre map, sees a live preview, names and colors the territory, optionally marks it as an exclusion zone, saves it to the backend via `POST /api/v1/territories/`, then the app automatically runs `POST /api/v1/territories/{id}/properties` to count contained properties and updates the UI. The Zustand store's `drawMode` and `drawnTerritory` state drive the interaction between the controls component and the map component.

## Current State

- `frontend/components/territory/territory-draw-controls.tsx` — buttons render but clicking "Polygon" only sets local `drawMode` state and shows a toast. No actual map draw library is invoked. `drawnGeometry` is always null; the save dialog (`showSaveDialog`) is never set to `true`. Color is hardcoded as `#3B82F6`. No exclusion zone toggle.
- `frontend/components/territory/territory-list.tsx` — read this file before starting; it renders existing territories and may need updating to show exclusion zones with a dashed border.
- `frontend/components/map/maptelli-integrated-map.tsx` — read before starting; this is where MapLibre is instantiated. Draw events need to be wired here.
- `frontend/components/map/territory-manager.tsx` — read before starting; orchestrates territories on the map.
- `frontend/lib/stores/map-store.ts` — `drawMode`, `drawnTerritory`, `setDrawMode`, `setDrawnTerritory`, `clearDrawnTerritory` actions all exist.
- `frontend/lib/hooks/use-territories.ts` — `useCreateTerritory` already exists and calls `POST /api/v1/territories/`.
- `frontend/types/territory.ts` — `Territory`, `TerritoryCreate`, `TerritoryType` fully typed.
- `@mapbox/mapbox-gl-draw` is likely not installed — check `frontend/package.json` first.

## Implementation Steps

1. **Audit dependencies** — read `frontend/package.json`. If `@mapbox/mapbox-gl-draw` is absent, install it: `npm install @mapbox/mapbox-gl-draw`. Note: MapLibre GL JS 5.x has compatibility with mapbox-gl-draw v1.4+. Also install `@types/mapbox__mapbox-gl-draw` for TypeScript types. If mapbox-gl-draw has breaking compatibility issues with MapLibre 5, implement custom draw mode using MapLibre mouse event listeners instead (see step 3b).

2. **Read `frontend/components/map/maptelli-integrated-map.tsx`** to understand the MapLibre map ref pattern — identify how the map instance is accessed (likely a `useRef<maplibregl.Map>` or via `react-map-gl`'s `useMap()`).

3a. **MapLibre draw integration (preferred — mapbox-gl-draw compatible)**
   - In `maptelli-integrated-map.tsx`: import `MapboxDraw` and add it as a `map.addControl(draw)` in the map `onLoad` callback.
   - Listen to `map.on('draw.create', ...)` — when a feature is created, extract its GeoJSON `Polygon` geometry and call `useMapStore.getState().setDrawnTerritory(geometry)`.
   - Listen to `map.on('draw.update', ...)` — update `drawnTerritory` if the user edits the shape.
   - Sync `drawMode` from the Zustand store to `draw.changeMode(...)` using a `useEffect` that watches `useMapStore(s => s.drawMode)`.

3b. **Custom draw fallback (if mapbox-gl-draw is incompatible)**
   - Implement rectangle mode manually: on `mousedown` capture start lat/lng, on `mouseup` build a bounding-box `GeoJSON.Polygon` with five coordinates (close the ring) and call `setDrawnTerritory`.
   - For polygon: collect click points, double-click to close. Show a live preview layer using a MapLibre `GeoJSONSource` that updates on every mousemove.
   - For circle: capture center on click, use `mouseup` distance to compute radius in meters, convert to a 64-point polygon approximation (loop `i = 0..63`, `angle = (i/64) * 2π`, use turf.js `destination` or hand-roll the haversine offset).

4. **Update `territory-draw-controls.tsx`**:
   - Replace local `drawMode` state with `const { drawMode, setDrawMode, drawnTerritory, clearDrawnTerritory } = useMapStore()`.
   - When `drawnTerritory` becomes non-null (watch with `useEffect`), automatically set `showSaveDialog(true)`.
   - Add a color picker input (`<input type="color">`) initialized to `#3B82F6`. Store color in local state; pass it to `createMutation`.
   - Add an exclusion zone Switch (import from `@/components/ui/switch`). Store `isExclusion` in local state; pass it to `createMutation` as `is_exclusion`.
   - In `handleSaveTerritory`: pass `color` and `is_exclusion` to `createMutation.mutateAsync({..., color: selectedColor, is_exclusion: isExclusion})`.
   - After successful create: call `triggerPropertyCount(newTerritory.id)` (see step 5). Then call `clearDrawnTerritory()` to exit draw mode.

5. **Post-save property count** — after `createMutation.mutateAsync` resolves, call `POST /api/v1/territories/{id}/properties` using the existing API function in `frontend/lib/api/territories.ts` (read that file first to confirm the function signature). Show a loading toast "Counting properties..." then update to "Found X properties in territory" on success.

6. **Update `territory-list.tsx`** — exclusion zone territories should render with a distinct visual treatment. Add a conditional CSS class: `is_exclusion ? 'border-dashed border-red-500' : ''` on the territory color swatch.

7. **GeoJSON to backend** — the backend `POST /api/v1/territories/` accepts `geometry` as a GeoJSON `Polygon` directly (SQLAlchemy uses GeoAlchemy2 `from_shape` to convert to PostGIS WKT). Confirm by reading `backend/app/schemas/territory.py` — if the schema expects WKT string instead of GeoJSON, use `import { stringify } from 'wkt'` or install `wellknown` npm package to convert before sending.

## Key Files to Read First

- `frontend/components/territory/territory-draw-controls.tsx` — current state of controls
- `frontend/components/map/maptelli-integrated-map.tsx` — where the MapLibre map instance lives
- `frontend/components/territory/territory-manager.tsx` — how territories are rendered on the map
- `frontend/lib/stores/map-store.ts` — `drawMode`, `drawnTerritory` state and actions (lines 17-34)
- `frontend/lib/hooks/use-territories.ts` — `useCreateTerritory` mutation signature
- `frontend/lib/api/territories.ts` — API functions, confirm property count endpoint name
- `frontend/types/territory.ts` — `TerritoryCreate` shape (lines 26-36)
- `backend/app/schemas/territory.py` — confirm whether geometry is accepted as GeoJSON or WKT

## Acceptance Criteria

- [ ] Clicking "Polygon" button activates draw mode on the map — cursor changes and the user can place vertices
- [ ] Clicking "Rectangle" activates bounding-box draw mode — drag to draw
- [ ] Clicking "Circle" activates circle draw mode — click center, drag for radius
- [ ] After completing a shape, the save dialog automatically appears with the drawn geometry
- [ ] Color picker defaults to `#3B82F6` and the user can change it before saving
- [ ] Exclusion zone Switch is present; toggling it stores `is_exclusion: true` in the create payload
- [ ] Clicking "Cancel Drawing" exits draw mode and clears any in-progress shape from the map
- [ ] Successful save: territory appears in the territory list with correct color
- [ ] After save: property count is fetched and displayed (e.g., "42 properties")
- [ ] Exclusion zone territories render with a dashed red border in the territory list
- [ ] `npm run build` passes with no TypeScript errors
