---
name: performance
description: Maptelli production readiness — cache TTL audit, Redis health, PostgreSQL index verification, N+1 query detection, bundle size analysis, and Celery task monitoring with Flower
allowed-tools: Read, Bash, Glob, Grep, WebSearch
model: sonnet
---

# Maptelli Performance Skill

Comprehensive performance audit and Celery task monitoring for the Maptelli geospatial platform. Covers backend cache correctness, database query efficiency, frontend bundle health, and background task observability.

## Scope

$ARGUMENTS

- `/performance` — Full audit across all 4 sections
- `/performance quick` — Cache TTL check (Section 1.1) + bundle size check (Section 3.2) only — skips DB queries and Celery setup

## Trigger Conditions

- Map or search response times degrade noticeably
- Property search cache is suspected to be bypassed or misconfigured
- A new SQLAlchemy relationship was added and may be lazy-loading
- After deploying new backend code that touches the cache layer
- Before a production release to verify no performance regressions
- When Redis memory usage is growing unexpectedly
- Celery tasks are failing silently or accumulating in the queue
- Google Ads audience sync or alert emails stop firing

---

## Section 1: Cache Audit

### 1.1 Verify backend cache TTLs

Read `backend/app/core/cache.py` and `backend/app/api/v1/properties.py`. Verify the following TTLs are in place:

| Cache scope | Expected TTL | Key location |
|---|---|---|
| Property search results | 5 min (300s) | `cache.py` or `properties.py` |
| Property detail (`GET /{id}`) | 15 min (900s) | `properties.py` |
| Analysis data (RoofIQ, SolarFit, etc.) | 30 min (1800s) | `properties.py` |

If any TTL differs from these values, flag it as a **MISMATCH** with the actual value found.

### 1.2 Cache key collision check

Confirm the cache key is built from an MD5 hash of the full query parameters dict (sorted by key to ensure determinism). The hash must include all filter fields — a missing field means two different queries could share a cache key. Check:

```python
import hashlib, json
cache_key = f"properties:search:{hashlib.md5(json.dumps(params, sort_keys=True).encode()).hexdigest()}"
```

If the params dict is not `sort_keys=True`, flag it as a **COLLISION RISK**.

### 1.3 Namespace verification

Sample the key pattern:

```bash
redis-cli --scan --pattern "properties:*" | head -20
```

Confirm keys follow the expected `properties:search:<md5>` naming convention. Keys without TTL (`redis-cli TTL <key>` returns -1) on cached data are a bug — flag each occurrence.

**IMPORTANT:** Always use `--scan` (not `KEYS *`) in production to avoid blocking Redis.

### 1.4 Redis health inspection

Run the following Redis commands. If using Docker, prefix with `docker exec <redis-container> redis-cli`:

```bash
redis-cli INFO memory
redis-cli INFO keyspace
redis-cli CONFIG GET maxmemory-policy
redis-cli DBSIZE
```

Checks:
- `maxmemory-policy` should be `allkeys-lru` or `volatile-lru` for a cache workload. If it is `noeviction`, flag as a **RISK** — full memory will cause write errors.
- `used_memory_human` vs. `maxmemory_human`: if usage exceeds 80% of maxmemory, flag as **WARNING**.
- `DBSIZE`: report total key count. A very high count (>100k) with short TTLs may indicate a key pattern bug.

**Common fix:** Redis started without a config file defaults to `noeviction`. Set via `redis-cli CONFIG SET maxmemory-policy allkeys-lru` or add `maxmemory-policy allkeys-lru` to `redis.conf`.

---

## Section 2: Database

### 2.1 PostGIS spatial index verification

Check that the critical spatial indexes exist on geometry columns:

```sql
-- Check existing indexes on properties
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'properties';

-- Create the GIST index if missing (CONCURRENTLY = no table lock)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_properties_geometry
ON properties USING GIST(geometry);
```

Also check for composite indexes useful for common filter patterns:

```sql
-- Index for type + price range queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_properties_type_price
ON properties (property_type, list_price);

-- Index for territory spatial joins
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_territories_geometry
ON territories USING GIST(geometry);
```

Read `backend/alembic_migration_indexes.sql` to check whether these indexes are already managed via Alembic. If the file exists and includes these indexes, mark as OK. If missing, recommend adding them to a new Alembic migration rather than running raw SQL.

### 2.2 N+1 query detection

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

Flag any loop that accesses a relationship attribute without a corresponding `.options()` call as an **N+1 RISK**.

If a relationship is accessed but it is unclear whether it causes N+1 (e.g., it is accessed once outside a loop), mark it as **REVIEW NEEDED** rather than N+1 RISK and include the file:line for manual inspection.

### 2.3 Slow query detection

The backend uses async SQLAlchemy with asyncpg. Enable PostgreSQL slow query logging and check if `pg_stat_statements` is available:

```sql
-- Enable slow query logging (run as superuser)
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

If `pg_stat_statements` is not available, recommend adding it to `docker-compose.yml`:
```yaml
command: postgres -c shared_preload_libraries=pg_stat_statements -c pg_stat_statements.track=all
```

**Note:** After adding `shared_preload_libraries=pg_stat_statements`, the database must be **restarted** (not just config reloaded). Run `docker restart <postgres-container>` and then `CREATE EXTENSION IF NOT EXISTS pg_stat_statements`.

---

## Section 3: Frontend

### 3.1 React Query stale/GC time verification

Read `frontend/components/providers.tsx`. Confirm:
- Default `staleTime` is `5 * 60 * 1000` (5 minutes)
- Default `gcTime` (garbage collection) is `15 * 60 * 1000` (15 minutes)

If per-query overrides exist in hooks, verify they are consistent with the backend TTL for that data type:
- Search results hook: staleTime should be <= 300,000ms (5 min)
- Analysis hooks: staleTime should be <= 1,800,000ms (30 min)

A staleTime longer than the backend TTL means the frontend serves stale data even after the backend cache has refreshed — flag as **STALE_WINDOW_MISMATCH**.

### 3.2 Bundle size analysis

Run the Next.js production build and analyze output:

```bash
cd /c/Users/Andrew/DEVELLO/maptelli/frontend
npm run build 2>&1
```

From the build output, check:
- No individual page bundle exceeds 250 kB gzipped
- The map page bundle (which includes MapLibre + Deck.gl) is flagged separately — 400-600 kB is expected given the libraries
- `First Load JS shared by all` should be under 100 kB
- Any route shown in red (>250 kB) in the Next.js output should be investigated

### 3.3 Unnecessary re-renders — dynamic imports

Check whether heavy map libraries are lazy-loaded or code-split:
- `import('maplibre-gl')` should be dynamic
- `import('@deck.gl/core')` should be dynamic
- If these appear in the main bundle (static imports at top of file), flag as **BUNDLE_RISK**

Files to inspect:
- `frontend/components/map/maptelli-integrated-map.tsx`
- `frontend/next.config.ts`

**Note:** A build failure during the performance audit is itself a finding — report it as a **BUILD FAILURE** under the Bundle Size section and include the TypeScript or module error from the build output. Do not ignore it.

---

## Section 4: Celery Monitoring

### 4.1 Flower setup

**Dependency:** Add `flower>=2.0.1` to `backend/requirements.txt`.

Start Flower:
```bash
celery -A app.tasks.celery_app flower --port=5555
```

Access at `http://localhost:5555`. Flower shows active workers, task rates, task history, and beat schedule status.

For Docker environments, add to `infrastructure/map-server/docker-compose.yml`:
```yaml
flower:
  image: mher/flower:2.0
  command: celery flower --broker=redis://redis:6379/1 --port=5555
  ports:
    - "5555:5555"
  depends_on:
    - redis
  environment:
    - CELERY_BROKER_URL=redis://redis:6379/1
    - CELERY_RESULT_BACKEND=redis://redis:6379/1
```

### 4.2 Result expiry configuration

Edit `backend/app/tasks/celery_app.py` — add to `celery_app.conf.update(...)`:
```python
result_expires=3600,                        # Keep results 1 hour for debugging
task_store_errors_even_if_ignored=True,
worker_send_task_events=True,               # Required for Flower real-time stats
task_send_sent_event=True,
```

Without `result_expires`, task results accumulate indefinitely in Redis and eventually cause OOM.

### 4.3 Retry patterns

Add `autoretry_for` with exponential backoff to all beat tasks.

**Alert tasks** (`backend/app/tasks/alert_tasks.py`) — apply to `check_instant_alerts`, `process_daily_alerts`, `process_weekly_alerts`, `process_monthly_alerts`, `cleanup_old_alerts`:

```python
@celery_app.task(
    name="app.tasks.alert_tasks.check_instant_alerts",
    autoretry_for=(Exception,),
    retry_kwargs={"max_retries": 3},
    retry_backoff=True,          # Exponential: 2s, 4s, 8s
    retry_backoff_max=60,        # Cap at 60s
    retry_jitter=True,           # Add randomness to avoid thundering herd
)
def check_instant_alerts():
    ...
```

For `send_test_alert`, use `max_retries=1` (user-triggered, should fail fast):
```python
@celery_app.task(
    name="app.tasks.alert_tasks.send_test_alert",
    autoretry_for=(Exception,),
    retry_kwargs={"max_retries": 1},
    retry_backoff=True,
)
```

**Google Ads task** (`backend/app/tasks/google_ads_tasks.py`) — apply to `process_auto_sync_audiences`:
```python
@celery_app.task(
    name="app.tasks.google_ads_tasks.process_auto_sync_audiences",
    autoretry_for=(Exception,),
    retry_kwargs={"max_retries": 2},
    retry_backoff=True,
    retry_backoff_max=120,
    retry_jitter=True,
)
```

### 4.4 Beat schedule verification

After starting the worker, confirm all 6 tasks appear in Flower's "Tasks" tab or run:

```bash
celery -A app.tasks.celery_app inspect scheduled
```

Manually verify the beat schedule dict:
```bash
python -c "from app.tasks.celery_app import celery_app; print(list(celery_app.conf.beat_schedule.keys()))"
```

Expected output:
```
['check-instant-alerts', 'process-daily-alerts', 'process-weekly-alerts', 'process-monthly-alerts', 'cleanup-old-alerts', 'process-auto-sync-audiences']
```

### 4.5 Task duration tracking and queue inspection

**Redis queue inspection:**
```bash
# Count tasks in the default queue
redis-cli -u $REDIS_URL LLEN celery

# Inspect first 5 queued task payloads (raw JSON)
redis-cli -u $REDIS_URL LRANGE celery 0 4

# List all Celery-related keys
redis-cli -u $REDIS_URL KEYS "celery*"

# Check result backend keys (task results)
redis-cli -u $REDIS_URL KEYS "celery-task-meta-*"

# Check memory usage (watch for OOM)
redis-cli -u $REDIS_URL INFO memory | grep used_memory_human
```

**Active task inspection via CLI:**
```bash
# See currently running tasks across all workers
celery -A app.tasks.celery_app inspect active

# See reserved (queued on worker, not yet executing) tasks
celery -A app.tasks.celery_app inspect reserved

# See task statistics
celery -A app.tasks.celery_app inspect stats

# Ping all workers (verify they are alive)
celery -A app.tasks.celery_app inspect ping

# Force-revoke a stuck task by ID
celery -A app.tasks.celery_app control revoke <task-id> --terminate
```

### 4.6 Structured logging

Add this helper to `backend/app/tasks/alert_tasks.py` for consistent log output parseable by log aggregators (Datadog, CloudWatch Logs Insights):

```python
def _task_log(task_name: str, status: str, **kwargs) -> dict:
    return {"task": task_name, "status": status, **kwargs}
```

Usage pattern (replaces ad-hoc f-strings):
```python
logger.info(_task_log("check_instant_alerts", "started", searches_to_check=len(searches)))
logger.info(_task_log("check_instant_alerts", "completed", processed=count, duration_ms=elapsed))
logger.error(_task_log("_process_search_alert", "failed", search_id=str(search.id), error=str(e)))
```

### 4.7 Dead letter diagnostics — failure runbooks

#### SendGrid rate limit (alert tasks)

**Symptom:** `check_instant_alerts` or `process_*_alerts` log `error_msg` containing "429" or "rate limit".

**Diagnosis:**
```bash
celery -A app.tasks.celery_app inspect active  # confirm task is retrying
redis-cli LRANGE celery 0 -1 | grep alert       # check queue depth
```

**Fix:**
1. `autoretry_for` with backoff (Section 4.3) handles transient spikes automatically.
2. For sustained limits: reduce concurrent alert-processing workers by setting `CELERYD_CONCURRENCY=2`.
3. Consider SendGrid's dedicated IP or higher plan if `process_daily_alerts` fires many emails in one burst.
4. Add per-search rate limiting: sleep 0.1s between each `send_property_alert` call in `_process_search_alert`.

**Log pattern to watch:**
```
ERROR - Error processing search alert <uuid>: 429 Too Many Requests
INFO  - Task app.tasks.alert_tasks.check_instant_alerts[<id>] retry: ETA <time>
```

#### Google Ads OAuth expiry

**Symptom:** `process_auto_sync_audiences` fails with `google.auth.exceptions.TransportError` or `invalid_grant`.

**Diagnosis:**
```bash
celery -A app.tasks.celery_app inspect active | grep google_ads
redis-cli GET celery-task-meta-<task-id>
```

**Fix:**
1. The `GoogleAdsAccount` model has `refresh_token` — verify `google_ads_service.py` calls `credentials.refresh(Request())` before each API call.
2. If `refresh_token` is expired (> 6 months inactive), the user must re-authorize via `GET /api/v1/google-ads/connect`.
3. Add a pre-sync check in `google_ads_tasks.py`:
   ```python
   if not account.refresh_token:
       logger.warning(f"Skipping audience sync for account {account.id}: no refresh token")
       continue
   ```
4. Notify the user via email when their Google Ads token expires (trigger from the task on `invalid_grant` error).

**Log pattern to watch:**
```
ERROR - Google Ads OAuth error for account <uuid>: invalid_grant
WARNING - Skipping audience sync for account <uuid>: no refresh token
```

#### Redis OOM

**Symptom:** Tasks fail with `redis.exceptions.ResponseError: OOM command not allowed when used memory > 'maxmemory'`.

**Diagnosis:**
```bash
redis-cli INFO memory
# Look for: used_memory_human, maxmemory_human, mem_fragmentation_ratio
redis-cli KEYS "celery-task-meta-*" | wc -l   # count accumulated results
```

**Fix:**
1. Ensure `result_expires=3600` is set (Section 4.2) to auto-expire task result keys.
2. Flush stale result keys manually: `redis-cli KEYS "celery-task-meta-*" | xargs redis-cli DEL`
3. Set Redis `maxmemory-policy allkeys-lru` in `redis.conf` or via `redis-cli CONFIG SET maxmemory-policy allkeys-lru`.
4. Increase Redis memory allocation in `infrastructure/map-server/docker-compose.yml`:
   ```yaml
   redis:
     command: redis-server --maxmemory 512mb --maxmemory-policy allkeys-lru
   ```
5. Use separate Redis DBs: DB 0 for app cache, DB 1 for Celery broker+results (already configured in `config.py`).

**Log pattern to watch:**
```
redis.exceptions.ResponseError: OOM command not allowed
CRITICAL - Worker lost: <pid>  (worker restart due to OOM kill)
```

---

## Files Involved

**READ**
- `backend/app/core/cache.py`
- `backend/app/api/v1/properties.py`
- `backend/app/api/v1/territories.py`
- `backend/app/api/v1/saved_searches.py`
- `backend/app/models/property.py`
- `backend/alembic_migration_indexes.sql`
- `backend/app/tasks/celery_app.py`
- `backend/app/tasks/alert_tasks.py`
- `backend/app/tasks/google_ads_tasks.py`
- `backend/requirements.txt`
- `frontend/components/providers.tsx`
- `frontend/lib/hooks/use-properties.ts`
- `frontend/components/map/maptelli-integrated-map.tsx`
- `frontend/next.config.ts`
- `infrastructure/map-server/docker-compose.yml`

**EXECUTE (read-only queries)**
- PostGIS index check SQL
- pg_stat_statements top queries
- Redis INFO, CONFIG, SCAN, DBSIZE commands
- Celery inspect scheduled/active/reserved/stats/ping
- Next.js production build (`npm run build`)

**MODIFY (only when explicitly requested)**
- `backend/requirements.txt` — add flower
- `backend/app/tasks/celery_app.py` — result_expires, worker events
- `backend/app/tasks/alert_tasks.py` — autoretry_for, structured logging
- `backend/app/tasks/google_ads_tasks.py` — autoretry_for
- `infrastructure/map-server/docker-compose.yml` — Flower service, Redis maxmemory

## Expected Output

```
=== MAPTELLI PERFORMANCE AUDIT ===
Run: <date>

BACKEND CACHE TTLs
  [PASS] Property search:  300s  (expected: 300s)
  [PASS] Property detail:  900s  (expected: 900s)
  [PASS] Analysis data:    1800s (expected: 1800s)
  [PASS] Cache key sort_keys=True — collision risk: LOW

REDIS HEALTH
  maxmemory-policy: allkeys-lru  [PASS]
  used_memory:      142MB / 512MB (28%)  [PASS]
  DBSIZE:           4,821 keys
  Key pattern:      properties:search:* — all have TTL  [PASS]

POSTGRESQL SLOW QUERIES
  pg_stat_statements: AVAILABLE
  Slowest query: 87ms avg — properties GIST search (acceptable)
  No queries exceeding 500ms  [PASS]

POSTGIS INDEXES
  [PASS] idx_properties_geometry (GIST) — exists
  [PASS] idx_territories_geometry (GIST) — exists
  [FAIL] idx_properties_type_price — MISSING
     Recommend: CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_properties_type_price ON properties (property_type, list_price)

N+1 QUERY DETECTION
  [PASS] properties.py — selectinload(Property.roofiq_analysis) present
  [FAIL] territories.py:112 — N+1 RISK: territory.properties accessed in loop without selectinload
     Fix: add .options(selectinload(Territory.properties)) to the query at line 108

FRONTEND REACT QUERY
  [PASS] Default staleTime:  300,000ms (5min)
  [PASS] Default gcTime:     900,000ms (15min)
  [PASS] Analysis hooks:     1,800,000ms staleTime (30min) — matches backend TTL

BUNDLE SIZE
  [PASS]    Shared bundle:  89 kB gzipped
  [PASS]    /dashboard:     54 kB
  [WARNING] /map:           521 kB (MapLibre + Deck.gl — expected, acceptable)
  [PASS]    All other routes under 250 kB
  [PASS]    MapLibre imported dynamically (next/dynamic)

CELERY MONITORING
  [PASS] Flower running at :5555
  [PASS] 6/6 beat tasks registered
  [PASS] autoretry_for present on all 6 task decorators
  [PASS] result_expires=3600 configured
  [PASS] worker_send_task_events=True
  [PASS] Task results expire after 1 hour

=== SUMMARY ===
  PASS:    <n> checks
  WARNING: <n>
  FAIL:    <n>

FIX LIST:
1. [CRITICAL] ...
2. [LOW] ...
===================================
```

## Verification Checklist

- [ ] Cache TTLs match: search 300s, detail 900s, analysis 1800s
- [ ] Cache key uses `sort_keys=True` in MD5 hash
- [ ] Redis `maxmemory-policy` is `allkeys-lru` or `volatile-lru`
- [ ] Redis memory usage below 80% of maxmemory
- [ ] All cached keys have a TTL set (no -1 TTL on cache data)
- [ ] GIST indexes exist on `properties.geometry` and `territories.geometry`
- [ ] No N+1 query patterns in properties, territories, or saved_searches routes
- [ ] `pg_stat_statements` available or recommended
- [ ] React Query default staleTime = 300,000ms, gcTime = 900,000ms
- [ ] Per-hook staleTime does not exceed corresponding backend TTL
- [ ] No page bundle exceeds 250 kB (except map page at 400-600 kB)
- [ ] MapLibre and Deck.gl are dynamically imported
- [ ] Next.js build completes without errors
- [ ] `flower>=2.0.1` in `backend/requirements.txt`
- [ ] Flower UI at `http://localhost:5555` shows all 6 registered beat tasks
- [ ] `celery inspect scheduled` lists all 6 entries
- [ ] `result_expires=3600` in `celery_app.conf.update(...)`
- [ ] `autoretry_for=(Exception,)` present on all 6 task decorators
- [ ] Alert tasks use `max_retries=3`, Google Ads uses `max_retries=2`, `send_test_alert` uses `max_retries=1`
- [ ] After triggering a test failure, Flower shows retry count incrementing
- [ ] Task results expire after 1 hour (`redis-cli TTL celery-task-meta-<id>` returns ~3600)
