---
name: roofiq-pipeline
name: roofiq-pipeline
description: Build or extend the RoofIQ AI analysis pipeline — satellite imagery fetch, AWS Rekognition roof feature extraction, condition scoring, FastAPI endpoint, Redis caching, and frontend property panel display
---
name: roofiq-pipeline

# RoofIQ Pipeline

## Context

RoofIQ is Maptelli's AI-powered roof condition analysis product. It fetches satellite imagery for a property, submits it to AWS Rekognition for feature detection, derives condition/material/age/cost from the response, and persists the result in `roofiq_analyses`.

**Existing model** — `RoofIQAnalysis` in `backend/app/models/property.py` (lines 68-93):
- `condition` — `RoofCondition` enum: `excellent | good | fair | poor`
- `confidence` — int 0-100 (CHECK constraint enforced)
- `age_years` — int (CHECK constraint: >= 0)
- `material` — `RoofMaterial` enum: `asphalt | metal | tile | slate | wood | unknown`
- `area_sqft` — int
- `slope_degrees` — DECIMAL(5,2)
- `complexity` — `Complexity` enum: `simple | moderate | complex`
- `cost_low / cost_high` — int (USD)
- `imagery_date` — date (source imagery capture date)
- `analysis_date` — datetime (auto-set on insert)
- FK: `property_id` → `properties.id`

**Existing FastAPI route** — `GET /api/v1/properties/{property_id}/roofiq` is scaffolded in `backend/app/api/v1/properties.py` (lines 203-225). It returns cached `RoofIQData` or 404 when no analysis record exists. It does NOT yet trigger analysis on demand.

**Existing Pydantic schema** — `RoofIQData` in `backend/app/schemas/property.py` (lines 50-65).

**Cache TTL** — `settings.CACHE_PRODUCT_ANALYSIS_TTL` = 1800s (30 min), defined in `backend/app/core/config.py`.

**Cache client** — `cache` singleton from `backend/app/core/cache.py`; use `cache.get(key)`, `cache.set(key, value, ttl)`, `cache.delete(key)`.

**Celery pattern** — follow `backend/app/tasks/google_ads_tasks.py` exactly:
- Public task function decorated with `@celery_app.task(name="app.tasks.<module>.<fn_name>")`
- Calls `asyncio.run(_private_async_fn(...))`
- Private async fn uses `async with AsyncSessionLocal() as session:` from `backend/app/core/database.py`
- Commits in a single `await session.commit()` at end of success path
- Error path updates a status field and calls `await session.commit()` before returning `{"success": False}`

**Frontend display** — `frontend/components/property/property-panel.tsx` already renders the `roofiq` block (lines 50-96) using `Badge` with `conditionColors`, cost range, age, material, area, and confidence.

## When to Use

Invoke this skill when asked to:
- Implement on-demand RoofIQ analysis triggered by an API call
- Wire up AWS Rekognition imagery analysis for roofs
- Add a Celery background task for batch roof analysis
- Extend the RoofIQ route to trigger analysis when no record exists
- Tune cost estimation logic or confidence thresholds
- Add the imagery thumbnail to the frontend property panel

## Implementation Steps

### Step 1: Pre-flight reads

Before writing any code, read these files to confirm current state:

1. `backend/app/models/property.py` — confirm `RoofIQAnalysis` fields and enum definitions
2. `backend/app/api/v1/properties.py` lines 203-225 — confirm the `get_roofiq_data` route scaffold
3. `backend/app/schemas/property.py` lines 50-65 — confirm `RoofIQData` fields
4. `backend/app/tasks/google_ads_tasks.py` — Celery task pattern to replicate
5. `backend/app/core/config.py` — confirm `CACHE_PRODUCT_ANALYSIS_TTL` and any AWS env var gaps
6. `backend/app/tasks/celery_app.py` — confirm beat schedule and autodiscover config
7. `frontend/components/property/property-panel.tsx` — confirm what roofiq fields are already rendered

State what you are implementing before touching any file.

### Step 2: Add AWS and imagery config to Settings

**File**: `backend/app/core/config.py`

Add these optional settings to the `Settings` class (keep alphabetical order within the AWS block):

```python
# AWS Rekognition
AWS_ACCESS_KEY_ID: Optional[str] = None
AWS_SECRET_ACCESS_KEY: Optional[str] = None
AWS_REGION: str = "us-east-1"

# Imagery source
GOOGLE_MAPS_STATIC_API_KEY: Optional[str] = None
IMAGERY_SOURCE: str = "google"  # "google" | "nearmap"
NEARMAP_API_KEY: Optional[str] = None
```

Do not hardcode any key values. These are read from environment at startup via `pydantic_settings`.

### Step 3: Create the RoofIQ service

**File**: `backend/app/services/roofiq_service.py` (new file)

Implement three functions:

**`async def fetch_satellite_imagery(lat: float, lng: float) -> bytes`**
- If `settings.IMAGERY_SOURCE == "google"` and `settings.GOOGLE_MAPS_STATIC_API_KEY` is set:
  - Call Google Maps Static API: `https://maps.googleapis.com/maps/api/staticmap?center={lat},{lng}&zoom=19&size=640x640&maptype=satellite&key={key}`
  - Return raw JPEG bytes via `httpx.AsyncClient`
- Else raise `ValueError("No imagery source configured")`

**`async def analyze_roof_with_rekognition(image_bytes: bytes) -> dict`**
- Use `boto3.client("rekognition", region_name=settings.AWS_REGION)` (sync; wrap in `asyncio.get_event_loop().run_in_executor`)
- Call `detect_labels(Image={"Bytes": image_bytes}, MaxLabels=50, MinConfidence=60)`
- Return the raw Rekognition labels list

**`def score_roof_from_labels(labels: list) -> dict`**
- Map Rekognition labels to `RoofIQAnalysis` fields using a lookup table:
  - Labels containing "Damage", "Crack", "Worn" → condition `poor`, lower confidence
  - Labels containing "Shingle", "Tile", "Metal", "Slate", "Wood" → map to `RoofMaterial`
  - Labels containing "Solar Panel" → note in complexity
  - Default condition to `fair` with confidence 60 if no strong signal
- Return dict with keys matching `RoofIQAnalysis` columns (excluding `id`, `property_id`, `analysis_date`)
- Include `cost_low` / `cost_high` estimates based on condition + area (use placeholder formula: `area_sqft * cost_per_sqft` where `poor=8, fair=5, good=3, excellent=2`)

### Step 4: Create the Celery analysis task

**File**: `backend/app/tasks/roofiq_tasks.py` (new file)

Follow the exact structure of `backend/app/tasks/google_ads_tasks.py`:

```python
"""
RoofIQ Background Tasks

Celery tasks for on-demand and batch roof analysis using AWS Rekognition.
"""
from app.tasks.celery_app import celery_app
from app.core.database import AsyncSessionLocal
from app.models.property import Property, RoofIQAnalysis
from app.services.roofiq_service import fetch_satellite_imagery, analyze_roof_with_rekognition, score_roof_from_labels
import logging, asyncio
from sqlalchemy import select
from uuid import UUID

logger = logging.getLogger(__name__)


@celery_app.task(name="app.tasks.roofiq_tasks.analyze_property_roof")
def analyze_property_roof(property_id: str):
    return asyncio.run(_analyze_property_roof(property_id))


async def _analyze_property_roof(property_id: str):
    async with AsyncSessionLocal() as session:
        try:
            result = await session.execute(
                select(Property).where(Property.id == UUID(property_id))
            )
            prop = result.scalar_one_or_none()
            if not prop:
                return {"success": False, "error": "Property not found"}

            image_bytes = await fetch_satellite_imagery(float(prop.latitude), float(prop.longitude))
            labels = await analyze_roof_with_rekognition(image_bytes)
            scores = score_roof_from_labels(labels)

            # Upsert: delete existing analysis then insert fresh
            existing = await session.execute(
                select(RoofIQAnalysis).where(RoofIQAnalysis.property_id == UUID(property_id))
            )
            old = existing.scalar_one_or_none()
            if old:
                await session.delete(old)
                await session.flush()

            analysis = RoofIQAnalysis(property_id=UUID(property_id), **scores)
            session.add(analysis)
            await session.commit()

            logger.info(f"RoofIQ analysis complete for property {property_id}")
            return {"success": True, "property_id": property_id}

        except Exception as e:
            logger.error(f"RoofIQ analysis failed for {property_id}: {e}")
            await session.rollback()
            return {"success": False, "error": str(e)}
```

Register in `backend/app/tasks/celery_app.py` beat schedule (add only if a nightly batch is needed — on-demand triggering does not require a beat entry):

```python
# Optional: nightly batch re-analysis for properties with stale roofiq data (>180 days)
"roofiq-nightly-refresh": {
    "task": "app.tasks.roofiq_tasks.refresh_stale_roofiq_analyses",
    "schedule": crontab(hour=3, minute=0),
},
```

### Step 5: Update the FastAPI route to trigger on-demand analysis

**File**: `backend/app/api/v1/properties.py` — modify `get_roofiq_data` (lines 203-225)

Change the 404 branch to trigger Celery analysis and return HTTP 202:

```python
from app.tasks.roofiq_tasks import analyze_property_roof

@router.get("/{property_id}/roofiq", response_model=RoofIQData)
async def get_roofiq_data(
    property_id: UUID,
    trigger: bool = Query(False, description="Trigger fresh analysis if no data exists"),
    db: AsyncSession = Depends(get_db)
):
    cache_key = f"roofiq:{property_id}"
    cached_data = await cache.get(cache_key)
    if cached_data:
        return RoofIQData(**cached_data)

    query = select(RoofIQAnalysis).where(RoofIQAnalysis.property_id == property_id)
    result = await db.execute(query)
    roofiq = result.scalar_one_or_none()

    if not roofiq:
        if trigger:
            analyze_property_roof.delay(str(property_id))
            raise HTTPException(status_code=202, detail="Analysis triggered; retry in 30 seconds")
        raise HTTPException(status_code=404, detail="RoofIQ data not found")

    roofiq_dict = RoofIQData.from_orm(roofiq).dict()
    await cache.set(cache_key, roofiq_dict, settings.CACHE_PRODUCT_ANALYSIS_TTL)
    return roofiq
```

### Step 6: Frontend — add imagery thumbnail and trigger button

**File**: `frontend/components/property/property-panel.tsx`

Inside the existing `roofiq` card (after the confidence row), add:

```tsx
{/* Trigger analysis if no roofiq data */}
{!property.roofiq && (
  <Card>
    <CardHeader>
      <CardTitle className="text-lg">RoofIQ Analysis</CardTitle>
    </CardHeader>
    <CardContent>
      <Button
        variant="outline"
        className="w-full"
        onClick={() => triggerRoofIQAnalysis(property.id)}
      >
        Run RoofIQ Analysis
      </Button>
    </CardContent>
  </Card>
)}
```

Wire `triggerRoofIQAnalysis` to call `GET /api/v1/properties/{id}/roofiq?trigger=true` and show a toast on 202.

### Step 7: Register the new task module for autodiscovery

**File**: `backend/app/tasks/__init__.py`

Ensure `roofiq_tasks` is importable (the `celery_app.autodiscover_tasks(["app.tasks"])` call in `celery_app.py` will pick it up automatically if the file exists in the tasks package).

## Key Files

| Path | Action |
|------|--------|
| `backend/app/models/property.py` | Read — `RoofIQAnalysis`, `RoofCondition`, `RoofMaterial`, `Complexity` |
| `backend/app/schemas/property.py` | Read — `RoofIQData` |
| `backend/app/api/v1/properties.py` | Modify — `get_roofiq_data` route (lines 203-225) |
| `backend/app/core/config.py` | Modify — add AWS + imagery settings |
| `backend/app/services/roofiq_service.py` | Create |
| `backend/app/tasks/roofiq_tasks.py` | Create |
| `backend/app/tasks/celery_app.py` | Modify — add beat entry if batch job needed |
| `frontend/components/property/property-panel.tsx` | Modify — trigger button, imagery thumbnail |

## External APIs

| API | Endpoint | Auth | Rate Limits |
|-----|----------|------|-------------|
| Google Maps Static | `https://maps.googleapis.com/maps/api/staticmap` | Query param `key=` | 25,000 free loads/mo; 640x640 max |
| Nearmap (alt) | `https://api.nearmap.com/tiles/v3/...` | Header `Authorization: apikey <key>` | Varies by plan |
| AWS Rekognition | `detect_labels` via `boto3` | AWS IAM / access key | 5,000 images/mo free tier |

Use `httpx.AsyncClient` for HTTP calls. Wrap synchronous `boto3` calls in `asyncio.get_event_loop().run_in_executor(None, ...)`.

## Testing

1. **Service unit test**: mock `httpx.AsyncClient` and `boto3.client`, call `score_roof_from_labels` with a fixture label list, assert the returned dict has all required keys and `condition` maps correctly.
2. **Route integration test**: POST a test property, call `GET /api/v1/properties/{id}/roofiq` → expect 404. Call with `?trigger=true` → expect 202. After inserting a `RoofIQAnalysis` record directly, call again → expect 200 with correct schema.
3. **Cache test**: call the route twice in succession; assert the second call returns the cached response (mock `cache.get` to confirm it is called with `roofiq:{id}`).
4. **Celery task smoke test**: call `analyze_property_roof.apply(args=[str(property_id)])` against a test DB with a seeded property; assert a `RoofIQAnalysis` row is created.

Run backend tests with:
```bash
cd backend && pytest tests/ -q --no-header -k roofiq
```

Run TypeScript check:
```bash
cd frontend && npx tsc --noEmit 2>&1 | grep -i roofiq
```
