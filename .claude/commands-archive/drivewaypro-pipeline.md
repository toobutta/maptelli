---
name: drivewaypro-pipeline
name: drivewaypro-pipeline
description: Build or extend the DrivewayPro driveway condition analysis pipeline — satellite imagery fetch, AWS Rekognition surface and cracking detection, condition scoring, cost estimation, and frontend property panel display
---
name: drivewaypro-pipeline

# DrivewayPro Pipeline

## Context

DrivewayPro assesses driveway condition using the same satellite imagery + AWS Rekognition approach as RoofIQ. Because the two pipelines share the imagery fetch and Rekognition invocation pattern, the RoofIQ service (`backend/app/services/roofiq_service.py`) should be refactored into a shared `imagery_service.py` before or alongside this implementation.

**Existing model** — `DrivewayProAnalysis` in `backend/app/models/property.py` (lines 131-151):
- `condition` — reuses `RoofCondition` enum: `excellent | good | fair | poor`
- `confidence` — int 0-100
- `area_sqft` — int
- `surface_type` — String(50): `"asphalt"`, `"concrete"`, `"pavers"`, `"gravel"`, `"unknown"`
- `cracking_severity` — String(20): `"none"`, `"minor"`, `"moderate"`, `"severe"`
- `sealing_recommended` — bool
- `estimated_cost_low / estimated_cost_high` — int (USD)
- `imagery_date` — date
- `analysis_date` — datetime (auto-set)
- FK: `property_id` → `properties.id`

**Existing Pydantic schema** — `DrivewayProData` in `backend/app/schemas/property.py` (lines 98-111).

**No route currently exists** for `GET /api/v1/properties/{id}/drivewaypro`. It must be added to `backend/app/api/v1/properties.py` following the same pattern as `/roofiq` and `/solarfit`.

**Cache TTL** — `settings.CACHE_PRODUCT_ANALYSIS_TTL` = 1800s.

**Celery pattern** — follow `backend/app/tasks/google_ads_tasks.py` exactly.

**Frontend display** — `frontend/components/property/property-panel.tsx` renders `roofiq` and `solarfit` blocks but has no `drivewaypro` block yet. It must be added.

## When to Use

Invoke this skill when asked to:
- Implement DrivewayPro analysis endpoint and Celery task
- Add driveway condition detection to the satellite imagery pipeline
- Add a `/drivewaypro` route to the properties router
- Display driveway condition and sealing recommendation in the property panel
- Refactor shared imagery/Rekognition code into a shared service

## Implementation Steps

### Step 1: Pre-flight reads

Before writing any code, read:

1. `backend/app/models/property.py` — confirm `DrivewayProAnalysis` fields and the `RoofCondition` enum it reuses
2. `backend/app/schemas/property.py` lines 98-111 — confirm `DrivewayProData`
3. `backend/app/api/v1/properties.py` lines 203-250 — study the `/roofiq` and `/solarfit` patterns you must replicate
4. `backend/app/tasks/google_ads_tasks.py` — Celery task structure
5. `backend/app/services/roofiq_service.py` (if it exists) — determine whether to extract shared imagery utilities
6. `frontend/components/property/property-panel.tsx` — find where to insert the `drivewaypro` card

State what files you will create/modify before touching any file.

### Step 2: Extract shared imagery utilities (if RoofIQ service exists)

**File**: `backend/app/services/imagery_service.py` (new or rename from `roofiq_service.py`)

If `roofiq_service.py` exists, extract the imagery fetch and Rekognition invocation into a shared module so both RoofIQ and DrivewayPro import from one place:

```python
# backend/app/services/imagery_service.py
"""
Shared satellite imagery fetch and AWS Rekognition utilities.
Used by RoofIQ and DrivewayPro pipelines.
"""
import httpx
import asyncio
import boto3
from app.core.config import settings


async def fetch_satellite_imagery(lat: float, lng: float) -> bytes:
    """Fetch satellite imagery for a lat/lng coordinate as JPEG bytes."""
    if settings.IMAGERY_SOURCE == "google" and settings.GOOGLE_MAPS_STATIC_API_KEY:
        url = (
            f"https://maps.googleapis.com/maps/api/staticmap"
            f"?center={lat},{lng}&zoom=19&size=640x640&maptype=satellite"
            f"&key={settings.GOOGLE_MAPS_STATIC_API_KEY}"
        )
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.get(url)
            response.raise_for_status()
            return response.content
    raise ValueError("No imagery source configured. Set GOOGLE_MAPS_STATIC_API_KEY.")


async def detect_image_labels(image_bytes: bytes, max_labels: int = 50, min_confidence: float = 60.0) -> list:
    """Call AWS Rekognition detect_labels and return the labels list."""
    def _call():
        client = boto3.client(
            "rekognition",
            region_name=settings.AWS_REGION,
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        )
        response = client.detect_labels(
            Image={"Bytes": image_bytes},
            MaxLabels=max_labels,
            MinConfidence=min_confidence,
        )
        return response.get("Labels", [])

    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(None, _call)
```

Update `backend/app/services/roofiq_service.py` to import from `imagery_service` instead of duplicating the fetch/detect code.

### Step 3: Create the DrivewayPro service

**File**: `backend/app/services/drivewaypro_service.py` (new file)

```python
"""
DrivewayPro Service

Scores driveway condition from AWS Rekognition labels.
"""
from app.services.imagery_service import fetch_satellite_imagery, detect_image_labels


async def analyze_driveway(lat: float, lng: float) -> dict:
    image_bytes = await fetch_satellite_imagery(lat, lng)
    labels = await detect_image_labels(image_bytes)
    return score_driveway_from_labels(labels)


def score_driveway_from_labels(labels: list) -> dict:
    """
    Map Rekognition label names to DrivewayProAnalysis fields.

    Surface type detection:
      - "Asphalt", "Tarmac", "Road" → "asphalt"
      - "Concrete", "Cement"        → "concrete"
      - "Cobblestone", "Paver"      → "pavers"
      - "Gravel", "Pebble"          → "gravel"
      - default                     → "unknown"

    Condition / cracking detection:
      - "Crack", "Pothole", "Damage" with Confidence >= 80 → condition "poor",  cracking "severe"
      - "Crack", "Damage"            with Confidence 60-80 → condition "fair",  cracking "moderate"
      - "Wear", "Stain"              with any confidence   → condition "fair",  cracking "minor"
      - No damage labels                                   → condition "good",  cracking "none"

    Sealing recommendation:
      - Recommended when condition is "fair" or surface_type is "asphalt" and cracking != "none"

    Cost estimation (USD per sq ft installed):
      - asphalt:  poor=$4-6, fair=$2-4, good=$0.5-1.5 (sealing), excellent=$0
      - concrete:  poor=$8-12, fair=$5-8, good=$1-2, excellent=$0
      - pavers:    poor=$10-15, fair=$6-10
      - gravel:    poor=$2-4, fair=$1-2
    Default area_sqft = 400 (typical residential driveway) when roof area is unavailable.
    """
    label_names = {lbl["Name"].lower() for lbl in labels}
    label_map = {lbl["Name"].lower(): lbl["Confidence"] for lbl in labels}

    # Surface type
    if any(k in label_names for k in ("asphalt", "tarmac", "road surface")):
        surface_type = "asphalt"
    elif any(k in label_names for k in ("concrete", "cement")):
        surface_type = "concrete"
    elif any(k in label_names for k in ("cobblestone", "paver", "brick")):
        surface_type = "pavers"
    elif any(k in label_names for k in ("gravel", "pebble", "dirt road")):
        surface_type = "gravel"
    else:
        surface_type = "unknown"

    # Condition and cracking
    crack_confidence = max(
        (label_map.get(k, 0) for k in ("crack", "pothole", "damage", "wear")),
        default=0,
    )
    if crack_confidence >= 80:
        condition, cracking = "poor", "severe"
    elif crack_confidence >= 60:
        condition, cracking = "fair", "moderate"
    elif crack_confidence >= 40:
        condition, cracking = "fair", "minor"
    else:
        condition, cracking = "good", "none"

    area_sqft = 400
    sealing_recommended = (
        condition in ("fair",) or
        (surface_type == "asphalt" and cracking != "none")
    )

    cost_table = {
        "asphalt":  {"poor": (4, 6), "fair": (2, 4), "good": (0.5, 1.5), "excellent": (0, 0)},
        "concrete": {"poor": (8, 12), "fair": (5, 8), "good": (1, 2), "excellent": (0, 0)},
        "pavers":   {"poor": (10, 15), "fair": (6, 10), "good": (2, 4), "excellent": (0, 0)},
        "gravel":   {"poor": (2, 4), "fair": (1, 2), "good": (0.5, 1), "excellent": (0, 0)},
        "unknown":  {"poor": (5, 8), "fair": (3, 5), "good": (1, 2), "excellent": (0, 0)},
    }
    lo_rate, hi_rate = cost_table[surface_type][condition]
    estimated_cost_low = int(area_sqft * lo_rate)
    estimated_cost_high = int(area_sqft * hi_rate)

    return {
        "condition": condition,
        "confidence": max(50, int(crack_confidence)),
        "area_sqft": area_sqft,
        "surface_type": surface_type,
        "cracking_severity": cracking,
        "sealing_recommended": sealing_recommended,
        "estimated_cost_low": estimated_cost_low,
        "estimated_cost_high": estimated_cost_high,
        "imagery_date": None,  # Set from imagery metadata when available
    }
```

### Step 4: Create the Celery task

**File**: `backend/app/tasks/drivewaypro_tasks.py` (new file)

Follow `backend/app/tasks/google_ads_tasks.py` exactly:

```python
"""
DrivewayPro Background Tasks

Celery tasks for on-demand driveway condition analysis.
"""
from app.tasks.celery_app import celery_app
from app.core.database import AsyncSessionLocal
from app.models.property import Property, DrivewayProAnalysis
from app.services.drivewaypro_service import analyze_driveway
import logging, asyncio
from sqlalchemy import select
from uuid import UUID

logger = logging.getLogger(__name__)


@celery_app.task(name="app.tasks.drivewaypro_tasks.analyze_property_driveway")
def analyze_property_driveway(property_id: str):
    return asyncio.run(_analyze_property_driveway(property_id))


async def _analyze_property_driveway(property_id: str):
    async with AsyncSessionLocal() as session:
        try:
            result = await session.execute(
                select(Property).where(Property.id == UUID(property_id))
            )
            prop = result.scalar_one_or_none()
            if not prop:
                return {"success": False, "error": "Property not found"}

            scores = await analyze_driveway(float(prop.latitude), float(prop.longitude))

            existing = await session.execute(
                select(DrivewayProAnalysis).where(DrivewayProAnalysis.property_id == UUID(property_id))
            )
            old = existing.scalar_one_or_none()
            if old:
                await session.delete(old)
                await session.flush()

            analysis = DrivewayProAnalysis(property_id=UUID(property_id), **scores)
            session.add(analysis)
            await session.commit()

            logger.info(f"DrivewayPro analysis complete for property {property_id}")
            return {"success": True, "property_id": property_id}

        except Exception as e:
            logger.error(f"DrivewayPro analysis failed for {property_id}: {e}")
            await session.rollback()
            return {"success": False, "error": str(e)}
```

### Step 5: Add the FastAPI route

**File**: `backend/app/api/v1/properties.py`

After the existing `get_solarfit_data` route (line 250), add:

```python
from app.schemas.property import DrivewayProData
from app.tasks.drivewaypro_tasks import analyze_property_driveway

@router.get("/{property_id}/drivewaypro", response_model=DrivewayProData)
async def get_drivewaypro_data(
    property_id: UUID,
    trigger: bool = Query(False, description="Trigger fresh analysis if no data exists"),
    db: AsyncSession = Depends(get_db)
):
    """Get DrivewayPro analysis for a specific property"""
    cache_key = f"drivewaypro:{property_id}"
    cached_data = await cache.get(cache_key)
    if cached_data:
        return DrivewayProData(**cached_data)

    query = select(DrivewayProAnalysis).where(DrivewayProAnalysis.property_id == property_id)
    result = await db.execute(query)
    drivewaypro = result.scalar_one_or_none()

    if not drivewaypro:
        if trigger:
            analyze_property_driveway.delay(str(property_id))
            raise HTTPException(status_code=202, detail="Analysis triggered; retry in 30 seconds")
        raise HTTPException(status_code=404, detail="DrivewayPro data not found")

    dp_dict = DrivewayProData.from_orm(drivewaypro).dict()
    await cache.set(cache_key, dp_dict, settings.CACHE_PRODUCT_ANALYSIS_TTL)
    return drivewaypro
```

Confirm `DrivewayProData` is already imported at the top of the file via the `app.models.property` import; if not, add it.

### Step 6: Frontend — driveway condition card

**File**: `frontend/components/property/property-panel.tsx`

After the closing `}` of the `solarfit` card block (around line 156) and before the export button block, insert:

```tsx
{property.drivewaypro && (
  <Card>
    <CardHeader>
      <CardTitle className="text-lg">DrivewayPro Analysis</CardTitle>
      <CardDescription>Driveway condition and service recommendation</CardDescription>
    </CardHeader>
    <CardContent className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">Condition</span>
        <Badge className={`${conditionColors[property.drivewaypro.condition]} text-white`}>
          {property.drivewaypro.condition.charAt(0).toUpperCase() +
            property.drivewaypro.condition.slice(1)}
        </Badge>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">Surface Type</span>
        <span className="font-medium capitalize">{property.drivewaypro.surface_type}</span>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">Cracking</span>
        <span className="font-medium capitalize">{property.drivewaypro.cracking_severity}</span>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">Area</span>
        <span className="font-medium">{property.drivewaypro.area_sqft} sq ft</span>
      </div>

      {property.drivewaypro.sealing_recommended && (
        <div className="rounded-md bg-yellow-50 border border-yellow-200 px-3 py-2 text-sm text-yellow-800">
          Sealing recommended to extend driveway life
        </div>
      )}

      <Separator />

      <div>
        <p className="text-sm text-muted-foreground mb-1">Service Cost Estimate</p>
        <p className="text-lg font-semibold">
          ${property.drivewaypro.estimated_cost_low.toLocaleString()} –
          ${property.drivewaypro.estimated_cost_high.toLocaleString()}
        </p>
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Confidence</span>
        <span>{property.drivewaypro.confidence}%</span>
      </div>
    </CardContent>
  </Card>
)}
```

The `conditionColors` map is already defined at the top of the file (line 16) and maps `excellent/good/fair/poor` — it applies directly to `DrivewayProAnalysis.condition` since both use the same `RoofCondition` enum values.

Also update `frontend/types/property.ts` to add `drivewaypro` to the `Property` interface if it is not already present:

```typescript
drivewaypro: {
  condition: 'excellent' | 'good' | 'fair' | 'poor'
  confidence: number
  area_sqft: number | null
  surface_type: string | null
  cracking_severity: string | null
  sealing_recommended: boolean | null
  estimated_cost_low: number | null
  estimated_cost_high: number | null
  imagery_date: string | null
  analysis_date: string
} | null
```

## Key Files

| Path | Action |
|------|--------|
| `backend/app/models/property.py` | Read — `DrivewayProAnalysis`, `RoofCondition` enum |
| `backend/app/schemas/property.py` | Read — `DrivewayProData` (lines 98-111) |
| `backend/app/api/v1/properties.py` | Modify — add `get_drivewaypro_data` route after line 250 |
| `backend/app/services/imagery_service.py` | Create (shared imagery/Rekognition utilities) |
| `backend/app/services/drivewaypro_service.py` | Create |
| `backend/app/services/roofiq_service.py` | Modify — import from `imagery_service` if it exists |
| `backend/app/tasks/drivewaypro_tasks.py` | Create |
| `frontend/components/property/property-panel.tsx` | Modify — add `drivewaypro` card |
| `frontend/types/property.ts` | Modify — add `drivewaypro` field to `Property` interface |

## External APIs

| API | Endpoint | Auth | Rate Limits |
|-----|----------|------|-------------|
| Google Maps Static | `https://maps.googleapis.com/maps/api/staticmap` | Query param `key=` | 25,000 free loads/mo |
| AWS Rekognition | `detect_labels` via `boto3` | AWS IAM / access key | 5,000 images/mo free tier |

Same imagery and Rekognition configuration as RoofIQ. Shares `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, and `GOOGLE_MAPS_STATIC_API_KEY` from `settings`.

## Testing

1. **Label mapping unit test**: call `score_driveway_from_labels` with fixture label sets covering each surface type and cracking severity branch. Assert `surface_type`, `condition`, `cracking_severity`, and `sealing_recommended` return the correct values for each case.
2. **Zero-crack test**: labels with no crack/damage entries → assert `condition == "good"`, `cracking_severity == "none"`, `sealing_recommended == False`.
3. **Route test**: seed property, call `GET /api/v1/properties/{id}/drivewaypro` → 404. Call with `?trigger=true` → 202. Insert `DrivewayProAnalysis` row, call again → 200 with correct schema shape.
4. **Celery smoke test**: `analyze_property_driveway.apply(args=[str(property_id)])` against test DB → assert row created.
5. **Frontend type check**: `cd frontend && npx tsc --noEmit 2>&1 | grep -i driveway`

```bash
cd backend && pytest tests/ -q --no-header -k drivewaypro
```
