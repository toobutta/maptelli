---
name: solarfit-pipeline
name: solarfit-pipeline
description: Build or extend the SolarFit solar potential analysis pipeline — NREL PVWatts v8 API integration, ROI calculation, Celery async task, FastAPI endpoint, and frontend score gauge with payback timeline
---
name: solarfit-pipeline

# SolarFit Pipeline

## Context

SolarFit scores a property's solar potential (0-100) by calling the NREL PVWatts v8 API (free, no auth required beyond an API key registered at developer.nrel.gov). It derives panel layout, estimated cost, annual savings, and ROI payback period from the PVWatts response and property geometry.

**Existing model** — `SolarFitAnalysis` in `backend/app/models/property.py` (lines 96-128):
- `score` — int 0-100, indexed (CHECK constraint enforced)
- `confidence` — int 0-100 (CHECK constraint)
- `annual_kwh_potential` — int
- `panel_count` — int
- `panel_layout` — JSONB (GeoJSON MultiPolygon of panel positions on roof)
- `system_size_kw` — DECIMAL(6,2)
- `estimated_cost` — int (USD, full system install)
- `annual_savings` — int (USD/yr)
- `roi_years` — DECIMAL(5,1)
- `shading_spring / shading_summer / shading_fall / shading_winter` — DECIMAL(3,2) (fraction 0.0-1.0)
- `orientation` — String(20) e.g. `"south"`, `"southwest"`
- `tilt_degrees` — DECIMAL(5,2)
- `analysis_date` — datetime (auto-set)
- FK: `property_id` → `properties.id`

**Existing FastAPI route** — `GET /api/v1/properties/{property_id}/solarfit` is scaffolded in `backend/app/api/v1/properties.py` (lines 228-250). Returns cached `SolarFitData` or 404 when no record exists.

**Existing Pydantic schema** — `SolarFitData` in `backend/app/schemas/property.py` (lines 67-95). Note the `build_shading_analysis` validator assembles a `shading_analysis` dict from the four seasonal columns.

**Cache TTL** — `settings.CACHE_PRODUCT_ANALYSIS_TTL` = 1800s (30 min).

**Celery pattern** — follow `backend/app/tasks/google_ads_tasks.py` exactly: public `@celery_app.task` wrapper calls `asyncio.run(_private_async_fn(...))`. Private fn uses `async with AsyncSessionLocal() as session:`.

**Frontend display** — `frontend/components/property/property-panel.tsx` renders the `solarfit` block (lines 98-156) with a progress-bar score gauge, annual production, system size, panel count, estimated cost, annual savings, and ROI period.

## When to Use

Invoke this skill when asked to:
- Implement SolarFit analysis using NREL PVWatts v8
- Add on-demand or batch solar scoring as a Celery task
- Extend the `/solarfit` route to trigger analysis on demand
- Improve the ROI formula or add financing scenarios
- Add a recharts payback timeline chart to the frontend
- Add a score gauge component (radial/arc) to the property panel

## Implementation Steps

### Step 1: Pre-flight reads

Before writing any code, read these files:

1. `backend/app/models/property.py` — confirm `SolarFitAnalysis` fields and constraints
2. `backend/app/api/v1/properties.py` lines 228-250 — confirm the `get_solarfit_data` scaffold
3. `backend/app/schemas/property.py` lines 67-95 — confirm `SolarFitData` and shading validator
4. `backend/app/tasks/google_ads_tasks.py` — Celery task pattern to replicate exactly
5. `backend/app/core/config.py` — confirm where to add `NREL_API_KEY`
6. `frontend/components/property/property-panel.tsx` lines 98-156 — confirm current solarfit render

State the full list of files you will create/modify before touching any file.

### Step 2: Add NREL config to Settings

**File**: `backend/app/core/config.py`

Add inside the `Settings` class:

```python
# NREL PVWatts
NREL_API_KEY: str = "DEMO_KEY"  # Register at developer.nrel.gov; DEMO_KEY allows 50 req/day
```

`DEMO_KEY` is a valid NREL key for development (50 requests/day, no registration). Override with a real key via environment variable in production.

### Step 3: Create the SolarFit service

**File**: `backend/app/services/solarfit_service.py` (new file)

**`async def call_pvwatts(lat: float, lng: float, system_capacity_kw: float = 4.0, azimuth: float = 180.0, tilt: float = 20.0, losses: float = 14.0) -> dict`**

Call NREL PVWatts v8 using `httpx.AsyncClient`:

```
GET https://developer.nrel.gov/api/pvwatts/v8.json
  ?api_key={settings.NREL_API_KEY}
  &lat={lat}
  &lon={lng}
  &system_capacity={system_capacity_kw}
  &azimuth={azimuth}
  &tilt={tilt}
  &array_type=1        # fixed roof mount
  &module_type=1       # premium modules
  &losses={losses}
```

PVWatts v8 response shape (key fields):
```json
{
  "outputs": {
    "ac_annual": 6200.5,          // annual AC energy kWh
    "solrad_annual": 5.1,         // avg daily solar radiation kWh/m²/day
    "capacity_factor": 17.7,      // %
    "ac_monthly": [460, 510, ...] // 12 monthly values
  },
  "station_info": {
    "lat": 30.27, "lon": -97.74, "elev": 150,
    "distance": 3200              // meters from query point to weather station
  }
}
```

Return the full `outputs` dict merged with `station_info`.

**`def compute_solarfit_scores(pvwatts: dict, roof_area_sqft: int = 1800, electricity_rate_kwh: float = 0.13) -> dict`**

Derive all `SolarFitAnalysis` fields from PVWatts output:

```python
PANEL_AREA_SQFT = 17.5          # ~1.63 m² per 400W panel
PANEL_WATT_PEAK = 400
COST_PER_WATT = 2.80            # installed $/W (US national average 2024)

annual_kwh = int(pvwatts["ac_annual"])
usable_roof_sqft = roof_area_sqft * 0.65  # 65% of roof usable after obstructions
panel_count = int(usable_roof_sqft / PANEL_AREA_SQFT)
system_size_kw = round(panel_count * PANEL_WATT_PEAK / 1000, 2)
estimated_cost = int(system_size_kw * 1000 * COST_PER_WATT)
annual_savings = int(annual_kwh * electricity_rate_kwh)
roi_years = round(estimated_cost / annual_savings, 1) if annual_savings > 0 else 99.0

# Score: normalize solrad_annual against best-case US value (7.0 kWh/m²/day)
raw_score = min(100, int((pvwatts["solrad_annual"] / 7.0) * 100))
score = max(0, raw_score)

return {
    "score": score,
    "confidence": 80,  # PVWatts is government-modeled; high baseline confidence
    "annual_kwh_potential": annual_kwh,
    "panel_count": panel_count,
    "system_size_kw": system_size_kw,
    "estimated_cost": estimated_cost,
    "annual_savings": annual_savings,
    "roi_years": roi_years,
    "shading_spring": 0.05,   # placeholder; improve with Mapbox Shadow API if available
    "shading_summer": 0.03,
    "shading_fall": 0.07,
    "shading_winter": 0.12,
    "orientation": "south",
    "tilt_degrees": 20.0,
    "panel_layout": None,     # GeoJSON panel layout requires roof polygon; set to None initially
}
```

ROI formula: `roi_years = estimated_cost / annual_savings`. A value > 25 years should lower the score by 20 points as a penalty — add this adjustment in `compute_solarfit_scores`.

### Step 4: Create the Celery task

**File**: `backend/app/tasks/solarfit_tasks.py` (new file)

Follow the exact structure of `backend/app/tasks/google_ads_tasks.py`:

```python
"""
SolarFit Background Tasks

Celery tasks for on-demand and batch solar potential analysis via NREL PVWatts.
"""
from app.tasks.celery_app import celery_app
from app.core.database import AsyncSessionLocal
from app.models.property import Property, SolarFitAnalysis
from app.services.solarfit_service import call_pvwatts, compute_solarfit_scores
import logging, asyncio
from sqlalchemy import select
from uuid import UUID

logger = logging.getLogger(__name__)


@celery_app.task(name="app.tasks.solarfit_tasks.analyze_property_solar")
def analyze_property_solar(property_id: str):
    return asyncio.run(_analyze_property_solar(property_id))


async def _analyze_property_solar(property_id: str):
    async with AsyncSessionLocal() as session:
        try:
            result = await session.execute(
                select(Property).where(Property.id == UUID(property_id))
            )
            prop = result.scalar_one_or_none()
            if not prop:
                return {"success": False, "error": "Property not found"}

            pvwatts = await call_pvwatts(float(prop.latitude), float(prop.longitude))
            scores = compute_solarfit_scores(pvwatts)

            existing = await session.execute(
                select(SolarFitAnalysis).where(SolarFitAnalysis.property_id == UUID(property_id))
            )
            old = existing.scalar_one_or_none()
            if old:
                await session.delete(old)
                await session.flush()

            analysis = SolarFitAnalysis(property_id=UUID(property_id), **scores)
            session.add(analysis)
            await session.commit()

            logger.info(f"SolarFit analysis complete for property {property_id}")
            return {"success": True, "property_id": property_id, "score": scores["score"]}

        except Exception as e:
            logger.error(f"SolarFit analysis failed for {property_id}: {e}")
            await session.rollback()
            return {"success": False, "error": str(e)}
```

### Step 5: Update the FastAPI route to trigger on-demand analysis

**File**: `backend/app/api/v1/properties.py` — modify `get_solarfit_data` (lines 228-250)

Add `trigger: bool = Query(False)` parameter and 202 dispatch on missing data, mirroring the RoofIQ pattern:

```python
from app.tasks.solarfit_tasks import analyze_property_solar

@router.get("/{property_id}/solarfit", response_model=SolarFitData)
async def get_solarfit_data(
    property_id: UUID,
    trigger: bool = Query(False, description="Trigger fresh analysis if no data exists"),
    db: AsyncSession = Depends(get_db)
):
    cache_key = f"solarfit:{property_id}"
    cached_data = await cache.get(cache_key)
    if cached_data:
        return SolarFitData(**cached_data)

    query = select(SolarFitAnalysis).where(SolarFitAnalysis.property_id == property_id)
    result = await db.execute(query)
    solarfit = result.scalar_one_or_none()

    if not solarfit:
        if trigger:
            analyze_property_solar.delay(str(property_id))
            raise HTTPException(status_code=202, detail="Analysis triggered; retry in 30 seconds")
        raise HTTPException(status_code=404, detail="SolarFit data not found")

    solarfit_dict = SolarFitData.from_orm(solarfit).dict()
    await cache.set(cache_key, solarfit_dict, settings.CACHE_PRODUCT_ANALYSIS_TTL)
    return solarfit
```

### Step 6: Frontend — score gauge and ROI payback chart

**File**: `frontend/components/property/property-panel.tsx`

The existing score bar (lines 107-115) uses a simple linear progress bar. To upgrade to a radial gauge, use `recharts` `RadialBarChart` (already available through shadcn/ui peer dependencies if recharts is installed):

```tsx
import { RadialBarChart, RadialBar, ResponsiveContainer } from 'recharts'

// Replace the existing score bar block with:
<div className="flex items-center justify-center py-2">
  <ResponsiveContainer width={120} height={120}>
    <RadialBarChart
      innerRadius="60%"
      outerRadius="100%"
      data={[{ value: property.solarfit.score, fill: '#f59e0b' }]}
      startAngle={180}
      endAngle={0}
    >
      <RadialBar dataKey="value" cornerRadius={4} />
    </RadialBarChart>
  </ResponsiveContainer>
  <span className="absolute text-2xl font-bold">{property.solarfit.score}</span>
</div>
```

Add a payback timeline bar below the ROI row:

```tsx
<div className="mt-2">
  <p className="text-xs text-muted-foreground mb-1">Payback period</p>
  <div className="h-2 bg-muted rounded-full overflow-hidden">
    <div
      className="h-full bg-green-500"
      style={{ width: `${Math.min(100, (25 - property.solarfit.roi_years) / 25 * 100)}%` }}
    />
  </div>
  <div className="flex justify-between text-xs text-muted-foreground mt-0.5">
    <span>0 yr</span>
    <span>25 yr</span>
  </div>
</div>
```

Check if `recharts` is already in `frontend/package.json` before adding the install step. If missing, add it.

## Key Files

| Path | Action |
|------|--------|
| `backend/app/models/property.py` | Read — `SolarFitAnalysis` fields and constraints |
| `backend/app/schemas/property.py` | Read — `SolarFitData` and shading validator |
| `backend/app/api/v1/properties.py` | Modify — `get_solarfit_data` route (lines 228-250) |
| `backend/app/core/config.py` | Modify — add `NREL_API_KEY` |
| `backend/app/services/solarfit_service.py` | Create |
| `backend/app/tasks/solarfit_tasks.py` | Create |
| `backend/app/tasks/celery_app.py` | Modify — optional beat entry for nightly batch |
| `frontend/components/property/property-panel.tsx` | Modify — score gauge, payback chart |
| `frontend/package.json` | Check/add `recharts` if missing |

## External APIs

| API | Endpoint | Auth | Rate Limits |
|-----|----------|------|-------------|
| NREL PVWatts v8 | `https://developer.nrel.gov/api/pvwatts/v8.json` | Query param `api_key=` | DEMO_KEY: 50/day; registered key: 1,000/hr |

Registration: https://developer.nrel.gov/signup/ (free, instant approval).

Required query parameters: `lat`, `lon`, `system_capacity`, `azimuth`, `tilt`, `array_type`, `module_type`, `losses`.

Always check for `"errors"` key in the PVWatts response before accessing `"outputs"`. A valid response has `"errors": []`.

## Testing

1. **Service unit test**: mock `httpx.AsyncClient.get` to return a PVWatts fixture response. Call `compute_solarfit_scores` with that output and assert `score` is in `[0, 100]`, `roi_years > 0`, `annual_savings > 0`, and all required dict keys are present.
2. **Route test**: seed a property, call `GET /api/v1/properties/{id}/solarfit` → expect 404. Call with `?trigger=true` → expect 202. Insert a `SolarFitAnalysis` row directly, call again → expect 200 with `score` field.
3. **ROI edge case**: pass `annual_savings=0` to `compute_solarfit_scores` and assert `roi_years == 99.0` (no division by zero).
4. **Celery smoke test**: run `analyze_property_solar.apply(args=[str(property_id)])` against test DB, assert `SolarFitAnalysis` row created.

```bash
cd backend && pytest tests/ -q --no-header -k solarfit
cd frontend && npx tsc --noEmit 2>&1 | grep -i solarfit
```
