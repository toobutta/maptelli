---
name: spatial-query
description: Write, run, or debug PostGIS spatial queries against the Maptelli database using the postgres MCP server
---

# Spatial Query Skill

Use this skill when asked to write, run, or debug PostGIS spatial queries against the Maptelli database.

## When to use

Invoke this skill for tasks like:
- Finding properties within a territory polygon
- Calculating distances between properties and points of interest
- Running coverage or overlap analysis on territory boundaries
- Aggregating property counts or metrics by geographic region
- Debugging slow spatial queries or missing spatial indexes

## Workflow

### 1. Inspect the schema

Use the `postgres` MCP server to understand the relevant tables before writing any query.

```
postgres: list tables, then describe: properties, territories, saved_searches
```

Key columns to check:
- `properties.location` — PostGIS `geometry(Point, 4326)`
- `territories.boundary` — PostGIS `geometry(Geometry, 4326)` (polygon/circle/rectangle)
- `properties.parcel_id`, `properties.address`, `properties.city`, `properties.state`, `properties.zip_code`

### 2. Write the spatial query

Use standard PostGIS functions. Reference patterns for this codebase:

**Properties within a territory (ST_Within):**
```sql
SELECT p.id, p.address, p.city, p.state, p.estimated_value
FROM properties p
JOIN territories t ON ST_Within(p.location, t.boundary)
WHERE t.id = :territory_id
  AND p.is_active = true;
```

**Properties within radius of a point (ST_DWithin — uses spatial index):**
```sql
SELECT p.id, p.address,
       ST_Distance(p.location::geography, ST_SetSRID(ST_Point(:lng, :lat), 4326)::geography) AS distance_meters
FROM properties p
WHERE ST_DWithin(
    p.location::geography,
    ST_SetSRID(ST_Point(:lng, :lat), 4326)::geography,
    :radius_meters
)
ORDER BY distance_meters;
```

**Overlapping territories:**
```sql
SELECT a.id AS territory_a, b.id AS territory_b,
       ST_Area(ST_Intersection(a.boundary::geography, b.boundary::geography)) AS overlap_sqm
FROM territories a
JOIN territories b ON a.id < b.id
WHERE ST_Intersects(a.boundary, b.boundary)
  AND a.user_id = :user_id;
```

**Property count aggregated by territory:**
```sql
SELECT t.id, t.name, COUNT(p.id) AS property_count,
       AVG(p.estimated_value) AS avg_value
FROM territories t
LEFT JOIN properties p ON ST_Within(p.location, t.boundary)
WHERE t.user_id = :user_id
GROUP BY t.id, t.name;
```

**Bounding box of a saved search result set:**
```sql
SELECT ST_AsGeoJSON(ST_Envelope(ST_Collect(location))) AS bbox
FROM properties
WHERE id = ANY(:property_ids);
```

### 3. Execute via postgres MCP

Run the query through the `postgres` MCP tool. Pass query parameters explicitly — never interpolate user values directly into SQL strings.

### 4. Check spatial indexes

If a query is slow, verify indexes exist:
```sql
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename IN ('properties', 'territories')
  AND indexdef ILIKE '%gist%';
```

Expected indexes (from `alembic_migration_indexes.sql`):
- `idx_properties_location` — GiST on `properties.location`
- `idx_territories_boundary` — GiST on `territories.boundary`

If missing, generate the migration SQL and present it for review before applying.

### 5. Translate to SQLAlchemy (async)

When the query is verified, translate it to the async SQLAlchemy pattern used in `backend/app/api/v1/`:

```python
from geoalchemy2.functions import ST_Within, ST_DWithin, ST_Distance
from sqlalchemy import select, func
from app.core.database import async_session

async def get_properties_in_territory(territory_id: int, db: AsyncSession):
    stmt = (
        select(Property)
        .join(Territory, ST_Within(Property.location, Territory.boundary))
        .where(Territory.id == territory_id, Property.is_active == True)
    )
    result = await db.execute(stmt)
    return result.scalars().all()
```

## PostGIS function reference

| Task | Function |
|------|----------|
| Point in polygon | `ST_Within(point, polygon)` |
| Any geometry overlap | `ST_Intersects(geom_a, geom_b)` |
| Distance-bounded search | `ST_DWithin(geom_a, geom_b, distance)` — uses index |
| Exact distance (meters) | `ST_Distance(geom_a::geography, geom_b::geography)` |
| Polygon area (sq meters) | `ST_Area(geom::geography)` |
| Bounding box | `ST_Envelope(geom)` |
| Merge geometries | `ST_Union(geom)` / `ST_Collect(geom)` |
| GeoJSON output | `ST_AsGeoJSON(geom)` |
| Create point | `ST_SetSRID(ST_Point(lng, lat), 4326)` |
| Buffer a geometry | `ST_Buffer(geom::geography, meters)::geometry` |

Always cast to `::geography` when computing real-world distances or areas in meters. Use `::geometry` for index-accelerated containment checks.

## Constraints

- Use read-only queries when exploring; confirm before running any INSERT/UPDATE/DELETE via postgres MCP
- All Maptelli geometries use SRID 4326 (WGS 84)
- Present generated SQL to the user before executing against production data
