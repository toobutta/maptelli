---
name: tradezone-ai-pipeline
name: tradezone-ai-pipeline
description: Build the TradeZone AI commercial market intelligence pipeline — lead scoring from property analysis signals, territory-level aggregation with PostGIS ST_Within, nightly Celery refresh, materialized PostgreSQL view, and frontend heatmap with territory score card
---
name: tradezone-ai-pipeline

# TradeZone AI Pipeline

## Context

TradeZone AI scores properties as contractor leads by combining signals from the other analysis products: roof condition (RoofIQ), permit velocity (PermitScope), driveway condition (DrivewayPro), and property age. It aggregates those scores to the Territory level so sales teams can prioritize geographic coverage.

**No `TradeZoneAnalysis` model exists yet.** This pipeline requires creating two new artifacts:
1. **`TradeZoneScore` model** — per-property lead score (stored in `tradezone_scores` table)
2. **`TerritoryTradeZone` model** — territory-level aggregates (stored in `territory_tradezone_stats` table), refreshed nightly

Both models are net-new. Follow the full scaffold pattern from `api-scaffold.md` for the backend.

**Lead scoring algorithm** (property-level, 0-100):

| Signal | Weight | Source |
|--------|--------|--------|
| Roof condition poor/fair | 0-30 pts | `RoofIQAnalysis.condition` |
| Roof age >= 15 years | 0-20 pts | `RoofIQAnalysis.age_years` |
| Last renovation permit > 5 years ago | 0-20 pts | `PermitScopeAnalysis.last_permit_date` |
| High construction permit activity | 0-15 pts | `PermitScopeAnalysis.construction_activity_score` |
| Driveway condition fair/poor | 0-15 pts | `DrivewayProAnalysis.condition` |

Properties with no analysis data still receive a score — they are scored on the signals that exist, with confidence reduced proportionally.

**Territory aggregation** (via PostGIS `ST_Within`):
- `avg_lead_score` — AVG of `TradeZoneScore.lead_score` for properties within territory
- `high_value_property_count` — COUNT where `lead_score >= 70`
- `total_scored_properties` — COUNT of all scored properties in territory
- `permit_velocity` — AVG `construction_activity_score` within territory
- `territory_id` — FK to `territories.id`

**Celery pattern** — follow `backend/app/tasks/google_ads_tasks.py` exactly. Nightly refresh task queries all territories and recomputes aggregates.

## When to Use

Invoke this skill when asked to:
- Create the TradeZone lead scoring model and service
- Build the territory-level aggregation materialized query
- Add a nightly Celery beat task for aggregate refresh
- Add a `/tradezone` route to the properties router
- Add a territory score card and lead density heatmap to the frontend

## Implementation Steps

### Step 1: Pre-flight reads

Before writing any code, read:

1. `backend/app/models/property.py` — confirm all analysis model field names (condition enums, age_years, last_permit_date, etc.)
2. `backend/app/models/territory.py` — confirm `Territory` geometry column name and type
3. `backend/app/api/v1/properties.py` lines 203-250 — route pattern to replicate
4. `backend/app/api/v1/territories.py` — confirm territory router prefix and patterns
5. `backend/app/tasks/google_ads_tasks.py` — Celery task structure
6. `backend/app/tasks/celery_app.py` — beat schedule to add nightly entry
7. `frontend/lib/stores/map-store.ts` — confirm Zustand store shape for adding tradezone layer toggle
8. `frontend/components/territory/territory-list.tsx` — confirm where to add territory score card

State all files to be created/modified before touching any file.

### Step 2: Create TradeZoneScore and TerritoryTradeZone models

**File**: `backend/app/models/tradezone.py` (new file)

```python
"""
TradeZone AI Models

Per-property lead scores and territory-level aggregations for contractor market intelligence.
"""
from sqlalchemy import Column, String, Float, Integer, DateTime, ForeignKey, DECIMAL, CheckConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid

from app.core.database import Base


class TradeZoneScore(Base):
    """Per-property contractor lead score derived from all analysis signals."""
    __tablename__ = "tradezone_scores"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    property_id = Column(UUID(as_uuid=True), ForeignKey("properties.id"), nullable=False, index=True, unique=True)

    lead_score = Column(Integer, nullable=False, index=True)  # 0-100
    confidence = Column(Integer, nullable=False)              # 0-100 (lower when signals are sparse)

    # Component scores (stored for transparency / debugging)
    roof_condition_pts = Column(Integer, default=0)    # 0-30
    roof_age_pts = Column(Integer, default=0)          # 0-20
    permit_recency_pts = Column(Integer, default=0)    # 0-20
    permit_activity_pts = Column(Integer, default=0)   # 0-15
    driveway_condition_pts = Column(Integer, default=0)  # 0-15

    # Signals present at scoring time
    signals_used = Column(Integer, default=0)          # count of non-null analysis records used

    scored_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    property = relationship("Property", back_populates="tradezone_score")

    __table_args__ = (
        CheckConstraint("lead_score >= 0 AND lead_score <= 100", name="valid_lead_score"),
        CheckConstraint("confidence >= 0 AND confidence <= 100", name="valid_tradezone_confidence"),
    )

    def __repr__(self):
        return f"<TradeZoneScore property_id={self.property_id} score={self.lead_score}>"


class TerritoryTradeZone(Base):
    """Territory-level TradeZone aggregations, refreshed nightly by Celery."""
    __tablename__ = "territory_tradezone_stats"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    territory_id = Column(UUID(as_uuid=True), ForeignKey("territories.id"), nullable=False, index=True, unique=True)

    avg_lead_score = Column(DECIMAL(5, 2))
    high_value_property_count = Column(Integer, default=0)  # lead_score >= 70
    total_scored_properties = Column(Integer, default=0)
    permit_velocity = Column(DECIMAL(5, 2))                 # avg construction_activity_score

    refreshed_at = Column(DateTime, default=datetime.utcnow)

    territory = relationship("Territory", back_populates="tradezone_stats")

    def __repr__(self):
        return f"<TerritoryTradeZone territory_id={self.territory_id} avg={self.avg_lead_score}>"
```

Add relationships on existing models:

**`backend/app/models/property.py`** — inside `Property` class, Relationships section:
```python
tradezone_score = relationship("TradeZoneScore", back_populates="property", uselist=False)
```

**`backend/app/models/territory.py`** — inside `Territory` class (read the file first to find the right location):
```python
tradezone_stats = relationship("TerritoryTradeZone", back_populates="territory", uselist=False)
```

Add to `backend/app/models/__init__.py`: export `TradeZoneScore` and `TerritoryTradeZone`.

### Step 3: Create Pydantic schemas

**File**: `backend/app/schemas/tradezone.py` (new file)

```python
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
from decimal import Decimal
from uuid import UUID


class TradeZoneScoreResponse(BaseModel):
    property_id: UUID
    lead_score: int
    confidence: int
    roof_condition_pts: int
    roof_age_pts: int
    permit_recency_pts: int
    permit_activity_pts: int
    driveway_condition_pts: int
    signals_used: int
    scored_at: datetime

    class Config:
        from_attributes = True


class TerritoryTradeZoneResponse(BaseModel):
    territory_id: UUID
    avg_lead_score: Optional[Decimal]
    high_value_property_count: int
    total_scored_properties: int
    permit_velocity: Optional[Decimal]
    refreshed_at: datetime

    class Config:
        from_attributes = True
```

Add to `backend/app/schemas/__init__.py`.

### Step 4: Create the TradeZone scoring service

**File**: `backend/app/services/tradezone_service.py` (new file)

```python
"""
TradeZone AI Service

Computes per-property lead scores and territory aggregations.
"""
from datetime import date
from typing import Optional


def score_property(
    roof_condition: Optional[str] = None,
    roof_age_years: Optional[int] = None,
    last_permit_date: Optional[date] = None,
    construction_activity_score: Optional[int] = None,
    driveway_condition: Optional[str] = None,
) -> dict:
    """
    Compute TradeZoneScore component points and total lead_score.

    Roof condition scoring (0-30 pts):
      poor      → 30
      fair      → 20
      good      → 5
      excellent → 0

    Roof age scoring (0-20 pts):
      >= 20 yrs → 20
      >= 15 yrs → 15
      >= 10 yrs → 10
      < 10 yrs  → 0

    Permit recency scoring (0-20 pts):
      No permit ever / no data → 20 (prime opportunity)
      Last permit > 5 years ago → 20
      Last permit 3-5 years ago → 10
      Last permit < 3 years ago → 0

    Permit activity scoring (0-15 pts):
      construction_activity_score >= 70 → 15 (high neighborhood velocity = demand signal)
      construction_activity_score 40-69 → 8
      construction_activity_score < 40  → 0

    Driveway condition (0-15 pts):
      poor → 15, fair → 10, good → 0, excellent → 0
    """
    roof_cond_pts = {"poor": 30, "fair": 20, "good": 5, "excellent": 0}.get(
        roof_condition or "", 0
    )

    roof_age_pts = 0
    if roof_age_years is not None:
        if roof_age_years >= 20:
            roof_age_pts = 20
        elif roof_age_years >= 15:
            roof_age_pts = 15
        elif roof_age_years >= 10:
            roof_age_pts = 10

    permit_recency_pts = 0
    if last_permit_date is None:
        permit_recency_pts = 20
    else:
        today = date.today()
        years_since = (today - last_permit_date).days / 365.25
        if years_since > 5:
            permit_recency_pts = 20
        elif years_since > 3:
            permit_recency_pts = 10

    permit_activity_pts = 0
    if construction_activity_score is not None:
        if construction_activity_score >= 70:
            permit_activity_pts = 15
        elif construction_activity_score >= 40:
            permit_activity_pts = 8

    driveway_pts = {"poor": 15, "fair": 10, "good": 0, "excellent": 0}.get(
        driveway_condition or "", 0
    )

    signals_used = sum([
        roof_condition is not None,
        roof_age_years is not None,
        last_permit_date is not None,
        construction_activity_score is not None,
        driveway_condition is not None,
    ])

    total = roof_cond_pts + roof_age_pts + permit_recency_pts + permit_activity_pts + driveway_pts
    # Confidence scales with signal coverage: 5 signals = 95%, 1 signal = 40%
    confidence = 30 + min(65, signals_used * 13)

    return {
        "lead_score": min(100, total),
        "confidence": confidence,
        "roof_condition_pts": roof_cond_pts,
        "roof_age_pts": roof_age_pts,
        "permit_recency_pts": permit_recency_pts,
        "permit_activity_pts": permit_activity_pts,
        "driveway_condition_pts": driveway_pts,
        "signals_used": signals_used,
    }
```

### Step 5: Create the Celery tasks

**File**: `backend/app/tasks/tradezone_tasks.py` (new file)

Follow `backend/app/tasks/google_ads_tasks.py` exactly. Implement two tasks:

**`score_single_property(property_id: str)`** — on-demand scoring for one property, using `joinedload` to pull `roofiq`, `permitscope`, `drivewaypro` in a single query.

**`refresh_all_territory_aggregates()`** — nightly batch that:
1. Queries all `Territory` records with their geometry
2. For each territory, uses a PostGIS spatial query to find all `TradeZoneScore` records for properties within that territory boundary
3. Computes AVG lead_score, COUNT of high-value, AVG permit_velocity
4. Upserts a `TerritoryTradeZone` row per territory

PostGIS query pattern for territory aggregation (use GeoAlchemy2):

```python
from geoalchemy2.functions import ST_Within
from sqlalchemy import select, func, and_

async def compute_territory_aggregates(session, territory):
    # Join TradeZoneScore → Property → spatial containment in territory boundary
    stmt = (
        select(
            func.avg(TradeZoneScore.lead_score).label("avg_lead_score"),
            func.count(TradeZoneScore.id).filter(TradeZoneScore.lead_score >= 70).label("high_value_count"),
            func.count(TradeZoneScore.id).label("total_scored"),
        )
        .join(Property, TradeZoneScore.property_id == Property.id)
        .where(ST_Within(Property.geometry, territory.boundary))
    )
    result = await session.execute(stmt)
    row = result.one()
    return {
        "avg_lead_score": row.avg_lead_score,
        "high_value_property_count": row.high_value_count or 0,
        "total_scored_properties": row.total_scored or 0,
    }
```

Add nightly beat entry to `backend/app/tasks/celery_app.py`:

```python
"tradezone-nightly-refresh": {
    "task": "app.tasks.tradezone_tasks.refresh_all_territory_aggregates",
    "schedule": crontab(hour=2, minute=30),  # 2:30 AM UTC (after stormshield at 4 AM)
},
```

### Step 6: Add the FastAPI routes

**New router file**: `backend/app/api/v1/tradezone.py`

```python
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from uuid import UUID

from app.core.database import get_db
from app.core.cache import cache
from app.core.config import settings
from app.models.tradezone import TradeZoneScore, TerritoryTradeZone
from app.schemas.tradezone import TradeZoneScoreResponse, TerritoryTradeZoneResponse
from app.tasks.tradezone_tasks import score_single_property

router = APIRouter(prefix="/tradezone", tags=["tradezone"])


@router.get("/properties/{property_id}", response_model=TradeZoneScoreResponse)
async def get_property_lead_score(
    property_id: UUID,
    trigger: bool = Query(False),
    db: AsyncSession = Depends(get_db)
):
    cache_key = f"tradezone:property:{property_id}"
    cached = await cache.get(cache_key)
    if cached:
        return TradeZoneScoreResponse(**cached)

    result = await db.execute(
        select(TradeZoneScore).where(TradeZoneScore.property_id == property_id)
    )
    score = result.scalar_one_or_none()

    if not score:
        if trigger:
            score_single_property.delay(str(property_id))
            raise HTTPException(status_code=202, detail="Scoring triggered; retry in 15 seconds")
        raise HTTPException(status_code=404, detail="TradeZone score not found")

    data = TradeZoneScoreResponse.from_orm(score).dict()
    await cache.set(cache_key, data, settings.CACHE_PRODUCT_ANALYSIS_TTL)
    return score


@router.get("/territories/{territory_id}", response_model=TerritoryTradeZoneResponse)
async def get_territory_tradezone_stats(
    territory_id: UUID,
    db: AsyncSession = Depends(get_db)
):
    cache_key = f"tradezone:territory:{territory_id}"
    cached = await cache.get(cache_key)
    if cached:
        return TerritoryTradeZoneResponse(**cached)

    result = await db.execute(
        select(TerritoryTradeZone).where(TerritoryTradeZone.territory_id == territory_id)
    )
    stats = result.scalar_one_or_none()
    if not stats:
        raise HTTPException(status_code=404, detail="No TradeZone stats for this territory")

    data = TerritoryTradeZoneResponse.from_orm(stats).dict()
    await cache.set(cache_key, data, settings.CACHE_PROPERTY_SEARCH_TTL)
    return stats
```

Register in `backend/app/main.py`:
```python
from app.api.v1 import ..., tradezone
app.include_router(tradezone.router, prefix=settings.API_V1_STR)
```

### Step 7: Frontend — lead density heatmap and territory score card

**Frontend API client**: `frontend/lib/api/tradezone.ts` (new file)

```typescript
import { apiClient } from './client'

export interface TradeZoneScore {
  property_id: string
  lead_score: number
  confidence: number
  roof_condition_pts: number
  roof_age_pts: number
  permit_recency_pts: number
  permit_activity_pts: number
  driveway_condition_pts: number
  signals_used: number
  scored_at: string
}

export interface TerritoryTradeZoneStats {
  territory_id: string
  avg_lead_score: number | null
  high_value_property_count: number
  total_scored_properties: number
  permit_velocity: number | null
  refreshed_at: string
}

export async function getPropertyLeadScore(propertyId: string): Promise<TradeZoneScore> {
  const response = await apiClient.get<TradeZoneScore>(`/api/v1/tradezone/properties/${propertyId}`)
  return response.data
}

export async function getTerritoryTradeZoneStats(territoryId: string): Promise<TerritoryTradeZoneStats> {
  const response = await apiClient.get<TerritoryTradeZoneStats>(`/api/v1/tradezone/territories/${territoryId}`)
  return response.data
}
```

**Lead density heatmap** — add to map component alongside `stormshield-heatmap`:

```typescript
map.addSource('tradezone-leads', {
  type: 'geojson',
  data: {
    type: 'FeatureCollection',
    features: properties
      .filter(p => p.tradezone_score?.lead_score != null)
      .map(p => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [Number(p.longitude), Number(p.latitude)] },
        properties: { lead_score: p.tradezone_score!.lead_score },
      })),
  },
})

map.addLayer({
  id: 'tradezone-heatmap',
  type: 'heatmap',
  source: 'tradezone-leads',
  paint: {
    'heatmap-weight': ['interpolate', ['linear'], ['get', 'lead_score'], 0, 0, 100, 1],
    'heatmap-intensity': 1.2,
    'heatmap-color': [
      'interpolate', ['linear'], ['heatmap-density'],
      0, 'rgba(0,0,0,0)',
      0.3, '#dbeafe',
      0.6, '#3b82f6',
      1, '#1e3a8a',
    ],
    'heatmap-radius': 25,
    'heatmap-opacity': 0.65,
  },
})
```

**Territory score card** — add to `frontend/components/territory/territory-list.tsx`. For each territory in the list, fetch `TerritoryTradeZoneStats` and display:
- `avg_lead_score` as a badge with color: blue >= 70, yellow 40-69, gray < 40
- `high_value_property_count` — "X high-value leads"
- `total_scored_properties` — total properties scored

Add Zustand store toggle `showTradeZoneLayer: boolean` in `frontend/lib/stores/map-store.ts`.

## Key Files

| Path | Action |
|------|--------|
| `backend/app/models/tradezone.py` | Create |
| `backend/app/models/property.py` | Modify — add `tradezone_score` relationship |
| `backend/app/models/territory.py` | Modify — add `tradezone_stats` relationship |
| `backend/app/models/__init__.py` | Modify — export new models |
| `backend/app/schemas/tradezone.py` | Create |
| `backend/app/schemas/__init__.py` | Modify — export new schemas |
| `backend/app/services/tradezone_service.py` | Create |
| `backend/app/api/v1/tradezone.py` | Create |
| `backend/app/tasks/tradezone_tasks.py` | Create |
| `backend/app/tasks/celery_app.py` | Modify — add nightly refresh beat entry |
| `backend/app/main.py` | Modify — register tradezone router |
| `backend/alembic/versions/*.py` | Create via `alembic revision --autogenerate` |
| `frontend/lib/api/tradezone.ts` | Create |
| `frontend/lib/stores/map-store.ts` | Modify — add `showTradeZoneLayer` toggle |
| `frontend/components/territory/territory-list.tsx` | Modify — add territory score card |

## External APIs

TradeZone AI derives all signals from internal analysis models — it has no direct external API dependencies. It consumes data already fetched by:
- RoofIQ (AWS Rekognition)
- PermitScope (OpenPermit / Socrata)
- DrivewayPro (AWS Rekognition)

Ensure those pipelines have run for a property before scoring it. The `signals_used` field tracks which analysis records contributed to the score.

## Testing

1. **Scoring unit test**: call `score_property` with all five signals populated → assert `lead_score` and each component pts are in expected ranges. Call with `roof_condition="poor"` only → assert `lead_score == 30`, `confidence == 43`, `signals_used == 1`.
2. **Zero signals test**: call `score_property()` with no arguments → assert `lead_score == 20` (permit_recency default when `last_permit_date is None`), `signals_used == 0`.
3. **Route test**: seed property → GET `/tradezone/properties/{id}` → 404. With `?trigger=true` → 202. Insert row → GET → 200.
4. **Territory aggregation test**: seed 3 properties with scores 80, 60, 40 inside a test territory polygon; run `compute_territory_aggregates` → assert `avg_lead_score ≈ 60`, `high_value_property_count == 1`.
5. **Celery task test**: `score_single_property.apply(args=[str(property_id)])` with a seeded property that has a RoofIQ record → assert `TradeZoneScore` row created with `roof_condition_pts > 0`.

```bash
cd backend && alembic upgrade head
cd backend && pytest tests/ -q --no-header -k tradezone
cd frontend && npx tsc --noEmit 2>&1 | grep -i tradezone
```
