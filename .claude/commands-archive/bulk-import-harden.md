---
name: bulk-import-harden
description: Harden the bulk CSV/Excel property import with validation, geocoding fallback, Celery progress tracking, and a polished frontend upload UI
---

# Bulk Import Hardening Agent

## Mission
Transform the minimal bulk import endpoint in `backend/app/api/v1/bulk_import.py` into a production-grade pipeline: strict column validation, geocoding fallback for missing coordinates, PostGIS geometry creation, per-row error collection, 10,000-row rate limiting, async Celery progress tracking, and a drag-and-drop frontend with column mapping, progress bar, and downloadable error report.

## Current State Assessment

**Exists:**
- `backend/app/api/v1/bulk_import.py` — reads CSV/Excel with pandas, iterates rows, inserts into DB; error handling is minimal (no per-row errors, no validation, no row limit)
- `backend/app/schemas/bulk_import.py` — `BulkImportResponse` schema
- `frontend/app/(dashboard)/import/page.tsx` — basic import page (unknown current state)
- `backend/app/models/property.py` — `Property` model with `PropertyType` enum and PostGIS geometry column

**Problems:**
- No validation of required columns before processing
- No row limit — a 100k-row file would process synchronously and time out
- Missing lat/lon not handled — rows silently fail or crash
- No per-row error reporting — caller cannot see which rows failed and why
- No progress feedback for large files
- PostGIS geometry not created from lat/lon in current code

## Step-by-Step Implementation

### Step 1: Add row limit and column validation

At the top of `bulk_import_properties` in `backend/app/api/v1/bulk_import.py`, immediately after parsing the DataFrame:

```python
REQUIRED_COLUMNS = {"address", "latitude", "longitude"}
OPTIONAL_COLUMNS = {"city", "state", "zip_code", "property_type"}
MAX_ROWS = 10_000

# Normalize column names: lowercase and strip whitespace
df.columns = [c.strip().lower().replace(" ", "_") for c in df.columns]

# Check required columns
missing = REQUIRED_COLUMNS - set(df.columns)
if missing:
    raise HTTPException(
        status_code=422,
        detail=f"Missing required columns: {sorted(missing)}. "
               f"Required: {sorted(REQUIRED_COLUMNS)}. "
               f"Optional: {sorted(OPTIONAL_COLUMNS)}"
    )

# Row limit
if len(df) > MAX_ROWS:
    raise HTTPException(
        status_code=422,
        detail=f"File exceeds maximum row limit of {MAX_ROWS:,}. "
               f"Received {len(df):,} rows. Split into multiple files."
    )
```

### Step 2: Per-row error collection

Replace the current error list pattern with a structured per-row collector:

```python
from app.schemas.bulk_import import ImportRowError

errors: list[ImportRowError] = []

for idx, row in df.iterrows():
    row_num = int(idx) + 2  # 1-indexed, +1 for header
    try:
        # ... process row ...
    except ValueError as e:
        errors.append(ImportRowError(row=row_num, error=str(e), data=row.to_dict()))
        failed += 1
        continue
```

Update `backend/app/schemas/bulk_import.py`:
```python
class ImportRowError(BaseModel):
    row: int
    error: str
    data: dict[str, Any]

class BulkImportResponse(BaseModel):
    import_id: str
    total: int
    success: int
    failed: int
    errors: list[ImportRowError] = []
    task_id: str | None = None  # present when processing is async
```

### Step 3: Geocoding fallback for missing lat/lon

When `latitude` or `longitude` is NaN or missing, geocode via Nominatim (free, no API key):

```python
import httpx
from typing import Optional

async def geocode_address(address: str, city: str, state: str) -> Optional[tuple[float, float]]:
    """
    Geocode using Nominatim. Returns (lat, lon) or None.
    Rate limit: 1 req/sec per Nominatim ToS — use only as fallback.
    """
    query = ", ".join(filter(None, [address, city, state]))
    async with httpx.AsyncClient(timeout=5.0) as client:
        try:
            resp = await client.get(
                "https://nominatim.openstreetmap.org/search",
                params={"q": query, "format": "json", "limit": 1},
                headers={"User-Agent": "Maptelli/1.0 (alerts@maptelli.com)"},
            )
            data = resp.json()
            if data:
                return float(data[0]["lat"]), float(data[0]["lon"])
        except Exception:
            pass
    return None
```

In the row processing loop:
```python
import math

lat = row.get("latitude")
lon = row.get("longitude")

if lat is None or lon is None or (isinstance(lat, float) and math.isnan(lat)):
    address = str(row.get("address", ""))
    city = str(row.get("city", ""))
    state = str(row.get("state", ""))
    coords = await geocode_address(address, city, state)
    if coords is None:
        errors.append(ImportRowError(
            row=row_num,
            error="Missing lat/lon and geocoding failed. Provide coordinates or a valid address.",
            data=row.to_dict()
        ))
        failed += 1
        continue
    lat, lon = coords
```

Note: add `httpx` to `backend/requirements.txt` if not already present (FastAPI's `httpx` transport may already include it — check before adding).

### Step 4: PostGIS geometry creation from lat/lon

After resolving coordinates, create the PostGIS geometry. The `Property` model has a geometry column (GeoAlchemy2). Create a point and buffer it to approximate a parcel polygon:

```python
from geoalchemy2.shape import from_shape
from shapely.geometry import Point

# Create point geometry; buffer ~30m to approximate parcel footprint
point = Point(float(lon), float(lat))
# Buffer in degrees (~0.0003 deg ≈ 30m at mid-latitudes)
polygon = point.buffer(0.0003)
geometry = from_shape(polygon, srid=4326)
```

Assign to the `Property` instance:
```python
prop = Property(
    address=str(row.get("address", "")),
    city=str(row.get("city", "")),
    state=str(row.get("state", "")),
    zip_code=str(row.get("zip_code", "")),
    latitude=float(lat),
    longitude=float(lon),
    property_type=property_type,
    geometry=geometry,
)
```

`shapely` is already a transitive dependency of GeoAlchemy2. If not installed, add `shapely>=2.0` to `requirements.txt`.

### Step 5: Async Celery task for large imports

For files over 500 rows, offload to Celery instead of processing synchronously:

```python
SYNC_ROW_LIMIT = 500

if len(df) > SYNC_ROW_LIMIT:
    # Save file to Redis temporarily, dispatch Celery task
    import_id = str(uuid4())
    file_key = f"import:file:{import_id}"
    await cache.set(file_key, contents, ttl=3600)  # 1 hour expiry
    task = bulk_import_task.delay(import_id, file.filename)
    return BulkImportResponse(
        import_id=import_id,
        total=len(df),
        success=0,
        failed=0,
        task_id=task.id,
    )
```

Create `backend/app/tasks/import_tasks.py`:

```python
from app.tasks.celery_app import celery_app
from app.core.cache import cache
import redis.asyncio as aioredis

@celery_app.task(
    name="app.tasks.import_tasks.bulk_import_task",
    autoretry_for=(Exception,),
    retry_kwargs={"max_retries": 2},
    bind=True,
)
def bulk_import_task(self, import_id: str, filename: str):
    import asyncio
    return asyncio.run(_bulk_import_async(self, import_id, filename))


async def _bulk_import_async(task, import_id: str, filename: str):
    """Process a bulk import file stored in Redis."""
    progress_key = f"import:progress:{import_id}"
    result_key = f"import:result:{import_id}"

    try:
        # Retrieve file bytes from Redis
        contents = await cache.get(f"import:file:{import_id}")
        if not contents:
            return {"error": "Import file expired or not found"}

        # Process using shared logic (extracted from the HTTP endpoint)
        result = await _process_import_file(import_id, filename, contents, progress_key)

        # Store result in Redis for polling
        await cache.set(result_key, result, ttl=3600)
        return result
    except Exception as e:
        await cache.set(result_key, {"error": str(e)}, ttl=3600)
        raise
```

Track progress per batch (e.g., every 100 rows):
```python
await cache.set(progress_key, {"processed": idx, "total": total_rows}, ttl=3600)
```

### Step 6: Import progress endpoint

Add to `backend/app/api/v1/bulk_import.py`:

```python
@router.get("/progress/{import_id}")
async def get_import_progress(import_id: str):
    """Poll import progress for async bulk imports."""
    progress = await cache.get(f"import:progress:{import_id}")
    result = await cache.get(f"import:result:{import_id}")

    if result:
        return {"status": "complete", "result": result}
    if progress:
        pct = int((progress["processed"] / progress["total"]) * 100)
        return {"status": "processing", "progress": pct, **progress}
    return {"status": "queued", "progress": 0}
```

### Step 7: Frontend import page

Edit `frontend/app/(dashboard)/import/page.tsx` to implement:

1. **Drag-and-drop upload zone** using a `<input type="file" accept=".csv,.xlsx,.xls">` styled with a dashed border (shadcn/ui does not have a dedicated dropzone — use a div with `onDrop` handler)

2. **Column mapping UI** — after parsing the file client-side (first row only, using a lightweight CSV parser), display detected columns and allow the user to map them to required fields (address, latitude, longitude, city, state, zip_code, property_type)

3. **Progress bar** — for async imports, poll `GET /api/v1/bulk-import/progress/{import_id}` every 2 seconds using `useQuery` with `refetchInterval: 2000`. Stop polling when `status === "complete"`.

4. **Error summary** — display failed rows in a table. Add a "Download errors as CSV" button that constructs a CSV blob from the error objects:
```typescript
function downloadErrors(errors: ImportRowError[]) {
  const rows = [['Row', 'Error', 'Data'], ...errors.map(e => [e.row, e.error, JSON.stringify(e.data)])]
  const csv = rows.map(r => r.join(',')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'import-errors.csv'
  a.click()
}
```

5. **Success state** — show `{success} of {total} properties imported` with a link to the map.

Add TypeScript types to `frontend/types/property.ts` (or a new `frontend/types/import.ts`):
```typescript
export interface ImportRowError {
  row: number
  error: string
  data: Record<string, unknown>
}

export interface BulkImportResponse {
  import_id: string
  total: number
  success: number
  failed: number
  errors: ImportRowError[]
  task_id: string | null
}

export interface ImportProgress {
  status: 'queued' | 'processing' | 'complete'
  progress: number
  result?: BulkImportResponse
}
```

## File Manifest

| Action | File Path | Description |
|--------|-----------|-------------|
| EDIT | `backend/app/api/v1/bulk_import.py` | Column validation, row limit, geocoding, PostGIS geometry, async dispatch |
| EDIT | `backend/app/schemas/bulk_import.py` | Add ImportRowError, update BulkImportResponse with task_id |
| CREATE | `backend/app/tasks/import_tasks.py` | Celery task for async file processing with Redis progress |
| EDIT | `backend/requirements.txt` | Ensure httpx and shapely are present |
| EDIT | `frontend/app/(dashboard)/import/page.tsx` | Drag-drop, column mapping, progress bar, error download |
| CREATE | `frontend/types/import.ts` | ImportRowError, BulkImportResponse, ImportProgress types |

## External Dependencies

| Dependency | Purpose |
|------------|---------|
| `httpx` | Async HTTP client for Nominatim geocoding fallback |
| `shapely>=2.0` | Point/polygon geometry for PostGIS `from_shape()` |
| `pandas` | Already in requirements — CSV/Excel parsing |
| Nominatim | Free geocoding API (1 req/sec ToS limit) — fallback only |
| Redis | Storing upload file bytes and progress keys during async processing |

## Verification Checklist

- [ ] `POST /api/v1/bulk-import/properties` with a CSV missing `latitude` column returns 422 with message listing the missing column
- [ ] Upload a 10,001-row file returns 422 with row limit message
- [ ] Upload a valid 5-row CSV with lat/lon produces 5 `Property` records with non-null `geometry` column
- [ ] Upload a CSV with one row missing lat/lon triggers geocoding (or returns error for that row with the rest succeeding)
- [ ] Upload a 600-row file returns `task_id` (async path)
- [ ] `GET /api/v1/bulk-import/progress/{import_id}` returns progress updates while task runs
- [ ] `GET /api/v1/bulk-import/progress/{import_id}` returns `status: complete` after task finishes
- [ ] Frontend drag-and-drop accepts .csv and .xlsx files
- [ ] Frontend shows error table when failed rows exist
- [ ] "Download errors as CSV" button produces a downloadable file
- [ ] No rows silently fail — every failure appears in the errors array
