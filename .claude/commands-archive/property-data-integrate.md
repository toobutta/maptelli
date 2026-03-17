---
name: property-data-integrate
description: Replace mock property data with real data from ATTOM or BatchData.io, wire up PostGIS spatial search, and remove the mock-properties constant
---

# Property Data Integration Agent

## Mission
Replace `frontend/lib/constants/mock-properties.ts` with real property data flowing from an external data provider (ATTOM or BatchData.io) through the FastAPI backend's `POST /api/v1/properties/search` endpoint, stored in PostgreSQL/PostGIS and served with Redis caching. Includes a seed script for initial data load.

## Current State Assessment

**Current fake data path:**
- `frontend/lib/constants/mock-properties.ts` — 3-5 hardcoded Atlanta properties; imported directly into map components
- `frontend/components/map/` components reference this constant instead of calling the API
- `backend/app/api/v1/properties.py` — `POST /search` endpoint exists but likely returns empty results (no seed data in DB)
- `backend/app/models/property.py` — `Property` model with PostGIS geometry column
- Cache TTLs already defined in `backend/app/core/config.py`: `CACHE_PROPERTY_SEARCH_TTL=300`, `CACHE_PROPERTY_DETAIL_TTL=900`, `CACHE_PRODUCT_ANALYSIS_TTL=1800`

**Data provider options:**
- **ATTOM Data Solutions** — comprehensive US property data; requires API key; endpoints: `/property/address` (by address), `/property/snapshot` (by lat/lon bounding box). Primary choice.
- **BatchData.io** — bulk real estate data API; better for large seed loads; skip-trace and ownership data. Use as fallback.

## Step-by-Step Implementation

### Step 1: Add data provider config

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

### Step 2: Create ATTOM service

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

### Step 3: Create seed script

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

### Step 4: Verify and update the properties search endpoint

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

### Step 5: Update frontend API hook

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

### Step 6: Remove mock-properties from map components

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

### Step 7: Add map bounds to Zustand store

Edit `frontend/lib/stores/map-store.ts` — add:
```typescript
bounds: [number, number, number, number] | null
setBounds: (bounds: [number, number, number, number]) => void
```

In `frontend/components/map/interactive-map.tsx`, listen to `onMoveEnd` from react-map-gl and call `setBounds(map.getBounds().toArray().flat())`.

### Step 8: Deprecate and remove mock-properties.ts

Once live data flows end-to-end (seed script run, frontend using API):
1. Verify no imports remain: `grep -rn "mock-properties" frontend/` returns no results
2. Delete `frontend/lib/constants/mock-properties.ts`
3. Add a note to `CLAUDE.md`: "mock-properties.ts removed — all property data comes from POST /api/v1/properties/search"

## File Manifest

| Action | File Path | Description |
|--------|-----------|-------------|
| EDIT | `backend/app/core/config.py` | Add ATTOM_API_KEY, ATTOM_BASE_URL, BATCHDATA_API_KEY |
| CREATE | `backend/app/services/attom_service.py` | ATTOM API client and data mapper |
| CREATE | `backend/scripts/seed_properties.py` | One-time seed script using ATTOM |
| EDIT | `backend/app/api/v1/properties.py` | Confirm PostGIS ST_Within query and cache TTLs |
| EDIT | `frontend/lib/api/properties.ts` | Confirm searchProperties sends bbox |
| EDIT | `frontend/lib/hooks/use-properties.ts` | Add viewport-aware bbox hook |
| EDIT | `frontend/lib/stores/map-store.ts` | Add bounds state |
| EDIT | `frontend/components/map/interactive-map.tsx` | onMoveEnd → setBounds |
| EDIT | `frontend/components/map/property-markers.tsx` | Replace MOCK_PROPERTIES with useProperties hook |
| DELETE | `frontend/lib/constants/mock-properties.ts` | Remove after live data verified |

## External Dependencies

| Dependency | Purpose |
|------------|---------|
| `ATTOM_API_KEY` | ATTOM property data API — https://api.developer.attomdata.com |
| `httpx` | Async HTTP client for ATTOM requests |
| `shapely>=2.0` | Point/polygon geometry for PostGIS seeding |
| PostGIS | `ST_Within`, `ST_GeomFromText` — already required by existing Property model |

## Verification Checklist

- [ ] `python -m scripts.seed_properties --count 100` inserts 100 rows into `properties` table
- [ ] `SELECT COUNT(*), ST_IsValid(geometry::geometry) FROM properties GROUP BY 2` shows all geometries valid
- [ ] `POST /api/v1/properties/search` with Atlanta bbox returns real properties (not empty)
- [ ] Second identical request is served from Redis cache (check logs for "cache hit")
- [ ] Frontend map displays property markers after seed
- [ ] `grep -rn "mock-properties" frontend/` returns no results after cleanup
- [ ] `frontend/lib/constants/mock-properties.ts` deleted
- [ ] Map viewport change triggers new search query with updated bbox
- [ ] Property detail (`GET /api/v1/properties/{id}`) works for a seeded property ID
