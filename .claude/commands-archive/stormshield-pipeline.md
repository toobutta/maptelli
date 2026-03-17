---
name: stormshield-pipeline
name: stormshield-pipeline
description: Build the StormShield weather and storm risk scoring pipeline — NOAA Storm Events CSV API, FEMA National Flood Hazard Layer spatial join, risk score algorithm, new StormShieldAnalysis model, Celery task, and MapLibre risk heatmap overlay
---
name: stormshield-pipeline

# StormShield Pipeline

## Context

StormShield scores a property's weather/storm risk (0-100) by combining three data sources:
1. **FEMA National Flood Hazard Layer (NFHL)** — spatial join to determine flood zone (AE, X, VE, etc.)
2. **NOAA Storm Events Database** — historical storm and hail events within a bounding box around the property
3. **Composite scoring** — weighted sum of flood, storm, and hail risk components

Unlike RoofIQ, SolarFit, DrivewayPro, and PermitScope, **no `StormShieldAnalysis` model exists yet**. This pipeline requires creating the model, migration, schema, service, task, and route from scratch.

**No existing route, schema, or model for StormShield.** This is a net-new domain — follow the full scaffold pattern from `api-scaffold.md` for the backend layer, then layer in the geospatial data fetching.

**Celery pattern** — follow `backend/app/tasks/google_ads_tasks.py` exactly.

**PostGIS** — the `Property` model has a `geometry` column (`Geometry('POLYGON', srid=4326)`) and `latitude`/`longitude` DECIMAL columns. Use `ST_Within` for FEMA polygon lookup once FEMA data is loaded locally, or use the FEMA WMS/REST API for on-demand queries.

**Risk score components**:
- Flood zone (0-40 pts): `VE/AE` = 40, `AO/AH` = 30, `X500` = 10, `X` = 0, unknown = 20
- Historical storms (0-30 pts): `min(30, storm_count_10yr * 3)`
- Hail events (0-30 pts): `min(30, hail_count_10yr * 5)`

## When to Use

Invoke this skill when asked to:
- Create the StormShieldAnalysis model and migration
- Implement NOAA Storm Events data fetching
- Integrate FEMA NFHL flood zone lookups
- Add the `/stormshield` route to the properties router
- Add a risk heatmap overlay to the MapLibre map
- Build the frontend risk score card with component breakdown

## Implementation Steps

### Step 1: Pre-flight reads

Before writing any code, read:

1. `backend/app/models/property.py` — confirm `Property` geometry column and existing enum patterns
2. `backend/app/models/territory.py` — confirm how PostGIS geometry is used in another model
3. `backend/app/api/v1/properties.py` lines 203-250 — route pattern to replicate
4. `backend/app/tasks/google_ads_tasks.py` — Celery task structure
5. `backend/app/core/config.py` — confirm where to add NOAA settings
6. `backend/app/main.py` — confirm current router registration for reference
7. `frontend/components/map/interactive-map.tsx` or `map-container.tsx` — confirm how MapLibre layers are currently added

State all files to be created/modified before touching any file.

### Step 2: Create the StormShieldAnalysis model

**File**: `backend/app/models/property.py` — append to the end of the file

```python
class StormShieldAnalysis(Base):
    __tablename__ = "stormshield_analyses"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    property_id = Column(UUID(as_uuid=True), ForeignKey("properties.id"), nullable=False, index=True)

    # Flood zone data (FEMA NFHL)
    flood_zone = Column(String(10))          # e.g. "AE", "X", "VE", "X500", "AO"
    flood_risk_score = Column(Integer)        # 0-40

    # Storm history (NOAA Storm Events)
    storm_frequency_score = Column(Integer)   # 0-30 (based on 10-yr storm count)
    storm_count_10yr = Column(Integer)        # raw count of storm events last 10 years

    # Hail risk (subset of NOAA Storm Events, event_type = "Hail")
    hail_risk_score = Column(Integer)         # 0-30 (based on 10-yr hail count)
    hail_count_10yr = Column(Integer)         # raw count of hail events last 10 years

    # Composite
    total_risk_score = Column(Integer, index=True)  # 0-100 (sum of components)
    confidence = Column(Integer)              # 0-100

    # Metadata
    last_storm_event = Column(Date)           # most recent storm event date found
    data_vintage_date = Column(Date)          # date the source data was last refreshed

    analysis_date = Column(DateTime, default=datetime.utcnow)

    # Relationship
    property = relationship("Property", back_populates="stormshield")

    __table_args__ = (
        CheckConstraint("total_risk_score >= 0 AND total_risk_score <= 100", name="valid_risk_score"),
        CheckConstraint("confidence >= 0 AND confidence <= 100", name="valid_stormshield_confidence"),
    )
```

Also add the relationship to the `Property` model (inside the `Property` class, in the Relationships section):

```python
stormshield = relationship("StormShieldAnalysis", back_populates="property", uselist=False)
```

Add `StormShieldAnalysis` to `backend/app/models/__init__.py`.

### Step 3: Create the Pydantic schema

**File**: `backend/app/schemas/property.py` — append after `PermitScopeData`

```python
class StormShieldData(BaseModel):
    flood_zone: Optional[str]
    flood_risk_score: Optional[int]
    storm_frequency_score: Optional[int]
    storm_count_10yr: Optional[int]
    hail_risk_score: Optional[int]
    hail_count_10yr: Optional[int]
    total_risk_score: Optional[int]
    confidence: Optional[int]
    last_storm_event: Optional[date]
    data_vintage_date: Optional[date]
    analysis_date: datetime

    class Config:
        from_attributes = True
```

Also update `PropertyResponse` to add:
```python
stormshield: Optional[StormShieldData] = None
```

And update the `joinedload` calls in `search_properties` and `get_property` in `backend/app/api/v1/properties.py` to include `joinedload(Property.stormshield)`.

### Step 4: Generate the Alembic migration

After creating the model, generate a migration:

```bash
cd backend && alembic revision --autogenerate -m "add stormshield_analyses table"
```

Review the generated file in `backend/alembic/versions/` to confirm:
- Table `stormshield_analyses` is created
- FK to `properties.id` is present
- GiST index not needed here (no geometry column on this table)
- Add a regular B-tree index on `total_risk_score` if not auto-generated

Apply with: `alembic upgrade head`

### Step 5: Create the StormShield service

**File**: `backend/app/services/stormshield_service.py` (new file)

```python
"""
StormShield Service

Fetches FEMA flood zone and NOAA storm event data for a property location.
"""
import httpx
from datetime import date, timedelta
from typing import Optional
import logging

logger = logging.getLogger(__name__)

# NOAA Storm Events API — CSV download by county and year
NOAA_STORM_EVENTS_BASE = "https://www.ncei.noaa.gov/pub/data/swdi/stormevents/csvfiles"

# FEMA NFHL Feature Service (ArcGIS REST API — no auth required)
FEMA_NFHL_URL = (
    "https://hazards.fema.gov/arcgis/rest/services/FIRMette/NFHLREST_FIRMette/MapServer/28/query"
)


async def fetch_fema_flood_zone(lat: float, lng: float) -> Optional[str]:
    """
    Query FEMA NFHL ArcGIS REST service for flood zone at lat/lng.
    Returns flood zone designation string (e.g. "AE", "X", "VE") or None.
    """
    params = {
        "geometry": f"{lng},{lat}",
        "geometryType": "esriGeometryPoint",
        "inSR": "4326",
        "spatialRel": "esriSpatialRelIntersects",
        "outFields": "FLD_ZONE,ZONE_SUBTY",
        "returnGeometry": "false",
        "f": "json",
    }
    async with httpx.AsyncClient(timeout=15.0) as client:
        try:
            response = await client.get(FEMA_NFHL_URL, params=params)
            response.raise_for_status()
            data = response.json()
            features = data.get("features", [])
            if features:
                attrs = features[0].get("attributes", {})
                zone = attrs.get("FLD_ZONE", "")
                subtype = attrs.get("ZONE_SUBTY", "")
                # X500 is the subtype for "0.2% annual chance" (500-year) flood zone
                if zone == "X" and subtype == "0.2 PCT ANNUAL CHANCE FLOOD HAZARD":
                    return "X500"
                return zone or None
        except httpx.HTTPError as e:
            logger.warning(f"FEMA NFHL request failed: {e}")
    return None


async def fetch_noaa_storm_counts(lat: float, lng: float, radius_deg: float = 0.5) -> dict:
    """
    Query NOAA Storm Events via the NCEI Climate Data Online API.
    Returns dict: {storm_count_10yr, hail_count_10yr, last_storm_event}

    NCEI CDO API endpoint (free, requires API key from ncei.noaa.gov):
    GET https://www.ncdc.noaa.gov/cdo-web/api/v2/data
      ?datasetid=GHCNDMS&datatypeid=...

    For storm events specifically, use the SWDI (Severe Weather Data Inventory) API:
    GET https://www.ncdc.noaa.gov/swdiws/json/nx3hail/{year}?bbox={west},{south},{east},{north}
    """
    from app.core.config import settings

    west = lng - radius_deg
    east = lng + radius_deg
    south = lat - radius_deg
    north = lat + radius_deg

    current_year = date.today().year
    cutoff_year = current_year - 10

    storm_count = 0
    hail_count = 0
    last_event_date: Optional[date] = None

    async with httpx.AsyncClient(timeout=20.0) as client:
        for year in range(cutoff_year, current_year + 1):
            # NOAA SWDI hail endpoint — free, no key required for CSV/JSON
            hail_url = f"https://www.ncdc.noaa.gov/swdiws/json/nx3hail/{year}"
            storm_url = f"https://www.ncdc.noaa.gov/swdiws/json/nx3structure/{year}"

            bbox_param = f"{west},{south},{east},{north}"

            for url, event_type in [(hail_url, "hail"), (storm_url, "storm")]:
                try:
                    resp = await client.get(url, params={"bbox": bbox_param}, timeout=10.0)
                    if resp.status_code == 200:
                        data = resp.json()
                        events = data.get("result", [])
                        count = len(events) if isinstance(events, list) else 0
                        if event_type == "hail":
                            hail_count += count
                        else:
                            storm_count += count
                        # Track most recent event date
                        for event in (events if isinstance(events, list) else []):
                            try:
                                event_date = date.fromisoformat(str(event.get("ztime", ""))[:10])
                                if last_event_date is None or event_date > last_event_date:
                                    last_event_date = event_date
                            except (ValueError, TypeError):
                                continue
                except httpx.HTTPError:
                    continue  # Skip years with API errors; do not fail entire analysis

    return {
        "storm_count_10yr": storm_count,
        "hail_count_10yr": hail_count,
        "last_storm_event": last_event_date,
    }


FLOOD_ZONE_SCORES: dict[str, int] = {
    "VE": 40, "AE": 40, "A": 35, "AO": 30, "AH": 30,
    "X500": 10, "X": 0,
}


def compute_risk_scores(flood_zone: Optional[str], storm_count: int, hail_count: int) -> dict:
    """Compute component and total risk scores."""
    flood_score = FLOOD_ZONE_SCORES.get(flood_zone or "", 20)  # 20 = unknown zone
    storm_score = min(30, storm_count * 3)
    hail_score = min(30, hail_count * 5)
    total = flood_score + storm_score + hail_score

    return {
        "flood_risk_score": flood_score,
        "storm_frequency_score": storm_score,
        "hail_risk_score": hail_score,
        "total_risk_score": min(100, total),
    }


async def analyze_storm_risk(lat: float, lng: float) -> dict:
    """Full StormShield analysis: FEMA + NOAA → risk scores."""
    flood_zone = await fetch_fema_flood_zone(lat, lng)
    noaa_data = await fetch_noaa_storm_counts(lat, lng)

    scores = compute_risk_scores(
        flood_zone,
        noaa_data["storm_count_10yr"],
        noaa_data["hail_count_10yr"],
    )

    confidence = 85 if flood_zone is not None else 60

    return {
        "flood_zone": flood_zone,
        "storm_count_10yr": noaa_data["storm_count_10yr"],
        "hail_count_10yr": noaa_data["hail_count_10yr"],
        "last_storm_event": noaa_data["last_storm_event"],
        "data_vintage_date": date.today(),
        "confidence": confidence,
        **scores,
    }
```

### Step 6: Create the Celery task

**File**: `backend/app/tasks/stormshield_tasks.py` (new file)

Follow `backend/app/tasks/google_ads_tasks.py` exactly:

```python
"""
StormShield Background Tasks
"""
from app.tasks.celery_app import celery_app
from app.core.database import AsyncSessionLocal
from app.models.property import Property, StormShieldAnalysis
from app.services.stormshield_service import analyze_storm_risk
import logging, asyncio
from sqlalchemy import select
from uuid import UUID

logger = logging.getLogger(__name__)


@celery_app.task(name="app.tasks.stormshield_tasks.analyze_property_storm_risk")
def analyze_property_storm_risk(property_id: str):
    return asyncio.run(_analyze_property_storm_risk(property_id))


async def _analyze_property_storm_risk(property_id: str):
    async with AsyncSessionLocal() as session:
        try:
            result = await session.execute(
                select(Property).where(Property.id == UUID(property_id))
            )
            prop = result.scalar_one_or_none()
            if not prop:
                return {"success": False, "error": "Property not found"}

            data = await analyze_storm_risk(float(prop.latitude), float(prop.longitude))

            existing = await session.execute(
                select(StormShieldAnalysis).where(StormShieldAnalysis.property_id == UUID(property_id))
            )
            old = existing.scalar_one_or_none()
            if old:
                await session.delete(old)
                await session.flush()

            analysis = StormShieldAnalysis(property_id=UUID(property_id), **data)
            session.add(analysis)
            await session.commit()

            logger.info(f"StormShield analysis complete for property {property_id}")
            return {"success": True, "property_id": property_id, "risk_score": data["total_risk_score"]}

        except Exception as e:
            logger.error(f"StormShield analysis failed for {property_id}: {e}")
            await session.rollback()
            return {"success": False, "error": str(e)}
```

Add a weekly refresh beat entry in `backend/app/tasks/celery_app.py`:

```python
"stormshield-weekly-refresh": {
    "task": "app.tasks.stormshield_tasks.refresh_stale_stormshield_analyses",
    "schedule": crontab(hour=4, minute=0, day_of_week=0),  # Sunday 4 AM UTC
},
```

### Step 7: Add the FastAPI route

**File**: `backend/app/api/v1/properties.py`

```python
from app.schemas.property import StormShieldData
from app.tasks.stormshield_tasks import analyze_property_storm_risk

@router.get("/{property_id}/stormshield", response_model=StormShieldData)
async def get_stormshield_data(
    property_id: UUID,
    trigger: bool = Query(False, description="Trigger fresh analysis if no data exists"),
    db: AsyncSession = Depends(get_db)
):
    """Get StormShield storm/flood risk analysis for a specific property"""
    cache_key = f"stormshield:{property_id}"
    cached_data = await cache.get(cache_key)
    if cached_data:
        return StormShieldData(**cached_data)

    query = select(StormShieldAnalysis).where(StormShieldAnalysis.property_id == property_id)
    result = await db.execute(query)
    stormshield = result.scalar_one_or_none()

    if not stormshield:
        if trigger:
            analyze_property_storm_risk.delay(str(property_id))
            raise HTTPException(status_code=202, detail="Analysis triggered; retry in 30 seconds")
        raise HTTPException(status_code=404, detail="StormShield data not found")

    ss_dict = StormShieldData.from_orm(stormshield).dict()
    await cache.set(cache_key, ss_dict, settings.CACHE_PRODUCT_ANALYSIS_TTL)
    return stormshield
```

### Step 8: Frontend — risk heatmap overlay and score card

**File**: `frontend/components/property/property-panel.tsx`

Add a `stormshield` card after the `permitscope` block:

```tsx
{property.stormshield && (
  <Card>
    <CardHeader>
      <CardTitle className="text-lg">StormShield</CardTitle>
      <CardDescription>Weather and flood risk assessment</CardDescription>
    </CardHeader>
    <CardContent className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">Total Risk Score</span>
        <Badge
          className={
            property.stormshield.total_risk_score >= 70
              ? 'bg-red-500 text-white'
              : property.stormshield.total_risk_score >= 40
              ? 'bg-yellow-500 text-white'
              : 'bg-green-500 text-white'
          }
        >
          {property.stormshield.total_risk_score}/100
        </Badge>
      </div>

      {property.stormshield.flood_zone && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Flood Zone</span>
          <span className="font-medium font-mono">{property.stormshield.flood_zone}</span>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded border p-2">
          <p className="text-muted-foreground">Flood</p>
          <p className="font-semibold">{property.stormshield.flood_risk_score}/40</p>
        </div>
        <div className="rounded border p-2">
          <p className="text-muted-foreground">Storms</p>
          <p className="font-semibold">{property.stormshield.storm_frequency_score}/30</p>
        </div>
        <div className="rounded border p-2">
          <p className="text-muted-foreground">Hail</p>
          <p className="font-semibold">{property.stormshield.hail_risk_score}/30</p>
        </div>
      </div>

      {property.stormshield.last_storm_event && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Last storm event</span>
          <span>{new Date(property.stormshield.last_storm_event).toLocaleDateString()}</span>
        </div>
      )}
    </CardContent>
  </Card>
)}
```

**MapLibre risk heatmap overlay** — add to the map component (find where other property layers are registered):

The heatmap requires a GeoJSON source populated with property lat/lng + `total_risk_score`. Add to the MapLibre layer configuration:

```typescript
// In the map component that manages sources/layers:
map.addSource('stormshield-risk', {
  type: 'geojson',
  data: {
    type: 'FeatureCollection',
    features: properties
      .filter(p => p.stormshield?.total_risk_score != null)
      .map(p => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [Number(p.longitude), Number(p.latitude)] },
        properties: { risk_score: p.stormshield!.total_risk_score },
      })),
  },
})

map.addLayer({
  id: 'stormshield-heatmap',
  type: 'heatmap',
  source: 'stormshield-risk',
  paint: {
    'heatmap-weight': ['interpolate', ['linear'], ['get', 'risk_score'], 0, 0, 100, 1],
    'heatmap-intensity': 1.5,
    'heatmap-color': [
      'interpolate', ['linear'], ['heatmap-density'],
      0, 'rgba(0,0,0,0)',
      0.2, '#22c55e',
      0.5, '#eab308',
      0.8, '#ef4444',
      1, '#7f1d1d',
    ],
    'heatmap-radius': 30,
    'heatmap-opacity': 0.7,
  },
})
```

Expose a toggle in `frontend/lib/stores/map-store.ts` (`showStormShieldLayer: boolean`) to hide/show this layer from the layer controls panel.

## Key Files

| Path | Action |
|------|--------|
| `backend/app/models/property.py` | Modify — add `StormShieldAnalysis` class and `stormshield` relationship on `Property` |
| `backend/app/models/__init__.py` | Modify — export `StormShieldAnalysis` |
| `backend/app/schemas/property.py` | Modify — add `StormShieldData`, update `PropertyResponse` |
| `backend/app/api/v1/properties.py` | Modify — add `get_stormshield_data` route, add `joinedload(Property.stormshield)` |
| `backend/app/core/config.py` | Read — confirm no NOAA key needed (SWDI is public) |
| `backend/app/services/stormshield_service.py` | Create |
| `backend/app/tasks/stormshield_tasks.py` | Create |
| `backend/app/tasks/celery_app.py` | Modify — add weekly refresh beat entry |
| `backend/alembic/versions/*.py` | Create via `alembic revision --autogenerate` |
| `frontend/components/property/property-panel.tsx` | Modify — add `stormshield` card |
| `frontend/lib/stores/map-store.ts` | Modify — add `showStormShieldLayer` toggle |
| `frontend/types/property.ts` | Modify — add `stormshield` to `Property` interface |

## External APIs

| API | Endpoint | Auth | Rate Limits |
|-----|----------|------|-------------|
| FEMA NFHL (ArcGIS REST) | `https://hazards.fema.gov/arcgis/rest/services/FIRMette/NFHLREST_FIRMette/MapServer/28/query` | None (public) | Soft limit ~1,000/hr |
| NOAA SWDI Hail | `https://www.ncdc.noaa.gov/swdiws/json/nx3hail/{year}?bbox=...` | None (public) | No published limit; use `timeout=10s` per year |
| NOAA SWDI Storm | `https://www.ncdc.noaa.gov/swdiws/json/nx3structure/{year}?bbox=...` | None (public) | No published limit |

NOAA SWDI iterates one year at a time. For 10-year lookback = 20 HTTP calls per property analysis. Use `asyncio.gather` to parallelize year fetches if latency is a concern — but confirm rate limits first.

## Testing

1. **Score algorithm unit test**: call `compute_risk_scores` with:
   - `flood_zone="AE"`, `storm_count=5`, `hail_count=3` → assert total == 40+15+15 == 70
   - `flood_zone="X"`, all counts 0 → assert total == 0
   - `flood_zone=None`, all counts 0 → assert total == 20 (unknown zone default)
2. **FEMA mock test**: mock `httpx.AsyncClient.get` to return a NFHL fixture; call `fetch_fema_flood_zone` → assert correct zone string extracted.
3. **NOAA mock test**: mock SWDI responses for 3 years; call `fetch_noaa_storm_counts` → assert `storm_count_10yr` and `hail_count_10yr` sum correctly.
4. **Route test**: seed property → GET `/stormshield` → 404. With `?trigger=true` → 202. Insert row → GET → 200.
5. **Celery smoke test**: `analyze_property_storm_risk.apply(args=[str(property_id)])` → assert `StormShieldAnalysis` row created with `total_risk_score` in `[0, 100]`.

```bash
cd backend && alembic upgrade head
cd backend && pytest tests/ -q --no-header -k stormshield
cd frontend && npx tsc --noEmit 2>&1 | grep -i storm
```
