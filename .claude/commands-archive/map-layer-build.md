---
name: map-layer-build
description: Build and manage MapLibre/Deck.gl map layers for Maptelli AI product data overlays
---

# Map Layer Build

## Purpose
Implements and manages all map overlay layers for Maptelli AI product data: RoofIQ condition markers, SolarFit score heatmaps, StormShield risk zones, PermitScope activity circles, and LotWatch opportunity extrusions. Handles layer toggling, clustering, and conditional styling using MapLibre expressions and Deck.gl.

## Trigger Conditions
- User asks to add, modify, or debug a map layer for any AI product
- A new AI product overlay needs to be introduced
- Layer toggle controls in `layer-controls.tsx` need updating
- Property markers are not clustering or rendering correctly at a given zoom level
- Map performance degrades with large property datasets

## Step-by-Step Execution

### 1. Read existing layer orchestration and controls
Read `frontend/components/map/maptelli-integrated-map.tsx` and `frontend/components/map/layer-controls.tsx` to understand the current layer structure and toggle state before making any changes.

### 2. Read the map store and type definitions
Read `frontend/lib/stores/map-store.ts` for layer visibility state, and `frontend/types/property.ts` for the Property, RoofIQAnalysis, and SolarFitAnalysis type shapes.

### 3. Determine which layer type to implement

**RoofIQ — circle layer on property markers, colored by condition enum**
```ts
// MapLibre expression: color by condition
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

**SolarFit — fill layer, opacity mapped to score 0–100**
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

**StormShield — FEMA flood zones (fill) + storm event heatmap**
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

// Storm events — use Deck.gl HeatmapLayer (see step 4)
```

**PermitScope — circle layer, radius by activity_score**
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

**LotWatch — fill-extrusion, height by opportunity_score**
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

### 4. Implement Deck.gl HeatmapLayer for dense property data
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

### 5. Implement marker clustering
In the GeoJSON source for properties, enable clustering for zoom < 12:
```ts
map.addSource('properties', {
  type: 'geojson',
  data: propertiesGeoJSON,
  cluster: true,
  clusterMaxZoom: 11,          // clusters disappear at zoom >= 12
  clusterRadius: 50
});

// Cluster circle layer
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

// Cluster label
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

// Unclustered individual points (zoom >= 12)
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

### 6. Wire layer visibility toggles into layer-controls.tsx
Each toggle button calls `map.setLayoutProperty(layerId, 'visibility', visible ? 'visible' : 'none')` and updates the Zustand map store:
```ts
const { layerVisibility, setLayerVisibility } = useMapStore();

function toggleLayer(layerId: string) {
  const next = !layerVisibility[layerId];
  setLayerVisibility(layerId, next);
  map.setLayoutProperty(layerId, 'visibility', next ? 'visible' : 'none');
}
```

### 7. Verify layer ordering
Layers are added in this order so overlays stack correctly: base tiles → flood zones → lot extrusions → solarfit fill → cluster circles → individual circles → roofiq circles → permitscope circles → heatmap (Deck.gl, always on top).

## Files Involved

**READ**
- `frontend/components/map/maptelli-integrated-map.tsx`
- `frontend/components/map/layer-controls.tsx`
- `frontend/lib/stores/map-store.ts`
- `frontend/types/property.ts`
- `frontend/types/territory.ts`

**MODIFY**
- `frontend/components/map/maptelli-integrated-map.tsx` — add layer definitions and Deck.gl overlay
- `frontend/components/map/layer-controls.tsx` — add toggle buttons per AI product layer
- `frontend/lib/stores/map-store.ts` — extend `layerVisibility` state keys if missing

## Expected Output
- Each AI product overlay is visible on the map when toggled on via `layer-controls.tsx`
- Markers cluster into grouped circles at zoom < 12 and expand to individual pins at zoom >= 12
- RoofIQ markers show green/yellow/orange/red colors matching the condition enum
- SolarFit fill intensity correlates with score (0 = pale green, 100 = dark green)
- StormShield flood zones render in FEMA blue; storm heatmap overlays in red-orange gradient
- PermitScope circles scale by activity_score; LotWatch parcels extrude by opportunity_score
- Console has no MapLibre style errors; no Deck.gl layer warnings in dev

## Common Issues & Fixes

**"Source does not exist" error on addLayer**
The source must be added before any layers that reference it. Wrap layer additions in the `map.on('load', ...)` callback or check `map.getSource(id)` before calling `addLayer`.

**Clusters not disappearing at zoom 12**
`clusterMaxZoom` controls the highest zoom at which clustering is active. Set it to `11` (clusters active at 0–11, individual points shown at 12+). Confirm the `filter: ['!', ['has', 'point_count']]` layer is present for unclustered points.

**MapLibre expression type errors in TypeScript**
Cast expressions as `maplibregl.ExpressionSpecification` or use `as const` on the array. The `@types/maplibre-gl` package must match the installed MapLibre version (5.11.x).

**Deck.gl HeatmapLayer not visible**
Ensure `DeckGL` is placed as a child of the `Map` component from `react-map-gl` and the `controller` prop is `false` to avoid double-handling pointer events.

**Layer toggling resets on map style change**
If the base style is reloaded, all layers are removed. Re-add layers in the `map.on('styledata', ...)` event and re-apply visibility from the Zustand store after each style load.

**Fill-extrusion not visible**
`fill-extrusion` requires a polygon source, not a point source. Confirm `properties-polygons` source contains valid GeoJSON Polygon features with `geometry.type === 'Polygon'`.
