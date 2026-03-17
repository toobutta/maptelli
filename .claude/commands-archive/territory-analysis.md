---
name: territory-analysis
description: Analyze territory coverage, suggest boundaries, calculate drive-time polygons, or evaluate service areas using Mapbox MCP isochrone and PostGIS
---

# Territory Analysis Skill

Use this skill when asked to analyze territory coverage, suggest boundaries, calculate drive-time polygons, or evaluate service areas for Maptelli users.

## When to use

Invoke this skill for tasks like:
- Generating isochrone (drive-time) polygons for a territory center point
- Calculating how many properties fall within a proposed boundary
- Detecting gaps or overlaps between existing territories
- Suggesting optimal territory boundaries for a given property count or area
- Computing territory area, perimeter, and compactness metrics
- Comparing coverage of two or more territory configurations

## MCP servers used

- **mapbox** — isochrone generation, geocoding, buffer creation, direction-based analysis
- **postgres** — PostGIS spatial queries against live property and territory data

---

## Workflow

### Step 1: Geocode the center point (if given as an address)

Use the `mapbox` MCP geocoding tool to convert an address or place name to coordinates.

```
mapbox: geocode "123 Main St, Austin TX"
→ returns { lng: -97.7431, lat: 30.2672 }
```

### Step 2: Generate drive-time isochrone

Use the `mapbox` MCP isochrone tool to produce a reachable-area polygon.

Parameters to use:
- `profile`: `driving` (default), `walking`, or `cycling`
- `contours_minutes`: array of travel times, e.g. `[10, 20, 30]`
- `coordinates`: `[lng, lat]` from Step 1

```
mapbox: isochrone
  coordinates: [-97.7431, 30.2672]
  profile: driving
  contours_minutes: [15, 30]
```

This returns GeoJSON `FeatureCollection` with one polygon per contour. The outermost polygon is the proposed territory boundary.

### Step 3: Count properties inside the isochrone

Take the GeoJSON polygon from Step 2 and pass it to a PostGIS query via the `postgres` MCP:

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

### Step 4: Compare with existing territories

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

### Step 5: Buffer analysis (proximity zone)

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

### Step 6: Area and compactness metrics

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

### Step 7: Present recommendations

Summarize findings as:
1. **Proposed boundary** — GeoJSON polygon ready to POST to `PUT /api/v1/territories/{id}` or `POST /api/v1/territories`
2. **Coverage metrics** — property count, avg value, residential/commercial split
3. **Overlap warnings** — list any conflicting territories with overlap percentage
4. **Alternative configurations** — if overlap >20%, suggest reduced contour time (e.g. 15 min instead of 30 min)

---

## Territory API integration

To save a territory from analysis results, use the backend endpoint:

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

---

## Key constraints

- Mapbox Isochrone API supports a maximum of 4 contour values per request
- Isochrone polygons are in GeoJSON, SRID 4326 — compatible directly with PostGIS `ST_GeomFromGeoJSON`
- Drive-time polygons reflect road network conditions at the time of request; note this in any report
- For territory suggestions across many users, batch PostGIS queries rather than calling the Mapbox API per territory
