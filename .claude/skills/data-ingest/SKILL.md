---
name: data-ingest
description: Property data ingestion — CSV/Excel bulk import with validation, real property data integration (ATTOM/BatchData), web scraping via Firecrawl, and dev database seeding
allowed-tools: Read, Write, Edit, Bash, Glob, Grep, WebSearch, WebFetch
model: inherit
---

# Data Ingest Skill

Covers all property data ingestion pathways: CSV/Excel bulk import with validation and async processing, real property data from ATTOM/BatchData.io APIs, web scraping via Firecrawl for county permits and listings, and deterministic dev database seeding.

## Scope

$ARGUMENTS

If a section name is provided (e.g., `/data-ingest seeding`), execute only that section. If no scope is given, read the user's request and execute the relevant section.

## Prerequisite Check

Before making any changes, verify the Property model exists:

```bash
ls backend/app/models/property.py
```

If the file does not exist, stop and report: "Property model not found. Run the backend scaffold first or use `/feature-ship` to create it."

---

## Section 1: Bulk Import Hardening

Transform the minimal bulk import endpoint in `backend/app/api/v1/bulk_import.py` into a production-grade pipeline: strict column validation, geocoding fallback for missing coordinates, PostGIS geometry creation, per-row error collection, 10,000-row rate limiting, async Celery progress tracking, and a drag-and-drop frontend with column mapping, progress bar, and downloadable error report.

### Current State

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

### Step 1: Row Limit and Column Validation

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

### Step 2: Per-Row Error Collection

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

### Step 3: Geocoding Fallback for Missing Lat/Lon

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

### Step 4: PostGIS Geometry Creation from Lat/Lon

After resolving coordinates, create the PostGIS geometry. The `Property` model has a geometry column (GeoAlchemy2). Create a point and buffer it to approximate a parcel polygon:

```python
from geoalchemy2.shape import from_shape
from shapely.geometry import Point

# Create point geometry; buffer ~30m to approximate parcel footprint
point = Point(float(lon), float(lat))
# Buffer in degrees (~0.0003 deg ~ 30m at mid-latitudes)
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

### Step 5: Async Celery Task for Large Imports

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

### Step 6: Import Progress Endpoint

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

### Step 7: Frontend Import Page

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

### Bulk Import File Manifest

| Action | File Path | Description |
|--------|-----------|-------------|
| EDIT | `backend/app/api/v1/bulk_import.py` | Column validation, row limit, geocoding, PostGIS geometry, async dispatch |
| EDIT | `backend/app/schemas/bulk_import.py` | Add ImportRowError, update BulkImportResponse with task_id |
| CREATE | `backend/app/tasks/import_tasks.py` | Celery task for async file processing with Redis progress |
| EDIT | `backend/requirements.txt` | Ensure httpx and shapely are present |
| EDIT | `frontend/app/(dashboard)/import/page.tsx` | Drag-drop, column mapping, progress bar, error download |
| CREATE | `frontend/types/import.ts` | ImportRowError, BulkImportResponse, ImportProgress types |

### Bulk Import External Dependencies

| Dependency | Purpose |
|------------|---------|
| `httpx` | Async HTTP client for Nominatim geocoding fallback |
| `shapely>=2.0` | Point/polygon geometry for PostGIS `from_shape()` |
| `pandas` | Already in requirements — CSV/Excel parsing |
| Nominatim | Free geocoding API (1 req/sec ToS limit) — fallback only |
| Redis | Storing upload file bytes and progress keys during async processing |

### Bulk Import Verification Checklist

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

---

## Section 2: Real Property Data Integration

Replace `frontend/lib/constants/mock-properties.ts` with real property data flowing from an external data provider (ATTOM or BatchData.io) through the FastAPI backend's `POST /api/v1/properties/search` endpoint, stored in PostgreSQL/PostGIS and served with Redis caching.

### Current Fake Data Path

- `frontend/lib/constants/mock-properties.ts` — 3-5 hardcoded Atlanta properties; imported directly into map components
- `frontend/components/map/` components reference this constant instead of calling the API
- `backend/app/api/v1/properties.py` — `POST /search` endpoint exists but likely returns empty results (no seed data in DB)
- `backend/app/models/property.py` — `Property` model with PostGIS geometry column
- Cache TTLs already defined in `backend/app/core/config.py`: `CACHE_PROPERTY_SEARCH_TTL=300`, `CACHE_PROPERTY_DETAIL_TTL=900`, `CACHE_PRODUCT_ANALYSIS_TTL=1800`

### Data Provider Options

- **ATTOM Data Solutions** — comprehensive US property data; requires API key; endpoints: `/property/address` (by address), `/property/snapshot` (by lat/lon bounding box). Primary choice.
- **BatchData.io** — bulk real estate data API; better for large seed loads; skip-trace and ownership data. Use as fallback.

### Step 1: Add Data Provider Config

Edit `backend/app/core/config.py` — add:
```python
# ATTOM Property Data API
ATTOM_API_KEY: Optional[str] = None
ATTOM_BASE_URL: str = "https://api.gateway.attomdata.com/propertyapi/v1.0.0"

# BatchData.io (fallback)
BATCHDATA_API_KEY: Optional[str] = None
BATCHDATA_BASE_URL: str = "https://api.batchdata.com/api/v1"
```

Add to `.env` (never commit):
```
ATTOM_API_KEY=your_attom_key_here
```

### Step 2: Create ATTOM Service

Create `backend/app/services/attom_service.py`:

```python
"""
ATTOM Data API service for fetching real property data.
Docs: https://api.developer.attomdata.com/docs
"""
import httpx
import logging
from typing import Optional
from app.core.config import settings

logger = logging.getLogger(__name__)

ATTOM_HEADERS = {
    "accept": "application/json",
    "apikey": settings.ATTOM_API_KEY or "",
}


async def fetch_properties_by_bbox(
    min_lat: float,
    min_lon: float,
    max_lat: float,
    max_lon: float,
    page: int = 1,
    page_size: int = 100,
) -> list[dict]:
    """
    Fetch properties within a bounding box from ATTOM.
    Returns a list of raw ATTOM property dicts.
    """
    if not settings.ATTOM_API_KEY:
        logger.warning("ATTOM_API_KEY not set — cannot fetch real property data")
        return []

    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.get(
            f"{settings.ATTOM_BASE_URL}/property/snapshot",
            headers=ATTOM_HEADERS,
            params={
                "geoid": f"{min_lat},{min_lon},{max_lat},{max_lon}",
                "page": page,
                "pagesize": page_size,
            },
        )
        resp.raise_for_status()
        data = resp.json()
        return data.get("property", [])


def map_attom_to_property(attom_prop: dict) -> dict:
    """
    Map ATTOM property response to Maptelli Property schema.
    ATTOM response shape: https://api.developer.attomdata.com/docs#/Property/get_property_snapshot
    """
    address = attom_prop.get("address", {})
    lot = attom_prop.get("lot", {})
    building = attom_prop.get("building", {})
    assessment = attom_prop.get("assessment", {})
    location = attom_prop.get("location", {})

    return {
        "attom_id": str(attom_prop.get("identifier", {}).get("attomId", "")),
        "address": address.get("line1", ""),
        "city": address.get("locality", ""),
        "state": address.get("countrySubd", ""),
        "zip_code": address.get("postal1", ""),
        "county": address.get("county", ""),
        "latitude": float(location.get("latitude", 0)),
        "longitude": float(location.get("longitude", 0)),
        "property_type": _map_attom_property_type(attom_prop.get("summary", {}).get("propClass", "")),
        "lot_size_sqft": lot.get("lotSize1", None),
        "year_built": building.get("yearBuilt", None),
        "bedrooms": building.get("rooms", {}).get("beds", None),
        "bathrooms": building.get("rooms", {}).get("bathsTotal", None),
        "square_feet": building.get("size", {}).get("livingSize", None),
        "assessed_value": assessment.get("assessed", {}).get("assdTtlValue", None),
        "last_sale_price": attom_prop.get("sale", {}).get("amount", {}).get("saleAmt", None),
        "last_sale_date": attom_prop.get("sale", {}).get("saleTransDate", None),
    }


def _map_attom_property_type(attom_class: str) -> str:
    mapping = {
        "RESIDENTIAL": "residential",
        "COMMERCIAL": "commercial",
        "AGRICULTURAL": "agricultural",
        "VACANT LAND": "vacant_land",
        "INDUSTRIAL": "industrial",
    }
    return mapping.get(attom_class.upper(), "residential")
```

### Step 3: Create ATTOM Seed Script

Create `backend/scripts/seed_properties.py`:

```python
#!/usr/bin/env python3
"""
Seed the properties table with real ATTOM data.

Usage:
    python -m scripts.seed_properties --bbox "-84.5,33.6,-84.3,33.9" --count 500

Bounding box format: "min_lon,min_lat,max_lon,max_lat"
Default: Atlanta metro area
"""
import asyncio
import argparse
import logging
from sqlalchemy import select
from geoalchemy2.shape import from_shape
from shapely.geometry import Point
from uuid import uuid4

# Add backend/ to path before importing app modules
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent.parent))

from app.core.database import AsyncSessionLocal
from app.models.property import Property, PropertyType
from app.services.attom_service import fetch_properties_by_bbox, map_attom_to_property

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

ATLANTA_BBOX = (-84.5, 33.6, -84.3, 33.9)  # min_lon, min_lat, max_lon, max_lat


async def seed(min_lon: float, min_lat: float, max_lon: float, max_lat: float, target_count: int):
    async with AsyncSessionLocal() as session:
        # Check existing count
        existing = (await session.execute(select(Property))).scalars().all()
        logger.info(f"Existing properties in DB: {len(existing)}")

        page = 1
        inserted = 0

        while inserted < target_count:
            raw_props = await fetch_properties_by_bbox(min_lat, min_lon, max_lat, max_lon, page=page, page_size=100)
            if not raw_props:
                logger.info("No more properties from ATTOM")
                break

            for raw in raw_props:
                mapped = map_attom_to_property(raw)
                lat = mapped["latitude"]
                lon = mapped["longitude"]
                if not lat or not lon:
                    continue

                try:
                    prop_type = PropertyType(mapped["property_type"])
                except ValueError:
                    prop_type = PropertyType.residential

                point = Point(lon, lat)
                geometry = from_shape(point.buffer(0.0003), srid=4326)

                prop = Property(
                    id=uuid4(),
                    address=mapped["address"],
                    city=mapped["city"],
                    state=mapped["state"],
                    zip_code=mapped["zip_code"],
                    county=mapped.get("county", ""),
                    latitude=lat,
                    longitude=lon,
                    property_type=prop_type,
                    geometry=geometry,
                    lot_size_sqft=mapped.get("lot_size_sqft"),
                    year_built=mapped.get("year_built"),
                    bedrooms=mapped.get("bedrooms"),
                    bathrooms=mapped.get("bathrooms"),
                    square_feet=mapped.get("square_feet"),
                    assessed_value=mapped.get("assessed_value"),
                    last_sale_price=mapped.get("last_sale_price"),
                )
                session.add(prop)
                inserted += 1

                if inserted >= target_count:
                    break

            await session.commit()
            logger.info(f"Inserted {inserted} properties so far (page {page})")
            page += 1

        logger.info(f"Seed complete: {inserted} properties inserted")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--bbox", default=f"{ATLANTA_BBOX[0]},{ATLANTA_BBOX[1]},{ATLANTA_BBOX[2]},{ATLANTA_BBOX[3]}")
    parser.add_argument("--count", type=int, default=500)
    args = parser.parse_args()
    min_lon, min_lat, max_lon, max_lat = map(float, args.bbox.split(","))
    asyncio.run(seed(min_lon, min_lat, max_lon, max_lat, args.count))
```

Run with:
```bash
cd backend
python -m scripts.seed_properties --count 500
```

### Step 4: Verify and Update Properties Search Endpoint

Review `backend/app/api/v1/properties.py`. The `POST /search` endpoint should perform a PostGIS spatial query. Confirm it includes:

```python
from geoalchemy2.functions import ST_Within, ST_GeomFromText

# In the search handler, if bbox is provided:
if search_params.bbox:
    min_lon, min_lat, max_lon, max_lat = search_params.bbox
    bbox_wkt = f"POLYGON(({min_lon} {min_lat}, {max_lon} {min_lat}, {max_lon} {max_lat}, {min_lon} {max_lat}, {min_lon} {min_lat}))"
    query = query.where(
        ST_Within(Property.geometry, ST_GeomFromText(bbox_wkt, 4326))
    )
```

The cache key should include all search parameters. Verify `backend/app/core/cache.py` uses MD5 hash of params — this is documented as the existing behavior.

Cache TTLs to apply per endpoint:
- `POST /search` results: `settings.CACHE_PROPERTY_SEARCH_TTL` (300s)
- `GET /{id}` detail: `settings.CACHE_PROPERTY_DETAIL_TTL` (900s)
- `GET /roofiq/{id}`, `GET /solarfit/{id}`: `settings.CACHE_PRODUCT_ANALYSIS_TTL` (1800s)

### Step 5: Update Frontend API Hook

In `frontend/lib/api/properties.ts`, confirm `searchProperties` calls `POST /api/v1/properties/search` with a `bbox` parameter. If the map viewport is available (from `useMapStore`), pass the current bounds:

```typescript
export async function searchProperties(params: PropertySearchParams): Promise<Property[]> {
  const res = await apiClient.post('/api/v1/properties/search', params)
  return res.data.properties ?? res.data
}
```

In `frontend/lib/hooks/use-properties.ts`, add viewport-aware search:
```typescript
export function useProperties(bbox?: [number, number, number, number]) {
  return useQuery(
    ['properties', bbox],
    () => searchProperties({ bbox, limit: 200 }),
    {
      staleTime: 5 * 60 * 1000,  // 5 min — matches backend cache TTL
      enabled: !!bbox,
    }
  )
}
```

### Step 6: Remove Mock Properties from Map Components

Search all frontend files that import from `mock-properties`:
```bash
grep -rn "mock-properties" frontend/
```

For each file found (expected: `interactive-map.tsx`, `map-container.tsx`, `property-markers.tsx`):
1. Remove the static import of `MOCK_PROPERTIES`
2. Replace with `useProperties(mapBounds)` from the hook
3. Pass real properties to the marker layer

In `frontend/components/map/property-markers.tsx`:
```typescript
// Before:
import { MOCK_PROPERTIES } from '@/lib/constants/mock-properties'

// After:
import { useProperties } from '@/lib/hooks/use-properties'
// Inside component:
const mapBounds = useMapStore(state => state.bounds)  // [minLon, minLat, maxLon, maxLat]
const { data: properties = [], isLoading } = useProperties(mapBounds)
```

### Step 7: Add Map Bounds to Zustand Store

Edit `frontend/lib/stores/map-store.ts` — add:
```typescript
bounds: [number, number, number, number] | null
setBounds: (bounds: [number, number, number, number]) => void
```

In `frontend/components/map/interactive-map.tsx`, listen to `onMoveEnd` from react-map-gl and call `setBounds(map.getBounds().toArray().flat())`.

### Step 8: Deprecate and Remove mock-properties.ts

Once live data flows end-to-end (seed script run, frontend using API):
1. Verify no imports remain: `grep -rn "mock-properties" frontend/` returns no results
2. Delete `frontend/lib/constants/mock-properties.ts`
3. Add a note to `CLAUDE.md`: "mock-properties.ts removed — all property data comes from POST /api/v1/properties/search"

### Property Data File Manifest

| Action | File Path | Description |
|--------|-----------|-------------|
| EDIT | `backend/app/core/config.py` | Add ATTOM_API_KEY, ATTOM_BASE_URL, BATCHDATA_API_KEY |
| CREATE | `backend/app/services/attom_service.py` | ATTOM API client and data mapper |
| CREATE | `backend/scripts/seed_properties.py` | One-time seed script using ATTOM |
| EDIT | `backend/app/api/v1/properties.py` | Confirm PostGIS ST_Within query and cache TTLs |
| EDIT | `frontend/lib/api/properties.ts` | Confirm searchProperties sends bbox |
| EDIT | `frontend/lib/hooks/use-properties.ts` | Add viewport-aware bbox hook |
| EDIT | `frontend/lib/stores/map-store.ts` | Add bounds state |
| EDIT | `frontend/components/map/interactive-map.tsx` | onMoveEnd -> setBounds |
| EDIT | `frontend/components/map/property-markers.tsx` | Replace MOCK_PROPERTIES with useProperties hook |
| DELETE | `frontend/lib/constants/mock-properties.ts` | Remove after live data verified |

### Property Data External Dependencies

| Dependency | Purpose |
|------------|---------|
| `ATTOM_API_KEY` | ATTOM property data API — https://api.developer.attomdata.com |
| `httpx` | Async HTTP client for ATTOM requests |
| `shapely>=2.0` | Point/polygon geometry for PostGIS seeding |
| PostGIS | `ST_Within`, `ST_GeomFromText` — already required by existing Property model |

### Property Data Verification Checklist

- [ ] `python -m scripts.seed_properties --count 100` inserts 100 rows into `properties` table
- [ ] `SELECT COUNT(*), ST_IsValid(geometry::geometry) FROM properties GROUP BY 2` shows all geometries valid
- [ ] `POST /api/v1/properties/search` with Atlanta bbox returns real properties (not empty)
- [ ] Second identical request is served from Redis cache (check logs for "cache hit")
- [ ] Frontend map displays property markers after seed
- [ ] `grep -rn "mock-properties" frontend/` returns no results after cleanup
- [ ] `frontend/lib/constants/mock-properties.ts` deleted
- [ ] Map viewport change triggers new search query with updated bbox
- [ ] Property detail (`GET /api/v1/properties/{id}`) works for a seeded property ID

---

## Section 3: Web Scraping via Firecrawl

Web scraping for PermitScope, property data enrichment, and county portal data extraction. Firecrawl handles static pages and JS-rendered SPAs alike.

### Core Commands

| Command | When to Use |
|---------|-------------|
| `search` | Find pages on a topic without a specific URL |
| `scrape` | Extract content from a known URL |
| `map` | Locate specific subpages within a site |
| `crawl` | Bulk extract multiple pages from a site section |
| `browser` | Interact with pages requiring clicks, forms, or pagination |
| `download` | Save entire sites as local files |

### Usage Pattern

1. Start with `search` for discovery
2. Use `scrape` for single known pages
3. Escalate to `browser` when content requires clicks, form fills, pagination, or login
4. Use `crawl` for bulk extraction from a site section

### Best Practices

- Quote URLs in commands — shell interprets `?` and `&` as special characters
- Store results in `.firecrawl/` directory using `-o` flag
- Check authentication status via `firecrawl --status` and monitor remaining credits before large operations
- Run independent operations in parallel up to the concurrency limit
- Avoid re-scraping URLs already fetched by `search --scrape`
- Use naming conventions like `.firecrawl/search-{query}.json`
- For large output files, use `grep` or `head` for incremental access — avoid reading entire files at once

### PermitScope — County Permit Portal Scraping

```python
# backend/app/tasks/permitscope_tasks.py
import subprocess
import json
from pathlib import Path

@celery_app.task
def scrape_county_permits(property_id: str, county: str, address: str):
    """Scrape county permit portal for recent permit activity."""

    # Step 1: Search for the county permit portal page
    search_result = subprocess.run([
        "firecrawl", "search",
        f"{county} county building permits {address}",
        "-o", f".firecrawl/permits-{property_id}.json",
        "--scrape"
    ], capture_output=True, text=True)

    # Step 2: Scrape known portal URL if available
    portal_url = get_county_portal_url(county)
    if portal_url:
        subprocess.run([
            "firecrawl", "scrape",
            f'"{portal_url}/search?address={address}"',
            "--formats", "json",
            "-o", f".firecrawl/permit-detail-{property_id}.json"
        ], capture_output=True, text=True)

    # Step 3: Parse and normalize to Maptelli permit schema
    permits = parse_permit_output(f".firecrawl/permit-detail-{property_id}.json")
    store_permitscope_result(property_id, permits)


def parse_permit_output(filepath: str) -> list[dict]:
    """Normalize scraped permit data to PermitScope schema."""
    with open(filepath) as f:
        raw = json.load(f)

    return [
        {
            "permit_number": p.get("permit_number") or p.get("id"),
            "permit_type": p.get("type") or p.get("permit_type"),
            "status": p.get("status"),
            "issue_date": p.get("issue_date") or p.get("issued"),
            "description": p.get("description") or p.get("work_description"),
            "contractor": p.get("contractor"),
            "valuation": p.get("valuation") or p.get("estimated_cost"),
        }
        for p in raw.get("permits", raw.get("results", []))
    ]
```

### Browser Automation for Login-Required Portals

```python
@celery_app.task
def scrape_authenticated_portal(property_id: str, portal_url: str):
    """Handle permit portals requiring login or JS interaction."""
    # Use browser command for click/form-fill flows
    subprocess.run([
        "firecrawl", "browser",
        f'"{portal_url}"',
        "--action", "click:#search-btn",
        "--wait", "2000",
        "-o", f".firecrawl/browser-{property_id}.json"
    ], capture_output=True, text=True)
```

### Property Data Enrichment from Listing Sites

```python
@celery_app.task
def enrich_property_from_listing_sites(property_id: str, address: str):
    """Supplement ATTOM data with public listing site data."""
    # Map the site first to find relevant subpages
    subprocess.run([
        "firecrawl", "map",
        "https://www.zillow.com",
        "--search", f'"{address}"',
        "-o", f".firecrawl/map-{property_id}.json"
    ], capture_output=True, text=True)

    # Then scrape the specific property page
    property_url = extract_property_url(f".firecrawl/map-{property_id}.json")
    if property_url:
        subprocess.run([
            "firecrawl", "scrape",
            f'"{property_url}"',
            "--formats", "json",
            "-o", f".firecrawl/listing-{property_id}.json"
        ], capture_output=True, text=True)
```

### Rate Limiting and Compliance

- Respect `robots.txt` on all target sites
- Default to **1 request/second** for county portals
- Monitor credit usage: `firecrawl --status`
- Cache scraped results in Redis (TTL: 24h for permit data, 1h for listings)
- Store raw output before parsing — useful for debugging schema changes

### PermitScope Schema (Target Output)

```python
# Maps to PermitScopeAnalysis.recent_permits JSONB column
permit_schema = {
    "permit_number": str,
    "permit_type": str,          # "electrical", "plumbing", "roofing", etc.
    "status": str,               # "issued", "finaled", "expired", "pending"
    "issue_date": str,           # ISO date
    "description": str,
    "contractor": str | None,
    "valuation": float | None,   # estimated job cost
}
```

### Firecrawl Installation

```bash
npm install -g firecrawl-cli
# or
pip install firecrawl-py
```

API key env var: `FIRECRAWL_API_KEY`

---

## Section 4: Dev Database Seeding

Populates the development PostgreSQL/PostGIS database with realistic fixture data: 500+ properties distributed across four US metros, AI analysis records for every AI product, three example territories, and two saved searches with active alerts. Produces a deterministic, reproducible dataset that exercises all map layers and dashboard features without requiring real property data.

### Trigger Conditions

- Setting up a fresh development environment for the first time
- After running database migrations to a clean schema
- When the map or dashboard shows no data and the backend is confirmed running
- When a new AI product (e.g., LotWatch) is added and needs seed data for testing
- When the seed script itself is being created or modified

### Pre-Read Required Files

Read these files before writing any seed data to ensure field names and types match exactly:
- `backend/app/models/property.py`
- `backend/app/models/territory.py`
- `backend/app/models/saved_search.py`
- `backend/app/core/database.py` — for the async session factory
- `backend/app/core/config.py` — for the DATABASE_URL setting

### Seed Script: `backend/scripts/seed_properties.py`

The script runs standalone via `python seed_properties.py` from the `backend/scripts/` directory. It does not import the FastAPI app — only the SQLAlchemy models, session factory, and config.

**Metro coordinate centroids (lat, lon):**
```python
METROS = [
    # (name, center_lat, center_lon, count)
    ("Phoenix, AZ",  33.4484, -112.0740, 150),
    ("Dallas, TX",   32.7767,  -96.7970, 150),
    ("Denver, CO",   39.7392, -104.9903, 100),
    ("Atlanta, GA",  33.7490,  -84.3880, 100),
]
```

**Property generation — spread around each centroid:**
Use normally distributed offsets (stddev ~0.08 degrees, approximately 8 km radius):
```python
import random, math
def random_offset(stddev=0.08):
    return random.gauss(0, stddev)
```

**Type distribution:** 70% residential, 30% commercial — use `random.choices(['residential', 'commercial'], weights=[70, 30])`.

**PostGIS geometry:** Generate a small polygon (roughly 30m x 15m) from the lat/lon centroid. Use `ST_GeomFromText` with SRID 4326:
```python
from geoalchemy2.elements import WKTElement

def make_property_polygon(lat: float, lon: float) -> WKTElement:
    # delta degrees for ~30m x ~15m at mid-latitudes
    dlat = 0.000135   # ~15m
    dlon = 0.000270   # ~30m
    wkt = (
        f"POLYGON(("
        f"{lon - dlon} {lat - dlat}, "
        f"{lon + dlon} {lat - dlat}, "
        f"{lon + dlon} {lat + dlat}, "
        f"{lon - dlon} {lat + dlat}, "
        f"{lon - dlon} {lat - dlat}"
        f"))"
    )
    return WKTElement(wkt, srid=4326)
```

**Realistic price ranges by type:**
- residential: $180,000 - $850,000
- commercial: $400,000 - $3,200,000

### AI Analysis Seed Data

For every property generated, create the corresponding analysis records.

**RoofIQ — condition distribution:**
```python
ROOFIQ_CONDITIONS = random.choices(
    ['excellent', 'good', 'fair', 'poor'],
    weights=[30, 40, 20, 10]
)
```
Realistic cost ranges by condition:
- excellent: repair $500-$2,000; replace $12,000-$18,000
- good: repair $1,500-$5,000; replace $14,000-$22,000
- fair: repair $4,000-$10,000; replace $16,000-$28,000
- poor: repair $8,000-$18,000; replace $20,000-$38,000

**SolarFit — score correlated with latitude:**
Lower latitudes (Phoenix, Dallas) get more sun. Score formula:
```python
def solar_score(lat: float) -> int:
    # Phoenix (33 deg) -> ~85, Denver (40 deg) -> ~72, Atlanta (33 deg) -> ~80, Dallas (33 deg) -> ~83
    base = max(40, 110 - int(lat * 0.8))
    jitter = random.randint(-8, 8)
    return max(0, min(100, base + jitter))
```

**DrivewayPro — condition distribution:**
```python
DRIVEWAY_CONDITIONS = random.choices(
    ['excellent', 'good', 'fair', 'poor'],
    weights=[20, 45, 25, 10]
)
```
Cost ranges: similar scale to RoofIQ but smaller (driveways cost less than roofs).

**PermitScope — permit history JSONB:**
```python
def random_permit_history() -> list[dict]:
    permit_types = ['roof_replacement', 'solar_install', 'addition', 'electrical', 'plumbing', 'hvac']
    count = random.randint(0, 5)
    return [
        {
            "permit_number": f"BP-{random.randint(2015, 2024)}-{random.randint(10000, 99999)}",
            "type": random.choice(permit_types),
            "year": random.randint(2015, 2024),
            "value": random.randint(2000, 75000),
            "status": random.choice(["finaled", "finaled", "active"])
        }
        for _ in range(count)
    ]
```

**Activity score:** `len(permit_history) * 18 + random.randint(0, 10)` capped at 100.

### Example Territories

Create three territories using downtown polygon coordinates with `ST_GeomFromText` (SRID 4326):

```python
TERRITORIES = [
    {
        "name": "Downtown Phoenix Core",
        "type": "polygon",
        "geometry": "POLYGON((-112.085 33.442, -112.063 33.442, -112.063 33.455, -112.085 33.455, -112.085 33.442))"
    },
    {
        "name": "Dallas Uptown",
        "type": "polygon",
        "geometry": "POLYGON((-96.810 32.790, -96.790 32.790, -96.790 32.805, -96.810 32.805, -96.810 32.790))"
    },
    {
        "name": "Denver LoDo",
        "type": "polygon",
        "geometry": "POLYGON((-105.005 39.748, -104.990 39.748, -104.990 39.758, -105.005 39.758, -105.005 39.748))"
    }
]
```

### Saved Searches

Create two saved searches with different filter combinations and active alert configurations:

```python
SAVED_SEARCHES = [
    {
        "name": "Phoenix Residential Under $400k",
        "filters": {
            "property_type": "residential",
            "max_price": 400000,
            "metro": "Phoenix, AZ",
            "roofiq_condition": ["good", "excellent"]
        },
        "alert_frequency": "daily",
        "alert_active": True
    },
    {
        "name": "Dallas High Solar Score",
        "filters": {
            "metro": "Dallas, TX",
            "min_solarfit_score": 75,
            "property_type": "residential"
        },
        "alert_frequency": "weekly",
        "alert_active": True
    }
]
```

### Seed Runner Logic

The script uses `asyncio.run()` with an async function that:
1. Creates the async engine from `DATABASE_URL` env var
2. Drops and recreates PostGIS extension if needed: `CREATE EXTENSION IF NOT EXISTS postgis`
3. Inserts properties in batches of 50 using `session.bulk_save_objects()` or `session.execute(insert(...))`
4. Inserts analysis records in matching batches
5. Inserts territories
6. Inserts saved searches
7. Commits once at the end
8. Prints the seed summary

Run the script:
```bash
cd /c/Users/Andrew/DEVELLO/maptelli/backend
python scripts/seed_properties.py
```

### Expected Output

```
=== Maptelli Development Seed ===

Connecting to database...
Seeding properties...
  Phoenix, AZ  ->  150 properties
  Dallas, TX   ->  150 properties
  Denver, CO   ->  100 properties
  Atlanta, GA  ->  100 properties

Seeding AI analysis data...
  RoofIQ:     500 records  (excellent: 153, good: 199, fair: 98, poor: 50)
  SolarFit:   500 records  (avg score: 79.3)
  DrivewayPro: 500 records
  PermitScope: 500 records (avg permits: 2.4)

Seeding territories...
  Downtown Phoenix Core
  Dallas Uptown
  Denver LoDo

Seeding saved searches...
  Phoenix Residential Under $400k  (alert: daily)
  Dallas High Solar Score          (alert: weekly)

=== Seed complete ===
  properties:    500
  territories:     3
  saved searches:  2
  total time:   4.2s
```

### Seed Script Files

**READ (before writing):**
- `backend/app/models/property.py`
- `backend/app/models/territory.py`
- `backend/app/models/saved_search.py`
- `backend/app/core/database.py`
- `backend/app/core/config.py`

**CREATE:**
- `backend/scripts/seed_properties.py` — standalone seed script
- `backend/scripts/__init__.py` — empty init if directory is new

### Common Issues and Fixes

**`asyncpg` connection refused:**
The PostgreSQL service must be running before the seed script executes. Start it with Docker: `docker compose up -d postgres` from the `infrastructure/` directory. Confirm `DATABASE_URL` is set in the environment or `.env` file.

**`postgis` extension not found:**
Run `CREATE EXTENSION IF NOT EXISTS postgis;` in the database before inserting geometry columns. The seed script should include this as its first operation via `await session.execute(text("CREATE EXTENSION IF NOT EXISTS postgis"))`.

**`WKTElement` import error:**
`WKTElement` is in `geoalchemy2.elements`. If the import fails, check that `geoalchemy2` is installed: `pip install geoalchemy2`. It must be in `backend/requirements.txt`.

**Seed script creates duplicate data on re-run:**
Add a guard at the top: `result = await session.execute(select(func.count()).select_from(Property))` — if count > 0, print "Database already seeded. Use --force to reseed." and exit. With `--force`, truncate the relevant tables first.

**Properties not visible on map after seeding:**
The frontend property search hits `/api/v1/properties/search` which uses cached Redis results. If the cache is warm from a previous empty-DB run, flush it: `redis-cli FLUSHDB` or restart the Redis container. The 5min TTL will naturally expire otherwise.

**Solar scores unexpectedly low for Phoenix:**
Verify the `solar_score()` formula uses the property's actual `lat` value, not the metro centroid. Each property has a slightly offset lat from the centroid, which should produce a slightly varied score — a 1-2 point spread is expected.

---

## Rollback Guidance

**Bulk import endpoint changes**: If the hardened bulk import breaks existing CSV uploads, the most common cause is stricter column validation. Temporarily relax the validation by removing newly required columns from the validator allowlist, or restore the original `bulk_import.py` from git:

```bash
git checkout HEAD -- backend/app/api/v1/bulk_import.py
```

**Imported property data**: Properties imported via CSV are regular DB rows. To remove a batch of imported properties:

```sql
-- Delete properties imported after a specific timestamp (run via postgres MCP or psql)
DELETE FROM properties WHERE created_at > '2025-03-17T00:00:00';
```

**Dev seed data**: The seed script is idempotent when run without `--force`. To clear all seed data:

```bash
# Docker Compose: full DB reset
docker compose down -v && docker compose up -d postgres
cd backend && alembic upgrade head  # Re-apply migrations

# Or targeted delete via psql
docker compose exec postgres psql -U postgres -d maptelli -c "TRUNCATE properties CASCADE;"
```
