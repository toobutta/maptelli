---
name: permitscope-pipeline
name: permitscope-pipeline
description: Build or extend the PermitScope building permit history pipeline — OpenPermit.org API integration, fallback to local government open data, permit object schema, construction activity scoring, Celery task, FastAPI endpoint, and frontend permit timeline
---
name: permitscope-pipeline

# PermitScope Pipeline

## Context

PermitScope aggregates building permit history for a property and scores construction activity. The primary data source is OpenPermit.org (free tier, REST API, address/parcel lookup). When OpenPermit returns no data, fall back to city-specific open data APIs (Socrata / CKAN endpoints, which many US municipalities publish).

**Existing model** — `PermitScopeAnalysis` in `backend/app/models/property.py` (lines 153-165):
- `recent_permits` — JSONB (array of permit objects, schema defined below)
- `total_permits` — int
- `last_permit_date` — date
- `construction_activity_score` — int (0-100)
- `confidence` — int (0-100)
- `analysis_date` — datetime (auto-set)
- FK: `property_id` → `properties.id`

**Permit object schema** (each element of `recent_permits` JSONB array):
```json
{
  "permit_number": "2023-BLD-04821",
  "type": "Residential Renovation",
  "status": "Finaled",
  "issued_date": "2023-06-15",
  "description": "Kitchen remodel, 350 sqft",
  "value": 28000,
  "contractor": "Sunrise Contractors LLC"
}
```

**Existing Pydantic schema** — `PermitScopeData` in `backend/app/schemas/property.py` (lines 114-123).

**No route currently exists** for `GET /api/v1/properties/{id}/permitscope`. Must be added to `backend/app/api/v1/properties.py` following the same pattern as `/roofiq` and `/solarfit`.

**Cache TTL** — `settings.CACHE_PRODUCT_ANALYSIS_TTL` = 1800s (30 min).

**Celery pattern** — follow `backend/app/tasks/google_ads_tasks.py` exactly.

**construction_activity_score algorithm** — weighted score from three components:
- Permit count (0-40 pts): `min(40, total_permits * 4)`
- Recency (0-40 pts): full 40 pts if a permit in the last 12 months, decays linearly to 0 at 60 months
- Value (0-20 pts): `min(20, int(sum(permit["value"] for permit in permits) / 5000))`

## When to Use

Invoke this skill when asked to:
- Implement the PermitScope permit history endpoint and Celery task
- Integrate OpenPermit.org API for address-based permit lookup
- Add fallback logic to Socrata open data portals for unsupported cities
- Add a permit timeline to the frontend property panel
- Tune the construction activity score algorithm

## Implementation Steps

### Step 1: Pre-flight reads

Before writing any code, read:

1. `backend/app/models/property.py` lines 153-165 — confirm `PermitScopeAnalysis` fields
2. `backend/app/schemas/property.py` lines 114-123 — confirm `PermitScopeData`
3. `backend/app/api/v1/properties.py` lines 203-250 — study the `/roofiq` and `/solarfit` patterns to replicate
4. `backend/app/tasks/google_ads_tasks.py` — Celery task structure
5. `backend/app/core/config.py` — confirm where to add `OPENPERMIT_API_KEY`
6. `frontend/components/property/property-panel.tsx` — confirm current state; identify where to add the permits card

State all files to be created/modified before touching any file.

### Step 2: Add OpenPermit config to Settings

**File**: `backend/app/core/config.py`

Add inside the `Settings` class:

```python
# PermitScope / OpenPermit
OPENPERMIT_BASE_URL: str = "https://api.openpermit.org/v1"
OPENPERMIT_API_KEY: Optional[str] = None  # Register at openpermit.org; free tier available
```

### Step 3: Create the PermitScope service

**File**: `backend/app/services/permitscope_service.py` (new file)

```python
"""
PermitScope Service

Fetches building permit history from OpenPermit.org with Socrata fallback.
"""
import httpx
from datetime import date, datetime, timedelta
from typing import Optional
from app.core.config import settings
import logging

logger = logging.getLogger(__name__)

# Socrata open data endpoints for major markets (city → dataset URL)
SOCRATA_PERMIT_ENDPOINTS: dict[str, str] = {
    "chicago": "https://data.cityofchicago.org/resource/ydr8-5enu.json",
    "new york": "https://data.cityofnewyork.us/resource/ipu4-2q9a.json",
    "los angeles": "https://data.lacity.org/resource/nbkj-4x8y.json",
    "austin": "https://data.austintexas.gov/resource/3syk-w9eu.json",
    "seattle": "https://data.seattle.gov/resource/uyyd-8p8h.json",
    "denver": "https://data.denvergov.org/resource/b2p3-49kf.json",
    "phoenix": "https://www.phoenixopendata.com/resource/hjjh-7kwt.json",
}


async def fetch_permits_openpermit(address: str, city: str, state: str) -> list[dict]:
    """
    Query OpenPermit.org for permits at an address.
    Returns list of normalized permit dicts.
    """
    if not settings.OPENPERMIT_API_KEY:
        logger.warning("OPENPERMIT_API_KEY not set; skipping OpenPermit lookup")
        return []

    params = {
        "address": address,
        "city": city,
        "state": state,
        "limit": 50,
    }
    headers = {"Authorization": f"Bearer {settings.OPENPERMIT_API_KEY}"}

    async with httpx.AsyncClient(timeout=15.0) as client:
        try:
            response = await client.get(
                f"{settings.OPENPERMIT_BASE_URL}/permits",
                params=params,
                headers=headers,
            )
            response.raise_for_status()
            raw = response.json()
            return [_normalize_openpermit(p) for p in raw.get("permits", [])]
        except httpx.HTTPError as e:
            logger.warning(f"OpenPermit request failed: {e}")
            return []


async def fetch_permits_socrata(address: str, city: str) -> list[dict]:
    """
    Query Socrata open data for permits in supported cities.
    Returns list of normalized permit dicts, or [] if city not supported.
    """
    city_key = city.lower()
    endpoint = SOCRATA_PERMIT_ENDPOINTS.get(city_key)
    if not endpoint:
        return []

    # Socrata SoQL: filter by address, return 50 most recent
    params = {
        "$where": f"upper(address) like '%{address.upper()[:20]}%'",
        "$order": "issued_date DESC",
        "$limit": 50,
    }
    async with httpx.AsyncClient(timeout=15.0) as client:
        try:
            response = await client.get(endpoint, params=params)
            response.raise_for_status()
            return [_normalize_socrata(p) for p in response.json()]
        except httpx.HTTPError as e:
            logger.warning(f"Socrata request failed for {city}: {e}")
            return []


def _normalize_openpermit(raw: dict) -> dict:
    """Normalize OpenPermit permit object to internal schema."""
    return {
        "permit_number": raw.get("permit_number", ""),
        "type": raw.get("permit_type", "Unknown"),
        "status": raw.get("status", "Unknown"),
        "issued_date": raw.get("issued_date", ""),
        "description": raw.get("description", ""),
        "value": int(raw.get("valuation", 0) or 0),
        "contractor": raw.get("contractor_name", ""),
    }


def _normalize_socrata(raw: dict) -> dict:
    """Normalize Socrata permit row to internal schema."""
    return {
        "permit_number": raw.get("permit_number", raw.get("id", "")),
        "type": raw.get("permit_type", raw.get("work_type", "Unknown")),
        "status": raw.get("status_current", raw.get("status", "Unknown")),
        "issued_date": raw.get("issued_date", raw.get("issue_date", "")),
        "description": raw.get("permit_description", raw.get("description", "")),
        "value": int(float(raw.get("total_valuation", raw.get("declared_valuation", 0)) or 0)),
        "contractor": raw.get("contractor_company_name", ""),
    }


def compute_activity_score(permits: list[dict]) -> int:
    """
    Weighted construction activity score (0-100).

    Components:
      - Permit count (0-40 pts): min(40, total_permits * 4)
      - Recency   (0-40 pts): 40 if permit in last 12 months, linear decay to 0 at 60 months
      - Value     (0-20 pts): min(20, total_permit_value // 5000)
    """
    if not permits:
        return 0

    total = len(permits)
    count_pts = min(40, total * 4)

    now = date.today()
    most_recent_date = None
    for p in permits:
        try:
            d = date.fromisoformat(p["issued_date"][:10])
            if most_recent_date is None or d > most_recent_date:
                most_recent_date = d
        except (ValueError, TypeError, KeyError):
            continue

    recency_pts = 0
    if most_recent_date:
        months_ago = (now - most_recent_date).days / 30.0
        if months_ago <= 12:
            recency_pts = 40
        elif months_ago <= 60:
            recency_pts = int(40 * (1 - (months_ago - 12) / 48))

    total_value = sum(p.get("value", 0) or 0 for p in permits)
    value_pts = min(20, total_value // 5000)

    return min(100, count_pts + recency_pts + value_pts)


async def analyze_permits(address: str, city: str, state: str) -> dict:
    """
    Full PermitScope analysis: fetch → normalize → score.
    Returns dict matching PermitScopeAnalysis columns.
    """
    permits = await fetch_permits_openpermit(address, city, state)
    if not permits:
        permits = await fetch_permits_socrata(address, city)

    activity_score = compute_activity_score(permits)

    last_date = None
    for p in permits:
        try:
            d = date.fromisoformat(p["issued_date"][:10])
            if last_date is None or d > last_date:
                last_date = d
        except (ValueError, TypeError, KeyError):
            continue

    confidence = 80 if permits else 30  # Low confidence when no permits found (may mean no API coverage)

    return {
        "recent_permits": permits[:20],  # Store up to 20 most recent
        "total_permits": len(permits),
        "last_permit_date": last_date,
        "construction_activity_score": activity_score,
        "confidence": confidence,
    }
```

### Step 4: Create the Celery task

**File**: `backend/app/tasks/permitscope_tasks.py` (new file)

Follow `backend/app/tasks/google_ads_tasks.py` exactly:

```python
"""
PermitScope Background Tasks

Celery tasks for on-demand building permit history analysis.
"""
from app.tasks.celery_app import celery_app
from app.core.database import AsyncSessionLocal
from app.models.property import Property, PermitScopeAnalysis
from app.services.permitscope_service import analyze_permits
import logging, asyncio
from sqlalchemy import select
from uuid import UUID

logger = logging.getLogger(__name__)


@celery_app.task(name="app.tasks.permitscope_tasks.analyze_property_permits")
def analyze_property_permits(property_id: str):
    return asyncio.run(_analyze_property_permits(property_id))


async def _analyze_property_permits(property_id: str):
    async with AsyncSessionLocal() as session:
        try:
            result = await session.execute(
                select(Property).where(Property.id == UUID(property_id))
            )
            prop = result.scalar_one_or_none()
            if not prop:
                return {"success": False, "error": "Property not found"}

            data = await analyze_permits(prop.address, prop.city or "", prop.state or "")

            existing = await session.execute(
                select(PermitScopeAnalysis).where(PermitScopeAnalysis.property_id == UUID(property_id))
            )
            old = existing.scalar_one_or_none()
            if old:
                await session.delete(old)
                await session.flush()

            analysis = PermitScopeAnalysis(property_id=UUID(property_id), **data)
            session.add(analysis)
            await session.commit()

            logger.info(f"PermitScope analysis complete for property {property_id}")
            return {
                "success": True,
                "property_id": property_id,
                "total_permits": data["total_permits"],
                "activity_score": data["construction_activity_score"],
            }

        except Exception as e:
            logger.error(f"PermitScope analysis failed for {property_id}: {e}")
            await session.rollback()
            return {"success": False, "error": str(e)}
```

### Step 5: Add the FastAPI route

**File**: `backend/app/api/v1/properties.py`

Add after the `get_solarfit_data` route (or `get_drivewaypro_data` if it already exists):

```python
from app.schemas.property import PermitScopeData
from app.tasks.permitscope_tasks import analyze_property_permits

@router.get("/{property_id}/permitscope", response_model=PermitScopeData)
async def get_permitscope_data(
    property_id: UUID,
    trigger: bool = Query(False, description="Trigger fresh analysis if no data exists"),
    db: AsyncSession = Depends(get_db)
):
    """Get PermitScope permit history analysis for a specific property"""
    cache_key = f"permitscope:{property_id}"
    cached_data = await cache.get(cache_key)
    if cached_data:
        return PermitScopeData(**cached_data)

    query = select(PermitScopeAnalysis).where(PermitScopeAnalysis.property_id == property_id)
    result = await db.execute(query)
    permitscope = result.scalar_one_or_none()

    if not permitscope:
        if trigger:
            analyze_property_permits.delay(str(property_id))
            raise HTTPException(status_code=202, detail="Analysis triggered; retry in 30 seconds")
        raise HTTPException(status_code=404, detail="PermitScope data not found")

    ps_dict = PermitScopeData.from_orm(permitscope).dict()
    await cache.set(cache_key, ps_dict, settings.CACHE_PRODUCT_ANALYSIS_TTL)
    return permitscope
```

### Step 6: Frontend — permit history timeline

**File**: `frontend/components/property/property-panel.tsx`

Add a `permitscope` card after the `drivewaypro` block. Display: activity score badge, total permit count, last permit date, and a scrollable list of recent permits.

```tsx
{property.permitscope && (
  <Card>
    <CardHeader>
      <CardTitle className="text-lg">PermitScope</CardTitle>
      <CardDescription>Building permit history</CardDescription>
    </CardHeader>
    <CardContent className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">Activity Score</span>
        <Badge
          className={
            property.permitscope.construction_activity_score >= 60
              ? 'bg-green-500 text-white'
              : property.permitscope.construction_activity_score >= 30
              ? 'bg-yellow-500 text-white'
              : 'bg-muted text-muted-foreground'
          }
        >
          {property.permitscope.construction_activity_score}/100
        </Badge>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">Total Permits</span>
        <span className="font-medium">{property.permitscope.total_permits}</span>
      </div>

      {property.permitscope.last_permit_date && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Last Permit</span>
          <span className="font-medium">
            {new Date(property.permitscope.last_permit_date).toLocaleDateString()}
          </span>
        </div>
      )}

      {property.permitscope.recent_permits && property.permitscope.recent_permits.length > 0 && (
        <>
          <Separator />
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {property.permitscope.recent_permits.slice(0, 5).map((permit, i) => (
              <div key={i} className="text-xs border rounded p-2 space-y-0.5">
                <div className="flex justify-between font-medium">
                  <span>{permit.type}</span>
                  <span className="text-muted-foreground">{permit.status}</span>
                </div>
                <p className="text-muted-foreground truncate">{permit.description}</p>
                <div className="flex justify-between text-muted-foreground">
                  <span>{permit.issued_date}</span>
                  {permit.value > 0 && (
                    <span>${permit.value.toLocaleString()}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Confidence</span>
        <span>{property.permitscope.confidence}%</span>
      </div>
    </CardContent>
  </Card>
)}
```

Also update `frontend/types/property.ts` — confirm `permitscope` is already in the `Property` interface; if not, add:

```typescript
permitscope: {
  recent_permits: Array<{
    permit_number: string
    type: string
    status: string
    issued_date: string
    description: string
    value: number
    contractor: string
  }> | null
  total_permits: number | null
  last_permit_date: string | null
  construction_activity_score: number | null
  confidence: number | null
  analysis_date: string
} | null
```

## Key Files

| Path | Action |
|------|--------|
| `backend/app/models/property.py` | Read — `PermitScopeAnalysis` (lines 153-165) |
| `backend/app/schemas/property.py` | Read — `PermitScopeData` (lines 114-123) |
| `backend/app/api/v1/properties.py` | Modify — add `get_permitscope_data` route |
| `backend/app/core/config.py` | Modify — add `OPENPERMIT_BASE_URL`, `OPENPERMIT_API_KEY` |
| `backend/app/services/permitscope_service.py` | Create |
| `backend/app/tasks/permitscope_tasks.py` | Create |
| `frontend/components/property/property-panel.tsx` | Modify — add `permitscope` card |
| `frontend/types/property.ts` | Modify — add `permitscope` to `Property` interface if missing |

## External APIs

| API | Endpoint | Auth | Rate Limits |
|-----|----------|------|-------------|
| OpenPermit.org | `https://api.openpermit.org/v1/permits` | Bearer token header | Free tier: ~500 req/day; see openpermit.org/pricing |
| Socrata (Chicago) | `https://data.cityofchicago.org/resource/ydr8-5enu.json` | None (public) | 1,000 req/hr unauthenticated |
| Socrata (NYC) | `https://data.cityofnewyork.us/resource/ipu4-2q9a.json` | None (public) | 1,000 req/hr |
| Socrata (Austin) | `https://data.austintexas.gov/resource/3syk-w9eu.json` | None (public) | 1,000 req/hr |

Socrata endpoints require no API key for read-only requests but are rate-limited. For production, register a Socrata app token (free) and pass it as `$$app_token` query param.

## Testing

1. **Score algorithm unit test**: call `compute_activity_score` with:
   - Empty list → assert 0
   - 1 permit from 6 months ago, value $10,000 → assert score > 40
   - 10 permits with one from last month, total value $100,000 → assert score >= 80
2. **Normalization unit test**: pass a raw OpenPermit response fixture and a Socrata row fixture to their respective normalizers; assert all required keys present and `value` is an int.
3. **Route test**: seed property, call `GET /api/v1/properties/{id}/permitscope` → 404. With `?trigger=true` → 202. Insert `PermitScopeAnalysis` row, call again → 200 with correct `total_permits`.
4. **Celery smoke test**: `analyze_property_permits.apply(args=[str(property_id)])` → assert row created with `construction_activity_score` in `[0, 100]`.
5. **No-key graceful fallback**: set `OPENPERMIT_API_KEY=None`, call `fetch_permits_openpermit` → assert returns `[]` without raising.

```bash
cd backend && pytest tests/ -q --no-header -k permitscope
cd frontend && npx tsc --noEmit 2>&1 | grep -i permit
```
