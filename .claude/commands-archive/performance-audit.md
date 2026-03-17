---
name: performance-audit
description: Audit backend cache TTLs, Redis health, PostGIS indexes, N+1 queries, and frontend bundle size and React Query configuration
---

# Performance Audit

## Purpose
Verifies that all Maptelli performance invariants are intact: backend Redis caches use the correct TTLs, PostgreSQL PostGIS spatial indexes exist, SQLAlchemy queries do not produce N+1 patterns, and the frontend React Query stale times match backend TTLs. Also checks Redis memory health, enables slow query logging guidance, and analyzes the Next.js bundle output. Surfaces concrete issues with exact file locations rather than general recommendations.

## Trigger Conditions
- Map or search response times degrade noticeably
- Property search cache is suspected to be bypassed or misconfigured
- A new SQLAlchemy relationship was added and may be lazy-loading
- After deploying new backend code that touches the cache layer
- Before a production release to verify no performance regressions
- When Redis memory usage is growing unexpectedly

## Step-by-Step Execution

### 1. Audit backend cache TTLs

Read `backend/app/core/cache.py` and `backend/app/api/v1/properties.py`. Verify the following TTLs are in place:

| Cache scope | Expected TTL | Key location |
|---|---|---|
| Property search results | 5 min (300s) | `cache.py` or `properties.py` |
| Property detail (`GET /{id}`) | 15 min (900s) | `properties.py` |
| Analysis data (RoofIQ, SolarFit, etc.) | 30 min (1800s) | `properties.py` |

If any TTL differs from these values, flag it as a MISMATCH with the actual value found.

**Cache key collision check:**
Confirm the cache key is built from an MD5 hash of the full query parameters dict (sorted by key to ensure determinism). The hash must include all filter fields — a missing field means two different queries could share a cache key. Check:
```python
import hashlib, json
cache_key = f"properties:search:{hashlib.md5(json.dumps(params, sort_keys=True).encode()).hexdigest()}"
```
If the params dict is not `sort_keys=True`, flag it as a COLLISION RISK.

### 2. Inspect Redis health

Run the following Redis commands. If using Docker, prefix with `docker exec <redis-container> redis-cli`:

```bash
redis-cli INFO memory
redis-cli INFO keyspace
redis-cli CONFIG GET maxmemory-policy
redis-cli DBSIZE
```

Checks:
- `maxmemory-policy` should be `allkeys-lru` or `volatile-lru` for a cache workload. If it is `noeviction`, flag as a RISK — full memory will cause write errors.
- `used_memory_human` vs. `maxmemory_human`: if usage exceeds 80% of maxmemory, flag as WARNING.
- `DBSIZE`: report total key count. A very high count (>100k) with short TTLs may indicate a key pattern bug.

Sample the key pattern:
```bash
redis-cli --scan --pattern "properties:*" | head -20
```
Confirm keys follow the expected naming convention. Keys without TTL (`redis-cli TTL <key>` returns -1) on cached data are a bug — flag each occurrence.

### 3. Slow query detection

The backend uses async SQLAlchemy with asyncpg. Provide the following guidance to enable PostgreSQL slow query logging, and check if `pg_stat_statements` is available:

```sql
-- Enable slow query logging (run as superuser in psql or via psycopg2)
ALTER SYSTEM SET log_min_duration_statement = 100;  -- log queries > 100ms
SELECT pg_reload_conf();

-- Check pg_stat_statements extension
SELECT * FROM pg_extension WHERE extname = 'pg_stat_statements';

-- Top 10 slowest queries (requires pg_stat_statements)
SELECT query, calls, total_exec_time, mean_exec_time, rows
FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 10;
```

Document whether `pg_stat_statements` is available in the development database. If not, recommend adding it to `docker-compose.yml` via:
```yaml
command: postgres -c shared_preload_libraries=pg_stat_statements -c pg_stat_statements.track=all
```

### 4. PostGIS spatial index verification

Check that the critical spatial index exists on the `properties` table geometry column. Run via the database connection:

```sql
-- Check existing indexes on properties
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'properties';

-- Create the GIST index if missing (CONCURRENTLY = no table lock)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_properties_geometry
ON properties USING GIST(geometry);
```

Also check for composite indexes that are useful for common filter patterns:
```sql
-- Index for type + price range queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_properties_type_price
ON properties (property_type, list_price);

-- Index for territory spatial joins
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_territories_geometry
ON territories USING GIST(geometry);
```

Read `backend/alembic_migration_indexes.sql` to check whether these indexes are already managed via Alembic. If the file exists and includes these indexes, mark as OK. If missing, recommend adding them to a new Alembic migration rather than running raw SQL.

### 5. N+1 query detection

Read all SQLAlchemy query functions in:
- `backend/app/api/v1/properties.py`
- `backend/app/api/v1/territories.py`
- `backend/app/api/v1/saved_searches.py`

For each query that returns a list of model instances, check whether any relationship access (e.g., `property.roofiq_analysis`, `territory.properties`) occurs inside a Python loop without `selectinload()` or `joinedload()`. This pattern causes N+1 queries.

Correct pattern:
```python
from sqlalchemy.orm import selectinload

result = await session.execute(
    select(Property)
    .options(selectinload(Property.roofiq_analysis))
    .filter(...)
)
```

Flag any loop that accesses a relationship attribute without a corresponding `.options()` call as an N+1 RISK.

### 6. Frontend React Query stale time verification

Read `frontend/components/providers.tsx`. Confirm:
- Default `staleTime` is `5 * 60 * 1000` (5 minutes)
- Default `gcTime` (garbage collection) is `15 * 60 * 1000` (15 minutes)

If per-query overrides exist in hooks, verify they are consistent with the backend TTL for that data type:
- Search results hook: staleTime should be ≤ 300,000ms (5 min)
- Analysis hooks: staleTime should be ≤ 1,800,000ms (30 min)

A staleTime longer than the backend TTL means the frontend serves stale data even after the backend cache has refreshed — flag as STALE_WINDOW_MISMATCH.

### 7. Frontend bundle size analysis

Run the Next.js production build and analyze output:

```bash
cd /c/Users/Andrew/DEVELLO/maptelli/frontend
npm run build 2>&1
```

From the build output, check:
- No individual page bundle exceeds 250 kB gzipped
- The map page bundle (which includes MapLibre + Deck.gl) is flagged separately — 400–600 kB is expected given the libraries
- `First Load JS shared by all` should be under 100 kB
- Any route shown in red (>250 kB) in the Next.js output should be investigated

Check whether heavy map libraries are lazy-loaded or code-split:
- `import('maplibre-gl')` should be dynamic
- `import('@deck.gl/core')` should be dynamic
- If these appear in the main bundle, flag as BUNDLE_RISK

### 8. Compile report

Summarize all findings per section with PASS/FAIL/WARNING status and file:line references for any issues found.

## Files Involved

**READ**
- `backend/app/core/cache.py`
- `backend/app/api/v1/properties.py`
- `backend/app/api/v1/territories.py`
- `backend/app/api/v1/saved_searches.py`
- `backend/app/models/property.py`
- `backend/alembic_migration_indexes.sql`
- `frontend/components/providers.tsx`
- `frontend/lib/hooks/use-properties.ts`
- `frontend/components/map/maptelli-integrated-map.tsx`
- `frontend/next.config.ts`

**EXECUTE (read-only database queries)**
- PostGIS index check SQL
- pg_stat_statements top queries
- Redis INFO and CONFIG commands

**MODIFY (only if clearly safe)**
- None during the audit itself. Findings are reported; fixes require a separate implementation step.

## Expected Output

```
=== MAPTELLI PERFORMANCE AUDIT ===
Run: 2026-03-13

BACKEND CACHE TTLs
  ✅ Property search:  300s  (expected: 300s)
  ✅ Property detail: 900s   (expected: 900s)
  ✅ Analysis data:   1800s  (expected: 1800s)
  ✅ Cache key sort_keys=True — collision risk: LOW

REDIS HEALTH
  maxmemory-policy: allkeys-lru  ✅
  used_memory:      142MB / 512MB (28%)  ✅
  DBSIZE:           4,821 keys
  Key pattern:      properties:search:* — all have TTL  ✅

POSTGRESQL SLOW QUERIES
  pg_stat_statements: AVAILABLE
  Slowest query: 87ms avg — properties GIST search (acceptable)
  No queries exceeding 500ms  ✅

POSTGIS INDEXES
  ✅ idx_properties_geometry (GIST) — exists
  ✅ idx_territories_geometry (GIST) — exists
  ❌ idx_properties_type_price — MISSING
     Recommend: CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_properties_type_price ON properties (property_type, list_price)

N+1 QUERY DETECTION
  ✅ properties.py — selectinload(Property.roofiq_analysis) present
  ❌ territories.py:112 — N+1 RISK: territory.properties accessed in loop without selectinload
     Fix: add .options(selectinload(Territory.properties)) to the query at line 108

FRONTEND REACT QUERY
  ✅ Default staleTime:  300,000ms (5min)
  ✅ Default gcTime:     900,000ms (15min)
  ✅ Analysis hooks:     1,800,000ms staleTime (30min) — matches backend TTL

BUNDLE SIZE
  ✅ Shared bundle:  89 kB gzipped
  ✅ /dashboard:     54 kB
  ⚠️  /map:          521 kB (MapLibre + Deck.gl — expected, acceptable)
  ✅ All other routes under 250 kB
  ✅ MapLibre imported dynamically (next/dynamic)

=== SUMMARY ===
  PASS:    6 checks
  WARNING: 1 (map bundle size — acceptable for map library weight)
  FAIL:    2

FIX LIST:
1. [CRITICAL] territories.py:112 — Add selectinload for Territory.properties to eliminate N+1
2. [LOW] Add idx_properties_type_price composite index via new Alembic migration
===================================
```

## Common Issues & Fixes

**Redis `CONFIG GET maxmemory-policy` returns empty**
Redis was started without a config file and has no memory policy set. This defaults to `noeviction` — a full Redis will refuse writes and return errors. Set via `redis-cli CONFIG SET maxmemory-policy allkeys-lru` or add `maxmemory-policy allkeys-lru` to `redis.conf` and restart.

**`pg_stat_statements` not found after enabling it**
After adding `shared_preload_libraries=pg_stat_statements` to the PostgreSQL config, the database must be restarted (not just config reloaded). Run `docker restart <postgres-container>` and then `CREATE EXTENSION IF NOT EXISTS pg_stat_statements` in psql.

**PostGIS GIST index creation fails with "index already exists"**
The `IF NOT EXISTS` clause prevents this. If the error still occurs, the index may have a different name — check `SELECT indexname FROM pg_indexes WHERE tablename = 'properties'` and use the exact name found.

**Next.js build fails during audit**
A build failure during the performance audit is itself a finding — report it as a BUILD FAILURE under the Bundle Size section and include the TypeScript or module error from the build output. Do not ignore it.

**N+1 detection is uncertain for a particular query**
If a relationship is accessed but it is unclear whether it causes N+1 (e.g., it is accessed once outside a loop), mark it as REVIEW NEEDED rather than N+1 RISK and include the file:line for manual inspection.
