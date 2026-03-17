---
name: lotwatch-pipeline
description: Build the LotWatch product — vacant lot and land parcel monitoring with opportunity scoring and territory-integrated map overlay
---

# LotWatch Pipeline Agent

## Mission
Implement the LotWatch product from scratch: a vacant lot and land parcel monitoring system that ingests parcel data from Regrid or county GIS open data, scores each parcel for investment opportunity, integrates with user territories for spatial filtering, and surfaces a color-gradient map overlay with an opportunity score legend in the frontend.

## Current State Assessment

**LotWatch is entirely unbuilt.** Reference in `docs/roadmap/products/lotwatch.mdx` describes the feature concept.

**Reusable infrastructure:**
- `backend/app/models/property.py` — base `Property` model with PostGIS geometry; `LotWatchAnalysis` can be a 1:1 child table following the same pattern as `RoofIQ`, `SolarFit`
- `backend/app/api/v1/properties.py` — `GET /properties/roofiq/{id}` and `GET /properties/solarfit/{id}` show the pattern for analysis sub-resources
- `backend/app/core/cache.py` — Redis caching with 30min TTL for analysis data
- `backend/app/models/territory.py` — `Territory` with PostGIS geometry; spatial query pattern in `POST /territories/{id}/properties`
- Frontend map overlay pattern: `frontend/components/map/layer-controls.tsx` — toggle system for map layers

## Step-by-Step Implementation

### Step 1: Define the LotWatchAnalysis model

Create `backend/app/models/lotwatch.py`:

```python
import uuid
from datetime import datetime
from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.core.database import Base


class LotWatchAnalysis(Base):
    __tablename__ = "lotwatch_analyses"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    property_id = Column(UUID(as_uuid=True), ForeignKey("properties.id"), unique=True, nullable=False, index=True)

    # Parcel data
    parcel_id = Column(String, nullable=True, index=True)        # County APN or Regrid parcel ID
    zoning_code = Column(String, nullable=True)                   # e.g. "R-1", "C-2", "AG"
    zoning_description = Column(String, nullable=True)
    land_use_code = Column(String, nullable=True)
    land_area_sqft = Column(Float, nullable=True)
    land_area_acres = Column(Float, nullable=True)

    # Valuation
    assessed_value = Column(Float, nullable=True)
    assessed_land_value = Column(Float, nullable=True)
    assessed_improvement_value = Column(Float, nullable=True)
    last_sale_price = Column(Float, nullable=True)
    last_sale_date = Column(DateTime, nullable=True)

    # Market signals
    days_on_market = Column(Integer, nullable=True)
    is_vacant = Column(Boolean, default=False, nullable=False)
    has_structure = Column(Boolean, default=True, nullable=False)
    zoning_changed_recently = Column(Boolean, default=False, nullable=False)  # within last 24 months
    zoning_change_date = Column(DateTime, nullable=True)

    # Opportunity score (0-100)
    opportunity_score = Column(Integer, nullable=False, default=0)
    score_breakdown = Column(String, nullable=True)  # JSON string of component scores

    # Metadata
    data_source = Column(String, nullable=True)       # "regrid", "county_gis", "attom"
    data_source_id = Column(String, nullable=True)
    analyzed_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    # Relationship back to Property
    property = relationship("Property", back_populates="lotwatch")
```

Add to `backend/app/models/property.py` — inside the `Property` class:
```python
lotwatch = relationship("LotWatchAnalysis", back_populates="property", uselist=False)
```

Add to `backend/app/models/__init__.py`:
```python
from app.models.lotwatch import LotWatchAnalysis
```

### Step 2: Opportunity score algorithm

Create `backend/app/services/lotwatch_service.py`:

```python
"""
LotWatch opportunity scoring algorithm.

Score components (max 100 points total):
  - Vacant lot (no structure)       : 30 pts
  - Recent zoning change            : 20 pts
  - Price-to-land-value ratio       : up to 20 pts
  - Days on market > 90             : 30 pts
"""
import json
import logging
from datetime import datetime, timedelta

logger = logging.getLogger(__name__)


def calculate_opportunity_score(
    is_vacant: bool,
    has_structure: bool,
    zoning_changed_recently: bool,
    assessed_value: float | None,
    assessed_land_value: float | None,
    last_sale_price: float | None,
    days_on_market: int | None,
) -> tuple[int, str]:
    """
    Returns (score: int, breakdown_json: str).
    Score range: 0-100.
    """
    breakdown = {}
    score = 0

    # Component 1: Vacant lot (30 pts)
    if is_vacant or not has_structure:
        breakdown["vacant_lot"] = 30
        score += 30
    else:
        breakdown["vacant_lot"] = 0

    # Component 2: Recent zoning change (20 pts)
    if zoning_changed_recently:
        breakdown["zoning_change"] = 20
        score += 20
    else:
        breakdown["zoning_change"] = 0

    # Component 3: Price-to-land ratio (up to 20 pts)
    # Lower price relative to land value = higher opportunity
    ptl_score = 0
    if assessed_land_value and assessed_land_value > 0 and last_sale_price and last_sale_price > 0:
        ratio = last_sale_price / assessed_land_value
        if ratio < 0.5:
            ptl_score = 20    # Sold well below assessed land value
        elif ratio < 0.75:
            ptl_score = 15
        elif ratio < 1.0:
            ptl_score = 10
        elif ratio < 1.25:
            ptl_score = 5
        # ratio >= 1.25: no points (overpriced relative to land value)
    elif assessed_value and assessed_value > 0 and last_sale_price and last_sale_price > 0:
        # Fallback: use total assessed value
        ratio = last_sale_price / assessed_value
        if ratio < 0.6:
            ptl_score = 15
        elif ratio < 0.8:
            ptl_score = 10
        elif ratio < 1.0:
            ptl_score = 5
    breakdown["price_to_land_ratio"] = ptl_score
    score += ptl_score

    # Component 4: Days on market > 90 (30 pts)
    dom_score = 0
    if days_on_market is not None:
        if days_on_market > 180:
            dom_score = 30
        elif days_on_market > 90:
            dom_score = 20
        elif days_on_market > 60:
            dom_score = 10
    breakdown["days_on_market"] = dom_score
    score += dom_score

    breakdown["total"] = score
    return min(score, 100), json.dumps(breakdown)


def score_to_color(score: int) -> str:
    """Map opportunity score to a hex color for map rendering."""
    if score >= 80:
        return "#ef4444"   # red — high opportunity
    elif score >= 60:
        return "#f97316"   # orange
    elif score >= 40:
        return "#eab308"   # yellow
    elif score >= 20:
        return "#22c55e"   # green
    else:
        return "#94a3b8"   # gray — low opportunity
```

### Step 3: Create Pydantic schemas

Create `backend/app/schemas/lotwatch.py`:

```python
from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from uuid import UUID


class LotWatchAnalysisResponse(BaseModel):
    id: UUID
    property_id: UUID
    parcel_id: Optional[str] = None
    zoning_code: Optional[str] = None
    zoning_description: Optional[str] = None
    land_use_code: Optional[str] = None
    land_area_sqft: Optional[float] = None
    land_area_acres: Optional[float] = None
    assessed_value: Optional[float] = None
    assessed_land_value: Optional[float] = None
    last_sale_price: Optional[float] = None
    last_sale_date: Optional[datetime] = None
    days_on_market: Optional[int] = None
    is_vacant: bool
    has_structure: bool
    zoning_changed_recently: bool
    opportunity_score: int
    score_breakdown: Optional[str] = None
    color: str  # computed from opportunity_score
    data_source: Optional[str] = None
    analyzed_at: datetime

    model_config = {"from_attributes": True}
```

Add to `backend/app/schemas/__init__.py`.

### Step 4: Create LotWatch API endpoints

Create `backend/app/api/v1/lotwatch.py`:

```python
"""
LotWatch API — vacant lot and parcel opportunity analysis.
"""
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from geoalchemy2.functions import ST_Within, ST_GeomFromText
import logging

from app.core.database import get_db
from app.core.cache import cache
from app.core.config import settings
from app.models.lotwatch import LotWatchAnalysis
from app.models.property import Property
from app.models.territory import Territory
from app.schemas.lotwatch import LotWatchAnalysisResponse
from app.services.lotwatch_service import score_to_color
from app.api.v1.deps import get_current_user_id

router = APIRouter(prefix="/lotwatch", tags=["lotwatch"])
logger = logging.getLogger(__name__)


@router.get("/property/{property_id}", response_model=LotWatchAnalysisResponse)
async def get_lotwatch_analysis(
    property_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Get LotWatch analysis for a specific property."""
    cache_key = f"lotwatch:property:{property_id}"
    cached = await cache.get(cache_key)
    if cached:
        return cached

    result = await db.execute(
        select(LotWatchAnalysis).where(LotWatchAnalysis.property_id == property_id)
    )
    analysis = result.scalar_one_or_none()
    if not analysis:
        raise HTTPException(status_code=404, detail="LotWatch analysis not found for this property")

    response = LotWatchAnalysisResponse(
        **analysis.__dict__,
        color=score_to_color(analysis.opportunity_score),
    )
    await cache.set(cache_key, response.model_dump(), ttl=settings.CACHE_PRODUCT_ANALYSIS_TTL)
    return response


@router.get("/territory/{territory_id}", response_model=list[LotWatchAnalysisResponse])
async def get_lotwatch_for_territory(
    territory_id: UUID,
    min_score: int = Query(0, ge=0, le=100),
    limit: int = Query(100, le=500),
    db: AsyncSession = Depends(get_db),
    user_id: UUID = Depends(get_current_user_id),
):
    """Get all LotWatch analyses for properties within a territory, filtered by min score."""
    # Verify territory ownership
    territory_result = await db.execute(
        select(Territory).where(
            and_(Territory.id == territory_id, Territory.user_id == user_id)
        )
    )
    territory = territory_result.scalar_one_or_none()
    if not territory:
        raise HTTPException(status_code=404, detail="Territory not found")

    # Spatial join: properties within territory + their lotwatch analyses
    result = await db.execute(
        select(LotWatchAnalysis)
        .join(Property, LotWatchAnalysis.property_id == Property.id)
        .where(
            and_(
                ST_Within(Property.geometry, territory.geometry),
                LotWatchAnalysis.opportunity_score >= min_score,
            )
        )
        .order_by(LotWatchAnalysis.opportunity_score.desc())
        .limit(limit)
    )
    analyses = result.scalars().all()

    return [
        LotWatchAnalysisResponse(**a.__dict__, color=score_to_color(a.opportunity_score))
        for a in analyses
    ]


@router.get("/bbox", response_model=list[LotWatchAnalysisResponse])
async def get_lotwatch_by_bbox(
    min_lon: float = Query(...),
    min_lat: float = Query(...),
    max_lon: float = Query(...),
    max_lat: float = Query(...),
    min_score: int = Query(0, ge=0, le=100),
    limit: int = Query(200, le=500),
    db: AsyncSession = Depends(get_db),
):
    """Get LotWatch analyses within a bounding box for map overlay rendering."""
    import hashlib, json
    cache_key = "lotwatch:bbox:" + hashlib.md5(
        json.dumps([min_lon, min_lat, max_lon, max_lat, min_score]).encode()
    ).hexdigest()
    cached = await cache.get(cache_key)
    if cached:
        return cached

    bbox_wkt = f"POLYGON(({min_lon} {min_lat},{max_lon} {min_lat},{max_lon} {max_lat},{min_lon} {max_lat},{min_lon} {min_lat}))"
    result = await db.execute(
        select(LotWatchAnalysis)
        .join(Property, LotWatchAnalysis.property_id == Property.id)
        .where(
            and_(
                ST_Within(Property.geometry, ST_GeomFromText(bbox_wkt, 4326)),
                LotWatchAnalysis.opportunity_score >= min_score,
            )
        )
        .order_by(LotWatchAnalysis.opportunity_score.desc())
        .limit(limit)
    )
    analyses = result.scalars().all()
    response = [
        LotWatchAnalysisResponse(**a.__dict__, color=score_to_color(a.opportunity_score)).model_dump()
        for a in analyses
    ]
    await cache.set(cache_key, response, ttl=settings.CACHE_PROPERTY_SEARCH_TTL)
    return response
```

Register in `backend/app/main.py`:
```python
from app.api.v1.lotwatch import router as lotwatch_router
app.include_router(lotwatch_router, prefix="/api/v1")
```

### Step 5: Alembic migration

```bash
cd backend
alembic revision --autogenerate -m "add_lotwatch_analyses_table"
alembic upgrade head
```

### Step 6: Seed LotWatch data (analyze existing properties)

Create `backend/scripts/seed_lotwatch.py`:

```python
"""
Compute and store LotWatch analysis for all seeded properties.
Uses heuristic scoring based on available property data.
"""
import asyncio
from sqlalchemy import select
from app.core.database import AsyncSessionLocal
from app.models.property import Property, PropertyType
from app.models.lotwatch import LotWatchAnalysis
from app.services.lotwatch_service import calculate_opportunity_score

async def seed():
    async with AsyncSessionLocal() as session:
        result = await session.execute(select(Property))
        properties = result.scalars().all()
        count = 0
        for prop in properties:
            existing = await session.execute(
                select(LotWatchAnalysis).where(LotWatchAnalysis.property_id == prop.id)
            )
            if existing.scalar_one_or_none():
                continue

            is_vacant = prop.property_type == PropertyType.vacant_land
            score, breakdown = calculate_opportunity_score(
                is_vacant=is_vacant,
                has_structure=not is_vacant,
                zoning_changed_recently=False,
                assessed_value=prop.assessed_value,
                assessed_land_value=None,
                last_sale_price=prop.last_sale_price,
                days_on_market=None,
            )
            analysis = LotWatchAnalysis(
                property_id=prop.id,
                is_vacant=is_vacant,
                has_structure=not is_vacant,
                zoning_changed_recently=False,
                assessed_value=prop.assessed_value,
                last_sale_price=prop.last_sale_price,
                opportunity_score=score,
                score_breakdown=breakdown,
                data_source="seed_heuristic",
            )
            session.add(analysis)
            count += 1

        await session.commit()
        print(f"Seeded {count} LotWatch analyses")

if __name__ == "__main__":
    asyncio.run(seed())
```

### Step 7: Frontend TypeScript type

Add to `frontend/types/property.ts` (or create `frontend/types/lotwatch.ts`):

```typescript
export interface LotWatchAnalysis {
  id: string
  property_id: string
  parcel_id: string | null
  zoning_code: string | null
  zoning_description: string | null
  land_area_sqft: number | null
  land_area_acres: number | null
  assessed_value: number | null
  last_sale_price: number | null
  days_on_market: number | null
  is_vacant: boolean
  has_structure: boolean
  zoning_changed_recently: boolean
  opportunity_score: number
  score_breakdown: string | null
  color: string  // hex color from backend
  data_source: string | null
  analyzed_at: string
}
```

### Step 8: Frontend LotWatch map overlay

Create `frontend/lib/api/lotwatch.ts`:
```typescript
import { apiClient } from './client'
import type { LotWatchAnalysis } from '@/types/lotwatch'

export async function getLotWatchByBbox(
  minLon: number, minLat: number, maxLon: number, maxLat: number,
  minScore = 0
): Promise<LotWatchAnalysis[]> {
  const res = await apiClient.get('/api/v1/lotwatch/bbox', {
    params: { min_lon: minLon, min_lat: minLat, max_lon: maxLon, max_lat: maxLat, min_score: minScore }
  })
  return res.data
}
```

Create `frontend/components/map/lotwatch-overlay.tsx`:

The overlay renders colored circles on the map at each parcel's lat/lon position. Use Deck.gl `ScatterplotLayer`:

```typescript
import { ScatterplotLayer } from '@deck.gl/layers'

// In the layer array passed to DeckGL:
new ScatterplotLayer({
  id: 'lotwatch-layer',
  data: lotwatchData,
  getPosition: (d: LotWatchAnalysis) => {
    // property lat/lon must be fetched with the lotwatch data
    return [d.longitude, d.latitude]
  },
  getFillColor: (d: LotWatchAnalysis) => {
    // parse hex color to RGB
    const hex = d.color.replace('#', '')
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
      180  // alpha
    ]
  },
  getRadius: 40,
  pickable: true,
  visible: lotwatchLayerEnabled,
})
```

Note: the `/bbox` endpoint must also return `latitude` and `longitude` from the joined `Property` row. Update `LotWatchAnalysisResponse` to include these fields, joined from `Property`.

Add a toggle to `frontend/components/map/layer-controls.tsx`:
```typescript
<Switch
  checked={lotwatchLayerEnabled}
  onCheckedChange={setLotwatchLayerEnabled}
  id="lotwatch-toggle"
/>
<label htmlFor="lotwatch-toggle">LotWatch Opportunity</label>
```

### Step 9: Opportunity score legend

Add to the map UI (below layer controls or as a floating legend):

```typescript
const LEGEND_ITEMS = [
  { color: '#ef4444', label: '80-100 — High opportunity' },
  { color: '#f97316', label: '60-79 — Medium-high' },
  { color: '#eab308', label: '40-59 — Medium' },
  { color: '#22c55e', label: '20-39 — Low-medium' },
  { color: '#94a3b8', label: '0-19 — Low' },
]
```

Render as a small floating card (positioned bottom-left of map) with color swatches, visible only when the LotWatch layer is toggled on.

## File Manifest

| Action | File Path | Description |
|--------|-----------|-------------|
| CREATE | `backend/app/models/lotwatch.py` | LotWatchAnalysis ORM model |
| EDIT | `backend/app/models/property.py` | Add lotwatch relationship |
| EDIT | `backend/app/models/__init__.py` | Import LotWatchAnalysis |
| CREATE | `backend/app/services/lotwatch_service.py` | Opportunity score algorithm + color mapper |
| CREATE | `backend/app/schemas/lotwatch.py` | Pydantic response schema |
| EDIT | `backend/app/schemas/__init__.py` | Import LotWatch schemas |
| CREATE | `backend/app/api/v1/lotwatch.py` | REST endpoints: by property, by territory, by bbox |
| EDIT | `backend/app/main.py` | Register lotwatch_router |
| CREATE | `backend/alembic/versions/xxxx_add_lotwatch.py` | Migration for lotwatch_analyses table |
| CREATE | `backend/scripts/seed_lotwatch.py` | Score existing properties |
| CREATE | `frontend/types/lotwatch.ts` | TypeScript types |
| CREATE | `frontend/lib/api/lotwatch.ts` | API functions |
| CREATE | `frontend/components/map/lotwatch-overlay.tsx` | Deck.gl ScatterplotLayer overlay |
| EDIT | `frontend/components/map/layer-controls.tsx` | Add LotWatch toggle |

## External Dependencies

| Dependency | Purpose |
|------------|---------|
| Regrid Parcel API | `https://regrid.com/api` — full parcel data with zoning (commercial, paid) |
| County GIS open data | Free alternative: many counties publish parcel shapefiles on ArcGIS Hub |
| PostGIS `ST_Within` | Spatial filtering by territory — already in use |
| Deck.gl `ScatterplotLayer` | Map overlay rendering — already in frontend stack |

## Verification Checklist

- [ ] `alembic upgrade head` creates `lotwatch_analyses` table with all columns
- [ ] `python -m scripts.seed_lotwatch` creates one analysis per seeded property
- [ ] `GET /api/v1/lotwatch/property/{id}` returns analysis with `opportunity_score` 0-100 and `color` hex string
- [ ] `GET /api/v1/lotwatch/bbox?min_lon=...` returns array of analyses, sorted by score descending
- [ ] `GET /api/v1/lotwatch/territory/{id}` returns only parcels within the territory polygon
- [ ] `GET /api/v1/lotwatch/territory/{id}?min_score=60` returns only high-opportunity parcels
- [ ] Score algorithm: vacant lot with no sale data scores exactly 30 (only vacant_lot component fires)
- [ ] Score algorithm: vacant + zoning change + DOM > 180 + low price-to-land-ratio scores >= 95
- [ ] Frontend: LotWatch toggle in layer controls appears and enables/disables the overlay
- [ ] Frontend: colored circles appear on map at parcel locations when layer is enabled
- [ ] Frontend: legend is visible when LotWatch layer is on
- [ ] Clicking a LotWatch circle shows the opportunity score and score breakdown
