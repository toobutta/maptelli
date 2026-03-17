---
name: postgres-best-practices
description: PostgreSQL and PostGIS performance optimization — 40+ rules across query performance, connection management, security, schema design, and monitoring. Apply when writing queries, designing schemas, or optimizing the Maptelli database.
metadata:
  author: supabase
  version: "1.0.0"
  source: https://github.com/supabase/agent-skills
---

# PostgreSQL Best Practices

Comprehensive Postgres optimization guide from Supabase. 40+ rules, 8 priority-ranked categories. Adapted for Maptelli's FastAPI + PostGIS + GeoAlchemy2 stack.

## Rule Categories by Priority

| Priority | Category | Impact | Prefix |
|----------|----------|--------|--------|
| 1 | Query Performance | CRITICAL | `query-` |
| 2 | Connection Management | CRITICAL | `conn-` |
| 3 | Security & RLS | CRITICAL | `security-` |
| 4 | Schema Design | HIGH | `schema-` |
| 5 | Concurrency & Locking | MEDIUM-HIGH | `lock-` |
| 6 | Data Access Patterns | MEDIUM | `data-` |
| 7 | Monitoring & Diagnostics | LOW-MEDIUM | `monitor-` |
| 8 | Advanced Features | LOW | `advanced-` |

## Critical Rules for Maptelli

### Query Performance (CRITICAL)

- **Always EXPLAIN ANALYZE spatial queries** — PostGIS ST_Within/ST_Intersects on unindexed geometry columns will full-scan
- **Use GIST index on all geometry columns**:
  ```sql
  CREATE INDEX CONCURRENTLY idx_properties_geometry
    ON properties USING GIST(geometry);
  CREATE INDEX CONCURRENTLY idx_territories_geometry
    ON territories USING GIST(geometry);
  ```
- **Parameterize all queries** — never interpolate user input into SQL strings
- **Use `SELECT` only needed columns** — avoid `SELECT *` with PostGIS geometry (serialization overhead)

### Connection Management (CRITICAL)

- **Use connection pooling** — SQLAlchemy async engine with `pool_size=20, max_overflow=40`
- **Set statement timeout** — `SET statement_timeout = '30s'` for spatial queries
- **asyncpg driver** — already configured in Maptelli; verify `command_timeout=60`

### Security (CRITICAL)

- **Never use raw string interpolation** in SQLAlchemy — use `.where(Model.field == value)` not f-strings
- **Limit search_path** — set explicitly to prevent schema injection
- **Validate geometry inputs** — check SRID, coordinate bounds before ST_GeomFromGeoJSON

### Schema Design (HIGH)

- **Use UUID primary keys** — already done in Maptelli models ✅
- **JSONB over JSON** — Maptelli uses JSONB for `filters`, `panel_layout` ✅
- **PostGIS POLYGON SRID 4326** — consistent across all geometry columns ✅
- **Partial indexes** for filtered queries:
  ```sql
  CREATE INDEX idx_properties_active ON properties(created_at)
    WHERE property_type = 'residential';
  CREATE INDEX idx_saved_searches_active ON saved_searches(user_id)
    WHERE is_active = true;
  ```

### Monitoring (LOW-MEDIUM)

Enable `pg_stat_statements`:
```sql
-- In postgresql.conf or via RDS parameter group
shared_preload_libraries = 'pg_stat_statements'

-- Find slow queries
SELECT query, mean_exec_time, calls
FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 20;
```

## SQLAlchemy Async Patterns

```python
# CORRECT — use selectinload to avoid N+1
result = await session.execute(
    select(Property)
    .options(selectinload(Property.roofiq))
    .where(...)
)

# INCORRECT — lazy load in async context raises MissingGreenlet
props = result.scalars().all()
_ = props[0].roofiq  # triggers implicit load — BROKEN in async
```

## PostGIS-Specific Rules

```sql
-- Use ST_DWithin with geography for accurate distance (meters)
-- NOT ST_Distance which uses degrees
WHERE ST_DWithin(
  geometry::geography,
  ST_MakePoint(:lon, :lat)::geography,
  :radius_meters
)

-- Use && operator for fast bbox pre-filter before exact test
WHERE geometry && ST_MakeEnvelope(:xmin, :ymin, :xmax, :ymax, 4326)
AND ST_Within(geometry, :polygon)
```
