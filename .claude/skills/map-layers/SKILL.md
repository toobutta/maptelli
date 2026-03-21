---
Error: Error reading file: ENOENT: no such file or directory, access 'C:\Users\Andrew\DEVELLO\maptelli\.claude\skills\next-patterns\SKILL.md'
name: map-layers
description: Build and manage MapLibre GL + Deck.gl map layers, territory drawing, and spatial analysis for all Maptelli AI product overlays
allowed-tools: Read, Write, Edit, Bash, Glob, Grep, WebSearch, WebFetch
model: inherit
---

# Map Layers Skill

Build and manage MapLibre GL + Deck.gl map layers, territory drawing, territory analysis, and spatial queries for all Maptelli AI product overlays.

## Scope

$ARGUMENTS

If a section number is provided (e.g., `/map-layers 6`), execute only that section. If no scope is given, read the trigger conditions and execute the relevant sections.

## Prerequisite Check

Before making any changes, verify the map component exists:

```bash
ls frontend/components/map/maptelli-integrated-map.tsx
```

If the file does not exist, stop and report: "Map component not found at `frontend/components/map/maptelli-integrated-map.tsx`. Run the frontend scaffold first."

## Trigger Conditions

- User asks to add, modify, or debug a map layer for any AI product
- A new AI product overlay needs to be introduced
- Layer toggle controls in `layer-controls.tsx` need updating
- Property markers are not clustering or rendering correctly at a given zoom level
- Map performance degrades with large property datasets
- User asks to complete or fix territory drawing flow
- User asks to analyze territory coverage, suggest boundaries, or calculate drive-time polygons

## Files to Read First

Before making any changes, read these files to understand current state:

- `frontend/components/map/maptelli-integrated-map.tsx` — MapLibre map instance and layer definitions
- `frontend/components/map/layer-controls.tsx` — layer toggle UI
- `frontend/lib/stores/map-store.ts` — layer visibility state, `drawMode`, `drawnTerritory` actions
- `frontend/types/property.ts` — Property, RoofIQAnalysis, SolarFitAnalysis type shapes
- `frontend/types/territory.ts` — Territory, TerritoryCreate, TerritoryType types
- `frontend/components/territory/territory-draw-controls.tsx` — draw mode buttons and save dialog
- `frontend/components/territory/territory-list.tsx` — existing territory list rendering
- `frontend/components/map/territory-manager.tsx` — territory rendering on the map
- `frontend/lib/hooks/use-territories.ts` — `useCreateTerritory` mutation
- `frontend/lib/api/territories.ts` — API functions, property count endpoint
- `backend/app/schemas/territory.py` — confirm geometry format (GeoJSON vs WKT)

---

## Section 1: Layer Catalog — MapLibre Expressions per AI Product

Each AI product has a dedicated MapLibre layer with data-driven styling via expressions.

### RoofIQ — Circle layer colored by condition enum

```ts
const roofiqConditionColor: maplibregl.ExpressionSpecification = [
  'match',
  ['get', 'roofiq_condition'],
  'excellent', '#22c55e',
  'good',      '#eab308',
  'fair',      '#f97316',
  'poor',      '#ef4444',
  /* default */ '#6b7280'
];

map.addLayer({
  id: 'roofiq-circles',
  type: 'circle',
  source: 'properties',
  filter: ['!=', ['get', 'roofiq_condition'], null],
  paint: {
    'circle-color': roofiqConditionColor,
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 4, 16, 10],
    'circle-stroke-color': '#ffffff',
    'circle-stroke-width': 1.5,
    'circle-opacity': 0.9
  }
});
```

### SolarFit — Fill layer, opacity mapped to score 0–100

```ts
map.addLayer({
  id: 'solarfit-fill',
  type: 'fill',
  source: 'properties-polygons',
  paint: {
    'fill-color': [
      'interpolate', ['linear'], ['get', 'solarfit_score'],
      0,   '#dcfce7',
      50,  '#4ade80',
      100, '#15803d'
    ],
    'fill-opacity': [
      'interpolate', ['linear'], ['get', 'solarfit_score'],
      0, 0.1,
      100, 0.75
    ]
  }
});
```

### StormShield — FEMA flood zones (fill) + storm event heatmap

```ts
// Flood zone fill
map.addLayer({
  id: 'stormshield-flood-zones',
  type: 'fill',
  source: 'fema-flood-zones',
  paint: {
    'fill-color': '#1d4ed8',   // FEMA blue
    'fill-opacity': 0.25,
    'fill-outline-color': '#1e40af'
  }
});

// Storm events — use Deck.gl HeatmapLayer (see Section 2)
```

### PermitScope — Circle layer, radius by activity_score

```ts
map.addLayer({
  id: 'permitscope-circles',
  type: 'circle',
  source: 'properties',
  paint: {
    'circle-radius': [
      'interpolate', ['linear'], ['get', 'permit_activity_score'],
      0, 3,
      100, 18
    ],
    'circle-color': '#8b5cf6',
    'circle-opacity': 0.7
  }
});
```

### LotWatch — Fill-extrusion, height by opportunity_score

```ts
map.addLayer({
  id: 'lotwatch-extrusion',
  type: 'fill-extrusion',
  source: 'properties-polygons',
  paint: {
    'fill-extrusion-color': [
      'interpolate', ['linear'], ['get', 'opportunity_score'],
      0, '#fef9c3',
      100, '#ca8a04'
    ],
    'fill-extrusion-height': [
      'interpolate', ['linear'], ['get', 'opportunity_score'],
      0, 0,
      100, 200
    ],
    'fill-extrusion-opacity': 0.8
  }
});
```

---

## Section 2: Deck.gl HeatmapLayer for Dense Datasets

In `maptelli-integrated-map.tsx`, compose a `DeckGL` overlay on top of the MapLibre base map for storm events and high-density property heatmaps:

```ts
import { DeckGL } from '@deck.gl/react';
import { HeatmapLayer } from '@deck.gl/aggregation-layers';

const heatmapLayer = new HeatmapLayer({
  id: 'storm-heatmap',
  data: stormEvents,           // { position: [lng, lat], weight: number }[]
  getPosition: d => d.position,
  getWeight: d => d.weight,
  radiusPixels: 40,
  intensity: 1,
  threshold: 0.03,
  colorRange: [
    [254, 240, 217],
    [253, 204, 138],
    [252, 141, 89],
    [227, 74, 51],
    [179, 0, 0]
  ]
});
```

Place `DeckGL` as a child of the `Map` component from `react-map-gl` with `controller={false}` to avoid double-handling pointer events.

---

## Section 3: Clustering Configuration

In the GeoJSON source for properties, enable clustering for zoom < 12:

```ts
map.addSource('properties', {
  type: 'geojson',
  data: propertiesGeoJSON,
  cluster: true,
  clusterMaxZoom: 11,          // clusters disappear at zoom >= 12
  clusterRadius: 50
});
```

### Cluster circle layer

```ts
map.addLayer({
  id: 'clusters',
  type: 'circle',
  source: 'properties',
  filter: ['has', 'point_count'],
  paint: {
    'circle-color': ['step', ['get', 'point_count'],
      '#4ade80', 10,
      '#22c55e', 50,
      '#15803d'
    ],
    'circle-radius': ['step', ['get', 'point_count'],
      16, 10, 24, 50, 32
    ]
  }
});
```

### Cluster count label

```ts
map.addLayer({
  id: 'cluster-count',
  type: 'symbol',
  source: 'properties',
  filter: ['has', 'point_count'],
  layout: {
    'text-field': '{point_count_abbreviated}',
    'text-size': 12,
    'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Bold']
  },
  paint: { 'text-color': '#ffffff' }
});
```

### Unclustered individual points (zoom >= 12)

```ts
map.addLayer({
  id: 'unclustered-points',
  type: 'circle',
  source: 'properties',
  filter: ['!', ['has', 'point_count']],
  paint: {
    'circle-color': '#22c55e',
    'circle-radius': 6,
    'circle-stroke-width': 1,
    'circle-stroke-color': '#fff'
  }
});
```

---

## Section 4: Layer Controls + Zustand Visibility Toggle Wiring

Each toggle button in `layer-controls.tsx` calls `map.setLayoutProperty` and updates the Zustand map store:

```ts
const { layerVisibility, setLayerVisibility } = useMapStore();

function toggleLayer(layerId: string) {
  const next = !layerVisibility[layerId];
  setLayerVisibility(layerId, next);
  map.setLayoutProperty(layerId, 'visibility', next ? 'visible' : 'none');
}
```

When adding a new AI product layer:
1. Add a toggle button in `layer-controls.tsx` for the new layer ID
2. Extend `layerVisibility` state keys in `map-store.ts` if missing
3. Ensure the default visibility matches the initial `layout.visibility` set in `addLayer`

---

## Section 5: Layer Ordering Rules

Layers are added in this order so overlays stack correctly (bottom to top):

1. Base tiles
2. Flood zones (`stormshield-flood-zones`)
3. Lot extrusions (`lotwatch-extrusion`)
4. SolarFit fill (`solarfit-fill`)
5. Cluster circles (`clusters`)
6. Individual circles (`unclustered-points`)
7. RoofIQ circles (`roofiq-circles`)
8. PermitScope circles (`permitscope-circles`)
9. Heatmap (Deck.gl — always on top)

Always add layers in this order in `maptelli-integrated-map.tsx`. If inserting a new layer, use `map.addLayer(layerDef, beforeLayerId)` to place it at the correct position in the stack.

---

## Section 6: Territory Drawing — Draw Events, GeoJSON, Backend Save, Property Count

### Current State

- `territory-draw-controls.tsx` — buttons render but clicking "Polygon" only sets local `drawMode` state and shows a toast. No actual map draw library is invoked. `drawnGeometry` is always null; the save dialog (`showSaveDialog`) is never set to `true`. Color is hardcoded as `#3B82F6`. No exclusion zone toggle.
- `map-store.ts` — `drawMode`, `drawnTerritory`, `setDrawMode`, `setDrawnTerritory`, `clearDrawnTerritory` actions all exist.
- `use-territories.ts` — `useCreateTerritory` already exists and calls `POST /api/v1/territories/`.
- `@mapbox/mapbox-gl-draw` is likely not installed — check `frontend/package.json` first.

### Implementation Steps

#### 1. Audit dependencies

Read `frontend/package.json`. If `@mapbox/mapbox-gl-draw` is absent, install it:

```bash
npm install @mapbox/mapbox-gl-draw
```

MapLibre GL JS 5.x has compatibility with mapbox-gl-draw v1.4+. Also install `@types/mapbox__mapbox-gl-draw` for TypeScript types. If mapbox-gl-draw has breaking compatibility issues with MapLibre 5, implement custom draw mode using MapLibre mouse event listeners instead (see step 3b below).

#### 2. Identify map ref pattern

Read `maptelli-integrated-map.tsx` to understand how the map instance is accessed (likely `useRef<maplibregl.Map>` or `react-map-gl`'s `useMap()`).

#### 3a. MapLibre Draw integration (preferred — mapbox-gl-draw compatible)

- In `maptelli-integrated-map.tsx`: import `MapboxDraw` and add it as `map.addControl(draw)` in the map `onLoad` callback.
- Listen to `map.on('draw.create', ...)` — when a feature is created, extract its GeoJSON `Polygon` geometry and call `useMapStore.getState().setDrawnTerritory(geometry)`.
- Listen to `map.on('draw.update', ...)` — update `drawnTerritory` if the user edits the shape.
- Sync `drawMode` from the Zustand store to `draw.changeMode(...)` using a `useEffect` that watches `useMapStore(s => s.drawMode)`.

#### 3b. Custom draw fallback (if mapbox-gl-draw is incompatible)

- **Rectangle mode**: on `mousedown` capture start lat/lng, on `mouseup` build a bounding-box `GeoJSON.Polygon` with five coordinates (close the ring) and call `setDrawnTerritory`.
- **Polygon mode**: collect click points, double-click to close. Show a live preview layer using a MapLibre `GeoJSONSource` that updates on every mousemove.
- **Circle mode**: capture center on click, use `mouseup` distance to compute radius in meters, convert to a 64-point polygon approximation (loop `i = 0..63`, `angle = (i/64) * 2π`, use turf.js `destination` or hand-roll the haversine offset).

#### 4. Update `territory-draw-controls.tsx`

- Replace local `drawMode` state with `const { drawMode, setDrawMode, drawnTerritory, clearDrawnTerritory } = useMapStore()`.
- When `drawnTerritory` becomes non-null (watch with `useEffect`), automatically set `showSaveDialog(true)`.
- Add a color picker input (`<input type="color">`) initialized to `#3B82F6`. Store color in local state; pass it to `createMutation`.
- Add an exclusion zone Switch (import from `@/components/ui/switch`). Store `isExclusion` in local state; pass it to `createMutation` as `is_exclusion`.
- In `handleSaveTerritory`: pass `color` and `is_exclusion` to `createMutation.mutateAsync({..., color: selectedColor, is_exclusion: isExclusion})`.
- After successful create: call `triggerPropertyCount(newTerritory.id)` (see step 5). Then call `clearDrawnTerritory()` to exit draw mode.

#### 5. Post-save property count

After `createMutation.mutateAsync` resolves, call `POST /api/v1/territories/{id}/properties` using the existing API function in `frontend/lib/api/territories.ts` (read that file first to confirm the function signature). Show a loading toast "Counting properties..." then update to "Found X properties in territory" on success.

#### 6. Update `territory-list.tsx`

Exclusion zone territories should render with a distinct visual treatment. Add a conditional CSS class: `is_exclusion ? 'border-dashed border-red-500' : ''` on the territory color swatch.

#### 7. GeoJSON to backend

The backend `POST /api/v1/territories/` accepts `geometry` as a GeoJSON `Polygon` directly (SQLAlchemy uses GeoAlchemy2 `from_shape` to convert to PostGIS WKT). Confirm by reading `backend/app/schemas/territory.py` — if the schema expects WKT string instead of GeoJSON, use `import { stringify } from 'wkt'` or install `wellknown` npm package to convert before sending.

### Acceptance Criteria (Territory Drawing)

- Clicking "Polygon" button activates draw mode on the map — cursor changes and the user can place vertices
- Clicking "Rectangle" activates bounding-box draw mode — drag to draw
- Clicking "Circle" activates circle draw mode — click center, drag for radius
- After completing a shape, the save dialog automatically appears with the drawn geometry
- Color picker defaults to `#3B82F6` and the user can change it before saving
- Exclusion zone Switch is present; toggling it stores `is_exclusion: true` in the create payload
- Clicking "Cancel Drawing" exits draw mode and clears any in-progress shape from the map
- Successful save: territory appears in the territory list with correct color
- After save: property count is fetched and displayed (e.g., "42 properties")
- Exclusion zone territories render with a dashed red border in the territory list
- `npm run build` passes with no TypeScript errors

---

## Section 7: Territory Analysis — Coverage, Boundary Suggestions, Drive-Time Polygons

### When to use

- Generating isochrone (drive-time) polygons for a territory center point
- Calculating how many properties fall within a proposed boundary
- Detecting gaps or overlaps between existing territories
- Suggesting optimal territory boundaries for a given property count or area
- Computing territory area, perimeter, and compactness metrics
- Comparing coverage of two or more territory configurations

### MCP servers used

- **mapbox** — isochrone generation, geocoding, buffer creation, direction-based analysis
- **postgres** — PostGIS spatial queries against live property and territory data

### Workflow

#### Step 1: Geocode the center point (if given as an address)

Use the `mapbox` MCP geocoding tool to convert an address or place name to coordinates.

```
mapbox: geocode "123 Main St, Austin TX"
-> returns { lng: -97.7431, lat: 30.2672 }
```

#### Step 2: Generate drive-time isochrone

Use the `mapbox` MCP isochrone tool to produce a reachable-area polygon.

Parameters:
- `profile`: `driving` (default), `walking`, or `cycling`
- `contours_minutes`: array of travel times, e.g. `[10, 20, 30]`
- `coordinates`: `[lng, lat]` from Step 1

```
mapbox: isochrone
  coordinates: [-97.7431, 30.2672]
  profile: driving
  contours_minutes: [15, 30]
```

Returns GeoJSON `FeatureCollection` with one polygon per contour. The outermost polygon is the proposed territory boundary.

#### Step 3: Count properties inside the isochrone

Pass the GeoJSON polygon to a PostGIS query via the `postgres` MCP:

```sql
SELECT COUNT(*) AS property_count,
       AVG(estimated_value) AS avg_value,
       SUM(CASE WHEN property_type = 'residential' THEN 1 ELSE 0 END) AS residential_count
FROM properties
WHERE ST_Within(
    location,
    ST_GeomFromGeoJSON(:isochrone_polygon_geojson)
)
  AND is_active = true;
```

#### Step 4: Compare with existing territories

Check for overlap with territories already owned by the user:

```sql
SELECT t.id, t.name,
       ST_Area(
           ST_Intersection(t.boundary::geography,
                           ST_GeomFromGeoJSON(:proposed_geojson)::geography)
       ) AS overlap_sqm,
       ST_Area(ST_GeomFromGeoJSON(:proposed_geojson)::geography) AS proposed_sqm
FROM territories t
WHERE t.user_id = :user_id
  AND ST_Intersects(t.boundary, ST_GeomFromGeoJSON(:proposed_geojson));
```

Report overlap percentage: `(overlap_sqm / proposed_sqm) * 100`.

#### Step 5: Buffer analysis (proximity zone)

For non-drive-time proximity zones (e.g. "1 mile radius"), use the `mapbox` buffer tool or generate directly in PostGIS:

```
mapbox: buffer
  geometry: { type: "Point", coordinates: [-97.7431, 30.2672] }
  distance: 1609   # meters (1 mile)
  units: meters
```

Or via PostGIS:

```sql
SELECT ST_AsGeoJSON(
    ST_Buffer(
        ST_SetSRID(ST_Point(:lng, :lat), 4326)::geography,
        :radius_meters
    )::geometry
) AS buffer_geojson;
```

#### Step 6: Area and compactness metrics

Compute territory quality metrics via PostGIS:

```sql
SELECT
    ST_Area(boundary::geography) / 1e6          AS area_km2,
    ST_Perimeter(boundary::geography) / 1000    AS perimeter_km,
    -- Polsby-Popper compactness (1.0 = perfect circle)
    (4 * PI() * ST_Area(boundary::geography)) /
        POWER(ST_Perimeter(boundary::geography), 2) AS compactness
FROM territories
WHERE id = :territory_id;
```

#### Step 7: Present recommendations

Summarize findings as:
1. **Proposed boundary** — GeoJSON polygon ready to POST to `PUT /api/v1/territories/{id}` or `POST /api/v1/territories`
2. **Coverage metrics** — property count, avg value, residential/commercial split
3. **Overlap warnings** — list any conflicting territories with overlap percentage
4. **Alternative configurations** — if overlap >20%, suggest reduced contour time (e.g. 15 min instead of 30 min)

### Territory API integration

To save a territory from analysis results:

```typescript
// POST /api/v1/territories
{
  name: "Austin Central - 30min Drive",
  boundary_type: "polygon",
  boundary: {
    type: "Feature",
    geometry: { /* GeoJSON from isochrone */ }
  },
  color: "#22c55e",
  group_id: null
}
```

The frontend territory store is at `frontend/lib/stores/map-store.ts` — call `addTerritory()` after API confirmation to update the map immediately.

### Key constraints

- Mapbox Isochrone API supports a maximum of 4 contour values per request
- Isochrone polygons are in GeoJSON, SRID 4326 — compatible directly with PostGIS `ST_GeomFromGeoJSON`
- Drive-time polygons reflect road network conditions at the time of request; note this in any report
- For territory suggestions across many users, batch PostGIS queries rather than calling the Mapbox API per territory

---

## Section 8: PMTiles — Vector Tile Sources

PMTiles is a single-file format for vector tiles that works without a tile server. Use for offline map data, property polygon overlays, or custom vector layers without a backend tile service.

### When to Use PMTiles

| Use Case | PMTiles | Traditional Tile URL |
|----------|---------|---------------------|
| Offline property polygons | ✅ | ❌ |
| Large custom vector datasets | ✅ | May need server |
| Basemap tiles | ❌ (use Mapbox/MapTiler) | ✅ |
| Dynamic data (frequent updates) | ❌ | ✅ |

### Installing pmtiles.js

```bash
npm install pmtiles
```

### Loading a PMTiles Archive

```typescript
import { PMTiles } from 'pmtiles'
import maplibregl from 'maplibre-gl'

const protocol = new pmtiles.Protocol()
maplibregl.addProtocol('pmtiles', protocol.tile)

const pmtiles = new PMTiles('/data/properties.pmtiles')

// Add as a source
map.addSource('properties-pmtiles', {
  type: 'vector',
  url: 'pmtiles:///data/properties.pmtiles',
  promoteId: 'id'  // Property ID for feature lookup
})

// Add a layer from PMTiles source
map.addLayer({
  id: 'properties-fill',
  type: 'fill',
  source: 'properties-pmtiles',
  'source-layer': 'properties',  // Layer name inside the PMTiles archive
  filter: ['==', '$type', 'Polygon'],
  paint: {
    'fill-color': '#22c55e',
    'fill-opacity': 0.5
  }
})
```

### PMTiles Header Inspection

```typescript
import { PMTiles } from 'pmtiles'

const pmtiles = new PMTiles('/path/to/file.pmtiles')
const header = await pmtiles.getHeader()
console.log({
  minZoom: header.minZoom,
  maxZoom: header.maxZoom,
  center: header.center,
  bounds: header.bounds  // [west, south, east, north]
})
```

### Turf.js + PMTiles for Spatial Analysis

```typescript
import * as turf from '@turf/turf'
import { PMTiles } from 'pmtiles'

async function analyzePropertiesInTerritory(pmtilesPath: string, territoryGeoJSON: GeoJSON) {
  const pmtiles = new PMTiles(pmtilesPath)
  const territory = turf.polygon(territoryGeoJSON.geometry.coordinates)
  const properties: Feature[] = []

  // Iterate through PMTiles at relevant zoom level
  const z = 14  // Adjust based on your data density
  const tiles = await pmtiles.getZxy(z, ...)

  for (const tile of tiles) {
    if (tile.data) {
      const source = new GeoJSON.FeatureCollection(tile.data)
      for (const feature of source.features) {
        if (turf.booleanIntersects(feature, territory)) {
          properties.push(feature)
        }
      }
    }
  }

  return {
    count: properties.length,
    avgValue: turf.mean(turf.featureCollection(properties), 'properties.estimated_value')
  }
}
```

### Key Constraints

- PMTiles files must be hosted/stored accessible to the browser (S3, local `/public`, etc.)
- Single PMTiles archive maximum recommended size: ~500MB for web performance
- Use `promoteId` for consistent feature IDs across tile zooms
- PMTiles protocol must be registered before creating the map instance

---

### "Source does not exist" error on addLayer

The source must be added before any layers that reference it. Wrap layer additions in the `map.on('load', ...)` callback or check `map.getSource(id)` before calling `addLayer`.

### Clusters not disappearing at zoom 12

`clusterMaxZoom` controls the highest zoom at which clustering is active. Set it to `11` (clusters active at 0-11, individual points shown at 12+). Confirm the `filter: ['!', ['has', 'point_count']]` layer is present for unclustered points.

### MapLibre expression type errors in TypeScript

Cast expressions as `maplibregl.ExpressionSpecification` or use `as const` on the array. The `@types/maplibre-gl` package must match the installed MapLibre version (5.11.x).

### Deck.gl HeatmapLayer not visible

Ensure `DeckGL` is placed as a child of the `Map` component from `react-map-gl` and the `controller` prop is `false` to avoid double-handling pointer events.

### Layer toggling resets on map style change

If the base style is reloaded, all layers are removed. Re-add layers in the `map.on('styledata', ...)` event and re-apply visibility from the Zustand store after each style load.

### Fill-extrusion not visible

`fill-extrusion` requires a polygon source, not a point source. Confirm `properties-polygons` source contains valid GeoJSON Polygon features with `geometry.type === 'Polygon'`.

---

## Rollback Guidance

If a new layer causes rendering issues or performance degradation:

```typescript
// Remove a layer and its source
map.removeLayer('roofiq-circles')
map.removeSource('properties')  // Only if no other layers use this source

// Revert layer visibility state in Zustand
useMapStore.getState().setLayerVisibility('roofiq-circles', false)
```

For territory drawing regressions: the draw controls only affect `drawnTerritory` state and do not modify existing territory data. Clearing `drawnTerritory` state is safe and has no backend effect.

```typescript
// Clear any in-progress drawn geometry
useMapStore.getState().clearDrawnTerritory()
```

If `npm run build` fails after map changes: TypeScript errors in MapLibre expressions are the most common cause. Cast expressions as `maplibregl.ExpressionSpecification`.
