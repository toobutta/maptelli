---
name: ai-pipeline
description: Build or extend any Maptelli AI analysis product using the 5-layer pattern — model, schema, Celery task, FastAPI endpoint, React Query hook — with product-specific sections for RoofIQ, SolarFit, StormShield, DrivewayPro, PermitScope, LotWatch, and TradeZone
allowed-tools: Read, Write, Edit, Bash, Glob, Grep, WebSearch, WebFetch
model: inherit
---

# Maptelli AI Analysis Pipeline

Use this skill when asked to build, extend, or debug any Maptelli AI-powered property analysis product. All AI pipelines follow the established 5-layer pattern used across the product catalog.

## Scope

$ARGUMENTS

If a product name is provided (e.g., `/ai-pipeline RoofIQ`), focus exclusively on that product's layers. If no scope is given, show the full 5-layer pattern and all product-specific sections.

## When to Use

- Building a new analysis product (e.g. FoundationScan, FloodRisk, EnergyScore)
- Adding a new Anthropic-powered scoring model to an existing product
- Extending an existing pipeline with additional data sources
- Debugging a Celery task that runs Claude API analysis
- Adding structured output fields to an analysis model
- Implementing on-demand or batch analysis triggered by an API call
- Wiring up external API data (NREL, NOAA, FEMA, AWS Rekognition, OpenPermit, etc.)

---

## Section 1: Universal 5-Layer Pattern

Every AI pipeline consists of exactly these five layers:

```
1. SQLAlchemy model     — stores analysis results (models/property.py or models/<product>.py)
2. Pydantic schema      — request/response validation (schemas/property.py or schemas/<product>.py)
3. Celery task          — async background job (tasks/<product>_tasks.py)
4. FastAPI endpoint     — triggers task, returns cached result (api/v1/properties.py or api/v1/<product>.py)
5. React Query hook     — frontend polling (lib/hooks/use-properties.ts or dedicated hook)
```

### Layer 1: SQLAlchemy Model

Add the analysis table following the existing 1:1 pattern with `Property`:

```python
class NewProductAnalysis(Base):
    __tablename__ = "newproduct_analyses"

    id: Mapped[int] = mapped_column(primary_key=True)
    property_id: Mapped[int] = mapped_column(
        ForeignKey("properties.id", ondelete="CASCADE"),
        unique=True,  # 1:1 with property
        index=True,
    )
    # --- Analysis fields ---
    score: Mapped[float | None] = mapped_column(Float, nullable=True)
    risk_level: Mapped[str | None] = mapped_column(String(20), nullable=True)
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    raw_output: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # --- Metadata ---
    analyzed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    model_version: Mapped[str | None] = mapped_column(String(50), nullable=True)
    status: Mapped[str] = mapped_column(
        String(20), default="pending"
    )  # pending | running | complete | error
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    property: Mapped["Property"] = relationship(back_populates="newproduct_analysis")
```

Add the back-reference on the `Property` model:
```python
newproduct_analysis: Mapped["NewProductAnalysis | None"] = relationship(
    back_populates="property", uselist=False, cascade="all, delete-orphan"
)
```

Generate and run the Alembic migration:
```bash
alembic revision --autogenerate -m "add newproduct_analyses table"
alembic upgrade head
```

### Layer 2: Pydantic Schemas

Add to `backend/app/schemas/property.py` (or a dedicated schema file):

```python
class NewProductAnalysisResult(BaseModel):
    """Structured output parsed from Claude's response."""
    score: float = Field(ge=0.0, le=100.0, description="0-100 composite score")
    risk_level: Literal["low", "moderate", "high", "critical"]
    summary: str = Field(max_length=500)
    key_findings: list[str] = Field(max_items=5)
    confidence: float = Field(ge=0.0, le=1.0)
    data_sources_used: list[str]

class NewProductAnalysisResponse(BaseModel):
    property_id: int
    status: str
    score: float | None
    risk_level: str | None
    summary: str | None
    key_findings: list[str] | None
    analyzed_at: datetime | None
    model_version: str | None

    model_config = ConfigDict(from_attributes=True)
```

### Layer 3: Celery Task

Create `backend/app/tasks/newproduct_tasks.py`. Follow the exact structure of `backend/app/tasks/google_ads_tasks.py`:
- Public task function decorated with `@celery_app.task(name="app.tasks.<module>.<fn_name>")`
- Calls `asyncio.run(_private_async_fn(...))`
- Private async fn uses `async with AsyncSessionLocal() as session:` from `backend/app/core/database.py`
- Commits in a single `await session.commit()` at end of success path
- Error path updates a status field and calls `await session.commit()` before returning `{"success": False}`

```python
import anthropic
from celery import shared_task
from sqlalchemy import select
from app.core.database import SyncSessionLocal
from app.models.property import Property, NewProductAnalysis
from app.schemas.property import NewProductAnalysisResult
import json

MODEL = "claude-opus-4-5"
MODEL_VERSION = "newproduct-v1.0"

SYSTEM_PROMPT = """You are an expert property analyst specializing in [domain].
Analyze the provided property data and return a structured JSON assessment.
Be precise, cite specific data points, and flag any data gaps."""

def build_analysis_prompt(property: Property) -> str:
    return f"""Analyze this property for [specific risk/opportunity]:

Property Details:
- Address: {property.address}, {property.city}, {property.state} {property.zip_code}
- Type: {property.property_type}
- Year Built: {property.year_built}
- Square Footage: {property.square_footage}
- Lot Size: {property.lot_size_sqft}
- Estimated Value: ${property.estimated_value:,.0f}

Return a JSON object matching this exact schema:
{{
  "score": <float 0-100>,
  "risk_level": <"low"|"moderate"|"high"|"critical">,
  "summary": <string max 500 chars>,
  "key_findings": [<up to 5 strings>],
  "confidence": <float 0-1>,
  "data_sources_used": [<list of data fields used>]
}}"""


@shared_task(
    bind=True,
    max_retries=3,
    default_retry_delay=30,
    name="newproduct.analyze_property",
)
def analyze_property_newproduct(self, property_id: int) -> dict:
    """Run Claude-powered NewProduct analysis for a property."""
    client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from env

    with SyncSessionLocal() as db:
        prop = db.get(Property, property_id)
        if not prop:
            raise ValueError(f"Property {property_id} not found")

        analysis = db.execute(
            select(NewProductAnalysis).where(
                NewProductAnalysis.property_id == property_id
            )
        ).scalar_one_or_none()

        if not analysis:
            analysis = NewProductAnalysis(property_id=property_id)
            db.add(analysis)

        analysis.status = "running"
        db.commit()

        try:
            message = client.messages.create(
                model=MODEL,
                max_tokens=1024,
                system=SYSTEM_PROMPT,
                messages=[
                    {"role": "user", "content": build_analysis_prompt(prop)}
                ],
            )

            raw_text = message.content[0].text
            result_dict = json.loads(raw_text)
            result = NewProductAnalysisResult(**result_dict)

            analysis.score = result.score
            analysis.risk_level = result.risk_level
            analysis.summary = result.summary
            analysis.raw_output = result_dict
            analysis.status = "complete"
            analysis.analyzed_at = datetime.now(timezone.utc)
            analysis.model_version = MODEL_VERSION
            db.commit()

            return {"status": "complete", "property_id": property_id, "score": result.score}

        except (json.JSONDecodeError, ValidationError) as e:
            analysis.status = "error"
            analysis.error_message = f"Parse error: {str(e)}"
            db.commit()
            raise self.retry(exc=e)

        except anthropic.RateLimitError as e:
            analysis.status = "pending"
            db.commit()
            raise self.retry(exc=e, countdown=60)

        except Exception as e:
            analysis.status = "error"
            analysis.error_message = str(e)
            db.commit()
            raise
```

Register the task in `backend/app/tasks/__init__.py`:
```python
from app.tasks.newproduct_tasks import analyze_property_newproduct  # noqa: F401
```

If this product needs scheduled re-analysis, add to the Celery beat schedule in `backend/app/tasks/celery_app.py`:
```python
"newproduct-refresh-weekly": {
    "task": "newproduct.analyze_property_batch",
    "schedule": crontab(day_of_week="sunday", hour=3, minute=0),
},
```

### Layer 4: FastAPI Endpoint

Add to `backend/app/api/v1/properties.py` (or a dedicated router file):

```python
from app.tasks.newproduct_tasks import analyze_property_newproduct
from app.schemas.property import NewProductAnalysisResponse

@router.get(
    "/newproduct/{property_id}",
    response_model=NewProductAnalysisResponse,
    summary="Get NewProduct analysis for a property",
)
async def get_newproduct_analysis(
    property_id: int,
    db: AsyncSession = Depends(get_db),
    cache: Redis = Depends(get_cache),
):
    cache_key = f"newproduct:{property_id}"
    cached = await cache.get(cache_key)
    if cached:
        return NewProductAnalysisResponse(**json.loads(cached))

    analysis = await db.execute(
        select(NewProductAnalysis).where(
            NewProductAnalysis.property_id == property_id
        )
    )
    analysis = analysis.scalar_one_or_none()

    if not analysis:
        analyze_property_newproduct.delay(property_id)
        return NewProductAnalysisResponse(
            property_id=property_id,
            status="pending",
            score=None, risk_level=None, summary=None,
            key_findings=None, analyzed_at=None, model_version=None,
        )

    if analysis.status == "complete":
        await cache.setex(cache_key, 1800, json.dumps(analysis.__dict__))

    return NewProductAnalysisResponse.model_validate(analysis)


@router.post(
    "/newproduct/{property_id}/refresh",
    status_code=202,
    summary="Trigger a fresh NewProduct analysis",
)
async def refresh_newproduct_analysis(property_id: int):
    analyze_property_newproduct.delay(property_id)
    return {"status": "queued", "property_id": property_id}
```

The `trigger` query parameter pattern (used by RoofIQ, SolarFit, StormShield, DrivewayPro, PermitScope):
```python
@router.get("/{property_id}/product", response_model=ProductData)
async def get_product_data(
    property_id: UUID,
    trigger: bool = Query(False, description="Trigger fresh analysis if no data exists"),
    db: AsyncSession = Depends(get_db)
):
    # ... cache check, DB lookup ...
    if not result:
        if trigger:
            analyze_task.delay(str(property_id))
            raise HTTPException(status_code=202, detail="Analysis triggered; retry in 30 seconds")
        raise HTTPException(status_code=404, detail="Data not found")
```

### Layer 5: Frontend React Query Hook

Add to `frontend/lib/hooks/use-properties.ts` (or create a dedicated hook file):

```typescript
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { apiClient } from "@/lib/api/client"

export interface NewProductAnalysis {
  property_id: number
  status: "pending" | "running" | "complete" | "error"
  score: number | null
  risk_level: "low" | "moderate" | "high" | "critical" | null
  summary: string | null
  key_findings: string[] | null
  analyzed_at: string | null
  model_version: string | null
}

export function useNewProductAnalysis(propertyId: number) {
  return useQuery<NewProductAnalysis>({
    queryKey: ["newproduct-analysis", propertyId],
    queryFn: () =>
      apiClient.get(`/properties/newproduct/${propertyId}`).then((r) => r.data),
    // Poll every 5 seconds while pending or running
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === "pending" || status === "running" ? 5000 : false
    },
    staleTime: 30 * 60 * 1000, // 30 minutes, matches backend cache
  })
}

export function useRefreshNewProductAnalysis(propertyId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiClient.post(`/properties/newproduct/${propertyId}/refresh`),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["newproduct-analysis", propertyId],
      })
    },
  })
}
```

### Environment Variables

Add to `.env` (never hardcode):
```
ANTHROPIC_API_KEY=sk-ant-...
```

The `anthropic` Python package reads `ANTHROPIC_API_KEY` automatically. No explicit configuration needed.

---

## Section 2: Orchestration Protocol

When building a full AI product end-to-end, use the parallel subagent protocol from `/ai-product-sprint`.

### Supported Products

| Product | External API | Celery Task | Frontend Component |
|---|---|---|---|
| **RoofIQ** | EagleView / Nearmap roofing imagery | `compute_roofiq` | `RoofIQPanel` |
| **SolarFit** | NREL PVWatts v8 + Google Project Sunroof | `compute_solarfit` | `SolarFitPanel` |
| **StormShield** | NOAA Storm Events + First Street Foundation | `compute_stormshield` | `StormShieldPanel` |
| **PermitScope** | Local government permit APIs (county-level) | `compute_permitscope` | `PermitScopePanel` |
| **DrivewayPro** | Nearmap / Pictometry aerial imagery | `compute_driveway` | `DrivewayProPanel` |
| **LotWatch** | USGS TNM + county parcel APIs | `compute_lotwatch` | `LotWatchPanel` |
| **HomeSCOPE** | Attom Data + MLS feed | `compute_homescope` | `HomeScopePanel` |
| **SurgeRadar** | CoreLogic + FEMA flood maps | `compute_surgeradar` | `SurgeRadarPanel` |

### Phase 0: Product Research (main context)

Before spawning subagents, research the external API for the named product:

- **SolarFit**: Fetch NREL PVWatts v8 API docs -- endpoint is `https://developer.nrel.gov/api/pvwatts/v8.json`. Key params: `lat`, `lon`, `system_capacity`, `azimuth`, `tilt`, `array_type`. Free tier allows 1000 req/day.
- **StormShield**: NOAA Storm Events API at `https://www.ncdc.noaa.gov/stormevents/`. First Street Foundation Flood Factor API requires key (`FIRST_STREET_API_KEY` env var).
- **RoofIQ / DrivewayPro**: Mapbox Static Images API -- uses `MAPBOX_ACCESS_TOKEN` (sk. token) already in Infisical.
- **PermitScope**: Target county open-data APIs. Start with the property's county FIPS code from the Property model to select the correct endpoint.
- **LotWatch**: USGS TNM API at `https://tnmaccess.nationalmap.gov/api/v1/`. Free, no key required.
- **HomeSCOPE**: Attom Data API (`ATTOM_API_KEY` env var), base URL `https://api.gateway.attomdata.com/propertyapi/v1.0.0/`.
- **SurgeRadar**: CoreLogic API (`CORELOGIC_API_KEY`). FEMA NFIP flood map layer via WMS.

Document the findings (endpoint, auth method, rate limits, key response fields) before spawning subagents.

### Phase 1: Parallel Implementation

Spawn both subagents simultaneously via the **Agent tool**.

#### Backend Subagent

**Objective**: Build the full backend pipeline for the named product.

```
You are a backend-execution-executive subagent for Maptelli.

Project: FastAPI + SQLAlchemy 2.0 async + PostgreSQL/PostGIS + Redis + Celery
Working directory: C:/Users/Andrew/DEVELLO/maptelli/backend/

Your task: Implement the <PRODUCT_NAME> AI product pipeline.

External API details (from Phase 0 research):
<INSERT_API_DETAILS_HERE>

Deliver in this order:

1. SQLAlchemy model for <ProductName> analysis result in backend/app/models/property.py
   (follow the RoofIQ/SolarFit/DrivewayPro/PermitScope 1:1 pattern with Property).
   Add a relationship back-reference on the Property model.

2. Pydantic schemas in backend/app/schemas/property.py:
   - <ProductName>Result (response)
   - <ProductName>Request (optional -- if user can supply params)

3. Service module backend/app/services/<product_name>_service.py:
   - async function fetch_<product>_data(property: Property) -> dict
   - Reads API key from config (app/core/config.py Settings)
   - Implements exponential back-off retry (3 attempts, 1s/2s/4s)
   - Raises HTTPException(503) if all retries fail
   - Caches raw API response in Redis with 30-min TTL

4. Celery task in backend/app/tasks/<product_name>_tasks.py:
   - Task: compute_<product_name>(property_id: int)
   - Fetches data via service, persists result to DB, invalidates property cache
   - Register the task in celery_app.py (import + beat schedule entry if periodic)

5. FastAPI route in backend/app/api/v1/properties.py:
   - GET /api/v1/properties/<product_name>/{property_id}
   - Returns cached result if available, otherwise triggers Celery task and returns 202
   - Register in app/main.py if a separate router is needed

6. pytest tests in backend/tests/api/v1/test_<product_name>.py:
   - Test 200 response when cached result exists
   - Test 202 accepted when task is triggered
   - Test 503 when external API is unavailable (mock the service to raise)
   - Mock external API calls with AsyncMock; never call real external APIs in tests

7. Run: cd backend && pytest tests/api/v1/test_<product_name>.py -v

Report: files created, test results, API key env var name to add to .env.
```

---

## Common Debugging — Silent Celery Task Failures

Celery tasks that run Claude API analysis can fail silently. Use these checks when a pipeline produces no results and no visible error.

### Check 1: Task reached the worker

```bash
# Is the task in the queue at all?
redis-cli -u $REDIS_URL LLEN celery
redis-cli -u $REDIS_URL LRANGE celery 0 4  # inspect first 5 queued payloads

# Is the worker alive?
celery -A app.tasks.celery_app inspect ping
```

### Check 2: Task result in Redis

```bash
# Find task result keys
redis-cli -u $REDIS_URL KEYS "celery-task-meta-*"

# Inspect a specific task result
redis-cli -u $REDIS_URL GET celery-task-meta-<task-id>
```

### Check 3: asyncio.run() inside the task

Celery tasks are synchronous. The async analysis function must be called with `asyncio.run()`. If the task is defined as `async def`, Celery will not await it — it will return a coroutine object, not a result.

```python
# WRONG: async task body — Celery ignores the coroutine
@celery_app.task
async def compute_roofiq(property_id: str):
    await _do_analysis(property_id)  # Never executed

# CORRECT: sync wrapper calling asyncio.run()
@celery_app.task
def compute_roofiq(property_id: str):
    asyncio.run(_do_analysis(property_id))
```

### Check 4: Claude API key not set

```bash
# In the Celery worker process
python -c "from app.core.config import settings; print(bool(settings.ANTHROPIC_API_KEY))"
```

If False, add `ANTHROPIC_API_KEY` to the worker environment (`.env` file or Docker Compose env section).

### Check 5: DB session not committed

The Celery task creates its own async session. If the task does not call `await session.commit()` before the session closes, the result is lost.

```python
async def _do_analysis(property_id: str):
    async with AsyncSession(engine) as session:
        # ... compute result
        session.add(result_model)
        await session.commit()  # Required — no autocommit in Celery tasks
```

### Check 6: Task result not propagated to endpoint

The FastAPI endpoint returns 202 when the task is triggered. On the next GET request, it checks the DB. If the endpoint checks Redis cache before the DB, a stale cache miss may mask the completed result.

```python
# Force cache invalidation after analysis completes (in the Celery task)
await cache.clear_pattern(f"property_detail:{property_id}")
await cache.clear_pattern(f"properties:roofiq:{property_id}")
```

#### Frontend Subagent

**Objective**: Build the result display component for the named product.

```
You are a frontend-ux-executive subagent for Maptelli.

Project: Next.js 16 + React 19 + TypeScript 5.9 + Tailwind CSS 4 + shadcn/ui
Working directory: C:/Users/Andrew/DEVELLO/maptelli/frontend/

Your task: Build the <PRODUCT_NAME> result display panel.

The backend will expose: GET /api/v1/properties/<product_name>/{propertyId}
Response: <PRODUCT_SCHEMA> (from Phase 0 research notes)
A 202 response means the analysis is still computing.

Deliver in this order:

1. TypeScript types in frontend/types/property.ts -- add <ProductName>Result interface
   with all fields returned by the backend schema.

2. API function in frontend/lib/api/properties.ts:
   - export async function get<ProductName>(propertyId: number): Promise<<ProductName>Result | null>
   - Return null on 202 (still computing), throw on errors

3. React Query hook in frontend/lib/hooks/use-properties.ts:
   - export function use<ProductName>(propertyId: number)
   - poll every 10s if data is null (still computing), stop polling when data arrives
   - 30-min staleTime (matches backend cache TTL)

4. UI component frontend/components/property/<product-name>-panel.tsx:
   - <ProductName>Panel component accepting { propertyId: number }
   - Shows loading skeleton (use components/ui/skeleton.tsx) while computing
   - Shows "Analysis pending..." with a progress indicator if polling
   - Renders result data in a Card layout (components/ui/card.tsx)
   - Key metrics displayed as labeled stat blocks (bold value, muted label)
   - Color-coded badge (components/ui/badge.tsx) for risk/quality scores:
     High/Good = green (bg-green-100 text-green-800)
     Medium = yellow (bg-yellow-100 text-yellow-800)
     Low/Poor = red (bg-red-100 text-red-800)

5. Wire into frontend/components/property/property-panel.tsx -- add the new panel
   as a tab inside the existing Tabs component (components/ui/tabs.tsx).

6. RTL test: frontend/components/property/<product-name>-panel.test.tsx
   - Test: renders skeleton while loading
   - Test: renders "Analysis pending..." on 202 (polling state)
   - Test: renders key metrics when data is available
   - Test: renders error state on API failure
   - Use msw to mock the API endpoint

7. Run: cd frontend && npm test -- --testPathPattern=<product-name>-panel

Report: files created/modified, exported component name, test results.
```

### Phase 2: Integration Verification

After both subagents report back:

1. Cross-check TypeScript interface field names against the Pydantic schema field names.
2. Confirm the API function URL matches the FastAPI route path exactly.
3. Confirm the env var name the backend expects is documented in the project's `.env.example` (add it if not present).
4. Run both test suites from the main context to confirm clean state.

### Phase 3: Integration Tests

Write an integration test in `backend/tests/integration/test_<product_name>_pipeline.py` that:

1. Seeds a test property into the test DB.
2. Calls the FastAPI endpoint to trigger the task.
3. Directly invokes the Celery task synchronously (`task.apply()`) -- no real broker needed.
4. Asserts the result is persisted and the GET endpoint returns 200 with the expected fields.

### Phase 4: Documentation

Add a one-paragraph entry to `docs/planning/DEVELOPMENT_PLAN.md` under the product's section noting:
- The external API used and its rate limit
- The env var key name
- The Celery task name and its beat schedule (if periodic)

### Orchestration Rules

- Never call real external APIs in tests -- always mock at the service boundary.
- Every new env var must be added to `.env.example` with a placeholder value and comment.
- The 202 polling pattern is standard for all AI products; do not return a blocking 200 for long computations.
- Cache analysis results for 30 minutes (matches the backend convention for analysis data).
- The frontend component must handle all four states: loading, pending (202), success, and error.

---

## Section 3: Product Catalog

### 3.1 RoofIQ -- Roof Condition Analysis

**Purpose**: AI-powered roof condition analysis using satellite imagery and AWS Rekognition feature detection.

**Existing model** -- `RoofIQAnalysis` in `backend/app/models/property.py` (lines 68-93):
- `condition` -- `RoofCondition` enum: `excellent | good | fair | poor`
- `confidence` -- int 0-100 (CHECK constraint enforced)
- `age_years` -- int (CHECK constraint: >= 0)
- `material` -- `RoofMaterial` enum: `asphalt | metal | tile | slate | wood | unknown`
- `area_sqft` -- int
- `slope_degrees` -- DECIMAL(5,2)
- `complexity` -- `Complexity` enum: `simple | moderate | complex`
- `cost_low / cost_high` -- int (USD)
- `imagery_date` -- date (source imagery capture date)
- `analysis_date` -- datetime (auto-set on insert)
- FK: `property_id` -> `properties.id`

**Existing route**: `GET /api/v1/properties/{property_id}/roofiq` scaffolded in `backend/app/api/v1/properties.py` (lines 203-225). Returns cached `RoofIQData` or 404. Does NOT yet trigger analysis on demand.

**Existing schema**: `RoofIQData` in `backend/app/schemas/property.py` (lines 50-65).

**Frontend display**: `frontend/components/property/property-panel.tsx` renders the `roofiq` block (lines 50-96) using `Badge` with `conditionColors`, cost range, age, material, area, and confidence.

#### Config Settings

Add to `backend/app/core/config.py` Settings class:

```python
# AWS Rekognition
AWS_ACCESS_KEY_ID: Optional[str] = None
AWS_SECRET_ACCESS_KEY: Optional[str] = None
AWS_REGION: str = "us-east-1"

# Imagery source (Mapbox Static Images API)
MAPBOX_ACCESS_TOKEN: Optional[str] = None  # sk. token from Infisical
```

#### Service: `backend/app/services/roofiq_service.py`

Three functions:

**`async def fetch_satellite_imagery(lat: float, lng: float) -> bytes`**
- Requires `settings.MAPBOX_ACCESS_TOKEN` (sk. token from Infisical)
- Call Mapbox Static Images API: `https://api.mapbox.com/styles/v1/mapbox/satellite-v9/static/{lng},{lat},19,0/640x640@2x?access_token={token}`
- Returns raw JPEG bytes (1280x1280 @2x) via `httpx.AsyncClient`
- Raises `ValueError("No imagery source configured. Set MAPBOX_ACCESS_TOKEN.")` if token is missing

**`async def analyze_roof_with_rekognition(image_bytes: bytes) -> dict`**
- Use `boto3.client("rekognition", region_name=settings.AWS_REGION)` (sync; wrap in `asyncio.get_event_loop().run_in_executor`)
- Call `detect_labels(Image={"Bytes": image_bytes}, MaxLabels=50, MinConfidence=60)`
- Return the raw Rekognition labels list

**`def score_roof_from_labels(labels: list) -> dict`**

Label-to-condition mapping:
- Labels containing "Damage", "Crack", "Worn" -> condition `poor`, lower confidence
- Labels containing "Shingle", "Tile", "Metal", "Slate", "Wood" -> map to `RoofMaterial`
- Labels containing "Solar Panel" -> note in complexity
- Default condition to `fair` with confidence 60 if no strong signal

Cost estimation formula (USD per sq ft):
- `poor=8`, `fair=5`, `good=3`, `excellent=2`
- `cost_low = area_sqft * cost_per_sqft_low`, `cost_high = area_sqft * cost_per_sqft_high`

Returns dict with keys matching `RoofIQAnalysis` columns (excluding `id`, `property_id`, `analysis_date`).

#### Celery Task: `backend/app/tasks/roofiq_tasks.py`

```python
@celery_app.task(name="app.tasks.roofiq_tasks.analyze_property_roof")
def analyze_property_roof(property_id: str):
    return asyncio.run(_analyze_property_roof(property_id))
```

Upsert pattern: delete existing analysis then insert fresh. On error, rollback and return `{"success": False, "error": str(e)}`.

Optional nightly batch beat entry:
```python
"roofiq-nightly-refresh": {
    "task": "app.tasks.roofiq_tasks.refresh_stale_roofiq_analyses",
    "schedule": crontab(hour=3, minute=0),
},
```

#### FastAPI Route Update

Modify `get_roofiq_data` to support `trigger: bool = Query(False)`:
- On missing data with `trigger=True`: `analyze_property_roof.delay(str(property_id))` and raise `HTTPException(status_code=202)`
- On missing data without trigger: raise `HTTPException(status_code=404)`

#### External APIs

| API | Endpoint | Auth | Rate Limits |
|-----|----------|------|-------------|
| Mapbox Static Images | `https://api.mapbox.com/styles/v1/mapbox/satellite-v9/static/{lng},{lat},19,0/640x640@2x` | Query param `access_token=` | 50,000 free requests/mo; 1280x1280 @2x |
| AWS Rekognition | `detect_labels` via `boto3` | AWS IAM / access key | 5,000 images/mo free tier |

Use `httpx.AsyncClient` for HTTP calls. Wrap synchronous `boto3` calls in `asyncio.get_event_loop().run_in_executor(None, ...)`.

#### Testing

1. **Service unit test**: mock `httpx.AsyncClient` and `boto3.client`, call `score_roof_from_labels` with a fixture label list, assert the returned dict has all required keys and `condition` maps correctly.
2. **Route integration test**: POST a test property, call `GET /api/v1/properties/{id}/roofiq` -> expect 404. Call with `?trigger=true` -> expect 202. After inserting a `RoofIQAnalysis` record directly, call again -> expect 200 with correct schema.
3. **Cache test**: call the route twice in succession; assert the second call returns the cached response (mock `cache.get` to confirm it is called with `roofiq:{id}`).
4. **Celery task smoke test**: call `analyze_property_roof.apply(args=[str(property_id)])` against a test DB with a seeded property; assert a `RoofIQAnalysis` row is created.

---

### 3.2 SolarFit -- Solar Potential Analysis

**Purpose**: Scores a property's solar potential (0-100) by calling the NREL PVWatts v8 API, deriving panel layout, estimated cost, annual savings, and ROI payback period.

**Existing model** -- `SolarFitAnalysis` in `backend/app/models/property.py` (lines 96-128):
- `score` -- int 0-100, indexed (CHECK constraint enforced)
- `confidence` -- int 0-100 (CHECK constraint)
- `annual_kwh_potential` -- int
- `panel_count` -- int
- `panel_layout` -- JSONB (GeoJSON MultiPolygon of panel positions on roof)
- `system_size_kw` -- DECIMAL(6,2)
- `estimated_cost` -- int (USD, full system install)
- `annual_savings` -- int (USD/yr)
- `roi_years` -- DECIMAL(5,1)
- `shading_spring / shading_summer / shading_fall / shading_winter` -- DECIMAL(3,2) (fraction 0.0-1.0)
- `orientation` -- String(20) e.g. `"south"`, `"southwest"`
- `tilt_degrees` -- DECIMAL(5,2)
- `analysis_date` -- datetime (auto-set)
- FK: `property_id` -> `properties.id`

**Existing route**: `GET /api/v1/properties/{property_id}/solarfit` scaffolded in `backend/app/api/v1/properties.py` (lines 228-250). Returns cached `SolarFitData` or 404.

**Existing schema**: `SolarFitData` in `backend/app/schemas/property.py` (lines 67-95). Note the `build_shading_analysis` validator assembles a `shading_analysis` dict from the four seasonal columns.

**Frontend display**: `frontend/components/property/property-panel.tsx` renders the `solarfit` block (lines 98-156) with a progress-bar score gauge, annual production, system size, panel count, estimated cost, annual savings, and ROI period.

#### Config Settings

Add to `backend/app/core/config.py` Settings class:
```python
# NREL PVWatts
NREL_API_KEY: str = "DEMO_KEY"  # Register at developer.nrel.gov; DEMO_KEY allows 50 req/day
```

#### Service: `backend/app/services/solarfit_service.py`

**`async def call_pvwatts(lat, lng, system_capacity_kw=4.0, azimuth=180.0, tilt=20.0, losses=14.0) -> dict`**

Call NREL PVWatts v8 via `httpx.AsyncClient`:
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
    "ac_annual": 6200.5,
    "solrad_annual": 5.1,
    "capacity_factor": 17.7,
    "ac_monthly": [460, 510, ...]
  },
  "station_info": {
    "lat": 30.27, "lon": -97.74, "elev": 150,
    "distance": 3200
  }
}
```

Always check for `"errors"` key in the PVWatts response before accessing `"outputs"`. A valid response has `"errors": []`.

**`def compute_solarfit_scores(pvwatts, roof_area_sqft=1800, electricity_rate_kwh=0.13) -> dict`**

Constants and formulas:
```python
PANEL_AREA_SQFT = 17.5          # ~1.63 m2 per 400W panel
PANEL_WATT_PEAK = 400
COST_PER_WATT = 2.80            # installed $/W (US national average 2024)

annual_kwh = int(pvwatts["ac_annual"])
usable_roof_sqft = roof_area_sqft * 0.65  # 65% of roof usable after obstructions
panel_count = int(usable_roof_sqft / PANEL_AREA_SQFT)
system_size_kw = round(panel_count * PANEL_WATT_PEAK / 1000, 2)
estimated_cost = int(system_size_kw * 1000 * COST_PER_WATT)
annual_savings = int(annual_kwh * electricity_rate_kwh)
roi_years = round(estimated_cost / annual_savings, 1) if annual_savings > 0 else 99.0

# Score: normalize solrad_annual against best-case US value (7.0 kWh/m2/day)
raw_score = min(100, int((pvwatts["solrad_annual"] / 7.0) * 100))
score = max(0, raw_score)
```

ROI penalty: A value > 25 years should lower the score by 20 points.

Default shading placeholders: `spring=0.05, summer=0.03, fall=0.07, winter=0.12`. Improve with Mapbox Shadow API if available.

Default confidence: 80 (PVWatts is government-modeled; high baseline).

#### Celery Task: `backend/app/tasks/solarfit_tasks.py`

```python
@celery_app.task(name="app.tasks.solarfit_tasks.analyze_property_solar")
def analyze_property_solar(property_id: str):
    return asyncio.run(_analyze_property_solar(property_id))
```

Same upsert pattern as RoofIQ.

#### Frontend: Score Gauge and ROI Payback Chart

Upgrade the existing score bar to a radial gauge using `recharts` `RadialBarChart`:

```tsx
import { RadialBarChart, RadialBar, ResponsiveContainer } from 'recharts'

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

Payback timeline bar:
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

Check if `recharts` is in `frontend/package.json` before adding the install step.

#### External APIs

| API | Endpoint | Auth | Rate Limits |
|-----|----------|------|-------------|
| NREL PVWatts v8 | `https://developer.nrel.gov/api/pvwatts/v8.json` | Query param `api_key=` | DEMO_KEY: 50/day; registered key: 1,000/hr |

Registration: https://developer.nrel.gov/signup/ (free, instant approval).

Required query parameters: `lat`, `lon`, `system_capacity`, `azimuth`, `tilt`, `array_type`, `module_type`, `losses`.

#### Testing

1. **Service unit test**: mock `httpx.AsyncClient.get` to return a PVWatts fixture response. Call `compute_solarfit_scores` with that output and assert `score` is in `[0, 100]`, `roi_years > 0`, `annual_savings > 0`, and all required dict keys are present.
2. **Route test**: seed a property, call `GET /api/v1/properties/{id}/solarfit` -> expect 404. Call with `?trigger=true` -> expect 202. Insert a `SolarFitAnalysis` row directly, call again -> expect 200 with `score` field.
3. **ROI edge case**: pass `annual_savings=0` to `compute_solarfit_scores` and assert `roi_years == 99.0` (no division by zero).
4. **Celery smoke test**: run `analyze_property_solar.apply(args=[str(property_id)])` against test DB, assert `SolarFitAnalysis` row created.

---

### 3.3 StormShield -- Weather and Flood Risk Scoring

**Purpose**: Scores a property's weather/storm risk (0-100) by combining FEMA National Flood Hazard Layer data, NOAA Storm Events Database historical data, and a composite weighted scoring algorithm.

**No existing model, route, or schema.** This is a net-new domain. The `Property` model has a `geometry` column (`Geometry('POLYGON', srid=4326)`) and `latitude`/`longitude` DECIMAL columns.

#### StormShieldAnalysis Model

```python
class StormShieldAnalysis(Base):
    __tablename__ = "stormshield_analyses"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    property_id = Column(UUID(as_uuid=True), ForeignKey("properties.id"), nullable=False, index=True)

    # Flood zone data (FEMA NFHL)
    flood_zone = Column(String(10))          # e.g. "AE", "X", "VE", "X500", "AO"
    flood_risk_score = Column(Integer)        # 0-40

    # Storm history (NOAA Storm Events)
    storm_frequency_score = Column(Integer)   # 0-30
    storm_count_10yr = Column(Integer)

    # Hail risk (subset of NOAA Storm Events)
    hail_risk_score = Column(Integer)         # 0-30
    hail_count_10yr = Column(Integer)

    # Composite
    total_risk_score = Column(Integer, index=True)  # 0-100
    confidence = Column(Integer)              # 0-100

    # Metadata
    last_storm_event = Column(Date)
    data_vintage_date = Column(Date)
    analysis_date = Column(DateTime, default=datetime.utcnow)

    property = relationship("Property", back_populates="stormshield")

    __table_args__ = (
        CheckConstraint("total_risk_score >= 0 AND total_risk_score <= 100", name="valid_risk_score"),
        CheckConstraint("confidence >= 0 AND confidence <= 100", name="valid_stormshield_confidence"),
    )
```

Add `stormshield` relationship on `Property` and `StormShieldAnalysis` to `models/__init__.py`.

#### Pydantic Schema: `StormShieldData`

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

Also update `PropertyResponse` to add `stormshield: Optional[StormShieldData] = None` and add `joinedload(Property.stormshield)` to search/get queries.

#### Risk Score Algorithm

Flood zone scoring (0-40 pts):
```python
FLOOD_ZONE_SCORES = {
    "VE": 40, "AE": 40, "A": 35, "AO": 30, "AH": 30,
    "X500": 10, "X": 0,
}
# Unknown zone defaults to 20
```

Storm frequency scoring (0-30 pts): `min(30, storm_count_10yr * 3)`

Hail risk scoring (0-30 pts): `min(30, hail_count_10yr * 5)`

Total: `min(100, flood_score + storm_score + hail_score)`

Confidence: 85 if flood zone found, 60 if unknown.

#### Service: `backend/app/services/stormshield_service.py`

**`async def fetch_fema_flood_zone(lat, lng) -> Optional[str]`**

Query FEMA NFHL ArcGIS REST service:
```
GET https://hazards.fema.gov/arcgis/rest/services/FIRMette/NFHLREST_FIRMette/MapServer/28/query
  ?geometry={lng},{lat}
  &geometryType=esriGeometryPoint
  &inSR=4326
  &spatialRel=esriSpatialRelIntersects
  &outFields=FLD_ZONE,ZONE_SUBTY
  &returnGeometry=false
  &f=json
```

Special case: If `zone == "X"` and `subtype == "0.2 PCT ANNUAL CHANCE FLOOD HAZARD"`, return `"X500"`.

**`async def fetch_noaa_storm_counts(lat, lng, radius_deg=0.5) -> dict`**

Query NOAA SWDI (Severe Weather Data Inventory) for 10-year lookback:
- Hail: `https://www.ncdc.noaa.gov/swdiws/json/nx3hail/{year}?bbox={west},{south},{east},{north}`
- Storm: `https://www.ncdc.noaa.gov/swdiws/json/nx3structure/{year}?bbox={west},{south},{east},{north}`

Iterates one year at a time (20 HTTP calls per property for 10-year lookback). Use `asyncio.gather` to parallelize if latency is a concern.

Returns: `{storm_count_10yr, hail_count_10yr, last_storm_event}`

#### Celery Task and Beat Schedule

```python
@celery_app.task(name="app.tasks.stormshield_tasks.analyze_property_storm_risk")
def analyze_property_storm_risk(property_id: str):
    return asyncio.run(_analyze_property_storm_risk(property_id))
```

Weekly refresh beat entry:
```python
"stormshield-weekly-refresh": {
    "task": "app.tasks.stormshield_tasks.refresh_stale_stormshield_analyses",
    "schedule": crontab(hour=4, minute=0, day_of_week=0),  # Sunday 4 AM UTC
},
```

#### Frontend: Risk Score Card and Heatmap

Risk score card with three component columns (Flood /40, Storms /30, Hail /30), total risk badge (red >= 70, yellow >= 40, green < 40), flood zone designation, and last storm event date.

**MapLibre risk heatmap overlay**:
```typescript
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

Add `showStormShieldLayer: boolean` toggle in `frontend/lib/stores/map-store.ts`.

#### External APIs

| API | Endpoint | Auth | Rate Limits |
|-----|----------|------|-------------|
| FEMA NFHL (ArcGIS REST) | `https://hazards.fema.gov/arcgis/rest/services/FIRMette/NFHLREST_FIRMette/MapServer/28/query` | None (public) | Soft limit ~1,000/hr |
| NOAA SWDI Hail | `https://www.ncdc.noaa.gov/swdiws/json/nx3hail/{year}?bbox=...` | None (public) | No published limit; use `timeout=10s` per year |
| NOAA SWDI Storm | `https://www.ncdc.noaa.gov/swdiws/json/nx3structure/{year}?bbox=...` | None (public) | No published limit |

#### Testing

1. **Score algorithm unit test**: `compute_risk_scores` with:
   - `flood_zone="AE"`, `storm_count=5`, `hail_count=3` -> total == 40+15+15 == 70
   - `flood_zone="X"`, all counts 0 -> total == 0
   - `flood_zone=None`, all counts 0 -> total == 20 (unknown zone default)
2. **FEMA mock test**: mock `httpx.AsyncClient.get` to return NFHL fixture; call `fetch_fema_flood_zone` -> assert correct zone string.
3. **NOAA mock test**: mock SWDI responses for 3 years; call `fetch_noaa_storm_counts` -> assert counts sum correctly.
4. **Route test**: seed property -> GET `/stormshield` -> 404. With `?trigger=true` -> 202. Insert row -> GET -> 200.
5. **Celery smoke test**: `analyze_property_storm_risk.apply(args=[str(property_id)])` -> assert row created with `total_risk_score` in `[0, 100]`.

---

### 3.4 DrivewayPro -- Driveway Condition Analysis

**Purpose**: Assesses driveway condition using satellite imagery + AWS Rekognition, sharing the imagery pipeline with RoofIQ.

**Existing model** -- `DrivewayProAnalysis` in `backend/app/models/property.py` (lines 131-151):
- `condition` -- reuses `RoofCondition` enum: `excellent | good | fair | poor`
- `confidence` -- int 0-100
- `area_sqft` -- int
- `surface_type` -- String(50): `"asphalt"`, `"concrete"`, `"pavers"`, `"gravel"`, `"unknown"`
- `cracking_severity` -- String(20): `"none"`, `"minor"`, `"moderate"`, `"severe"`
- `sealing_recommended` -- bool
- `estimated_cost_low / estimated_cost_high` -- int (USD)
- `imagery_date` -- date
- `analysis_date` -- datetime (auto-set)
- FK: `property_id` -> `properties.id`

**Existing schema**: `DrivewayProData` in `backend/app/schemas/property.py` (lines 98-111).

**No route currently exists** for DrivewayPro.

#### Shared Imagery Utilities: `backend/app/services/imagery_service.py`

Extract shared code from `roofiq_service.py` so both RoofIQ and DrivewayPro import from one place:

```python
async def fetch_satellite_imagery(lat: float, lng: float) -> bytes:
    """Fetch satellite imagery for a lat/lng coordinate as JPEG bytes via Mapbox Static Images API."""
    if not settings.MAPBOX_ACCESS_TOKEN:
        raise ValueError("No imagery source configured. Set MAPBOX_ACCESS_TOKEN in Infisical.")
    url = (
        f"https://api.mapbox.com/styles/v1/mapbox/satellite-v9/static"
        f"/{lng},{lat},19,0/640x640@2x"
        f"?access_token={settings.MAPBOX_ACCESS_TOKEN}"
    )
    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.get(url)
        response.raise_for_status()
        return response.content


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

#### Service: `backend/app/services/drivewaypro_service.py`

**`def score_driveway_from_labels(labels: list) -> dict`**

Surface type detection:
- "Asphalt", "Tarmac", "Road" -> `"asphalt"`
- "Concrete", "Cement" -> `"concrete"`
- "Cobblestone", "Paver" -> `"pavers"`
- "Gravel", "Pebble" -> `"gravel"`
- default -> `"unknown"`

Condition / cracking detection:
- "Crack", "Pothole", "Damage" with Confidence >= 80 -> condition `poor`, cracking `severe`
- "Crack", "Damage" with Confidence 60-80 -> condition `fair`, cracking `moderate`
- "Wear", "Stain" with any confidence -> condition `fair`, cracking `minor`
- No damage labels -> condition `good`, cracking `none`

Sealing recommendation: Recommended when condition is `"fair"` or surface_type is `"asphalt"` and cracking != `"none"`.

Cost estimation (USD per sq ft installed):
| Surface | Poor | Fair | Good | Excellent |
|---------|------|------|------|-----------|
| asphalt | $4-6 | $2-4 | $0.5-1.5 | $0 |
| concrete | $8-12 | $5-8 | $1-2 | $0 |
| pavers | $10-15 | $6-10 | $2-4 | $0 |
| gravel | $2-4 | $1-2 | $0.5-1 | $0 |
| unknown | $5-8 | $3-5 | $1-2 | $0 |

Default `area_sqft = 400` (typical residential driveway).

#### Celery Task: `backend/app/tasks/drivewaypro_tasks.py`

```python
@celery_app.task(name="app.tasks.drivewaypro_tasks.analyze_property_driveway")
def analyze_property_driveway(property_id: str):
    return asyncio.run(_analyze_property_driveway(property_id))
```

#### Frontend TypeScript Type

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

The `conditionColors` map defined in `property-panel.tsx` (line 16) applies directly since DrivewayPro reuses the same `RoofCondition` enum values.

Frontend card shows: condition badge, surface type, cracking severity, area, sealing recommendation callout (yellow), cost estimate range, and confidence.

#### External APIs

Same as RoofIQ: Mapbox Static Images API + AWS Rekognition. Shares `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, and `MAPBOX_ACCESS_TOKEN`.

#### Testing

1. **Label mapping unit test**: call `score_driveway_from_labels` with fixture label sets covering each surface type and cracking severity branch.
2. **Zero-crack test**: labels with no crack/damage entries -> assert `condition == "good"`, `cracking_severity == "none"`, `sealing_recommended == False`.
3. **Route test**: seed property, GET -> 404. With `?trigger=true` -> 202. Insert row -> 200.
4. **Celery smoke test**: `analyze_property_driveway.apply(args=[str(property_id)])` -> assert row created.

---

### 3.5 PermitScope -- Building Permit History

**Purpose**: Aggregates building permit history for a property and scores construction activity. Primary source is OpenPermit.org with Socrata open data fallback.

**Existing model** -- `PermitScopeAnalysis` in `backend/app/models/property.py` (lines 153-165):
- `recent_permits` -- JSONB (array of permit objects)
- `total_permits` -- int
- `last_permit_date` -- date
- `construction_activity_score` -- int (0-100)
- `confidence` -- int (0-100)
- `analysis_date` -- datetime (auto-set)
- FK: `property_id` -> `properties.id`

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

**Existing schema**: `PermitScopeData` in `backend/app/schemas/property.py` (lines 114-123).

**No route currently exists.**

#### Config Settings

```python
# PermitScope / OpenPermit
OPENPERMIT_BASE_URL: str = "https://api.openpermit.org/v1"
OPENPERMIT_API_KEY: Optional[str] = None  # Register at openpermit.org; free tier available
```

#### Service: `backend/app/services/permitscope_service.py`

**`async def fetch_permits_openpermit(address, city, state) -> list[dict]`**
- `GET {OPENPERMIT_BASE_URL}/permits` with `address`, `city`, `state`, `limit=50`
- Auth: `Authorization: Bearer {OPENPERMIT_API_KEY}`
- Returns empty list if API key not set or request fails

**`async def fetch_permits_socrata(address, city) -> list[dict]`**

Socrata endpoints for major markets:
```python
SOCRATA_PERMIT_ENDPOINTS = {
    "chicago": "https://data.cityofchicago.org/resource/ydr8-5enu.json",
    "new york": "https://data.cityofnewyork.us/resource/ipu4-2q9a.json",
    "los angeles": "https://data.lacity.org/resource/nbkj-4x8y.json",
    "austin": "https://data.austintexas.gov/resource/3syk-w9eu.json",
    "seattle": "https://data.seattle.gov/resource/uyyd-8p8h.json",
    "denver": "https://data.denvergov.org/resource/b2p3-49kf.json",
    "phoenix": "https://www.phoenixopendata.com/resource/hjjh-7kwt.json",
}
```

Uses SoQL: `$where=upper(address) like '%{address}%'`, `$order=issued_date DESC`, `$limit=50`.

**Normalization functions**: `_normalize_openpermit(raw)` and `_normalize_socrata(raw)` -- both return dicts matching the permit object schema above.

#### Construction Activity Score Algorithm

Weighted score (0-100) from three components:
- **Permit count** (0-40 pts): `min(40, total_permits * 4)`
- **Recency** (0-40 pts): full 40 pts if a permit in the last 12 months, linear decay to 0 at 60 months. Formula: `int(40 * (1 - (months_ago - 12) / 48))` for 12-60 months.
- **Value** (0-20 pts): `min(20, total_permit_value // 5000)`

Confidence: 80 if permits found, 30 if no permits (may mean no API coverage).

#### Celery Task: `backend/app/tasks/permitscope_tasks.py`

```python
@celery_app.task(name="app.tasks.permitscope_tasks.analyze_property_permits")
def analyze_property_permits(property_id: str):
    return asyncio.run(_analyze_property_permits(property_id))
```

Uses `prop.address`, `prop.city`, `prop.state` for lookups.

#### Frontend TypeScript Type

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

Frontend card shows: activity score badge (green >= 60, yellow >= 30, gray < 30), total permits, last permit date, scrollable list of up to 5 recent permits (type, status, description, date, value), and confidence.

#### External APIs

| API | Endpoint | Auth | Rate Limits |
|-----|----------|------|-------------|
| OpenPermit.org | `https://api.openpermit.org/v1/permits` | Bearer token header | Free tier: ~500 req/day |
| Socrata (Chicago) | `https://data.cityofchicago.org/resource/ydr8-5enu.json` | None (public) | 1,000 req/hr unauthenticated |
| Socrata (NYC) | `https://data.cityofnewyork.us/resource/ipu4-2q9a.json` | None (public) | 1,000 req/hr |
| Socrata (Austin) | `https://data.austintexas.gov/resource/3syk-w9eu.json` | None (public) | 1,000 req/hr |

For production, register a Socrata app token (free) and pass as `$$app_token` query param.

#### Testing

1. **Score algorithm unit test**: `compute_activity_score` with:
   - Empty list -> 0
   - 1 permit from 6 months ago, value $10,000 -> score > 40
   - 10 permits with one from last month, total value $100,000 -> score >= 80
2. **Normalization unit test**: pass raw OpenPermit and Socrata fixtures; assert all required keys present, `value` is int.
3. **Route test**: standard 404/202/200 pattern.
4. **No-key graceful fallback**: `OPENPERMIT_API_KEY=None` -> `fetch_permits_openpermit` returns `[]` without raising.

---

### 3.6 LotWatch -- Vacant Lot and Parcel Monitoring

**Purpose**: Vacant lot and land parcel monitoring system that scores each parcel for investment opportunity, integrates with user territories for spatial filtering, and surfaces a color-gradient map overlay.

**LotWatch is entirely unbuilt.** Reference in `docs/roadmap/products/lotwatch.mdx`.

#### LotWatchAnalysis Model

Stored in `backend/app/models/lotwatch.py` (dedicated file, not in `property.py`):

```python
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

    property = relationship("Property", back_populates="lotwatch")
```

Add `lotwatch` relationship on `Property` and export from `models/__init__.py`.

#### Opportunity Score Algorithm

Service: `backend/app/services/lotwatch_service.py`

**`def calculate_opportunity_score(...) -> tuple[int, str]`**

Score components (max 100 points):
- **Vacant lot** (no structure): 30 pts
- **Recent zoning change**: 20 pts
- **Price-to-land-value ratio** (up to 20 pts):
  - `last_sale_price / assessed_land_value < 0.5` -> 20 pts
  - `< 0.75` -> 15 pts
  - `< 1.0` -> 10 pts
  - `< 1.25` -> 5 pts
  - Fallback to total assessed value if land value unavailable
- **Days on market** (up to 30 pts):
  - `> 180` -> 30 pts
  - `> 90` -> 20 pts
  - `> 60` -> 10 pts

Returns `(score, breakdown_json)` where breakdown is a JSON string of component scores.

**`def score_to_color(score: int) -> str`**

Color mapping for map rendering:
- `>= 80`: `#ef4444` (red -- high opportunity)
- `>= 60`: `#f97316` (orange)
- `>= 40`: `#eab308` (yellow)
- `>= 20`: `#22c55e` (green)
- `< 20`: `#94a3b8` (gray -- low opportunity)

#### Pydantic Schema: `backend/app/schemas/lotwatch.py`

```python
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

#### API Endpoints: `backend/app/api/v1/lotwatch.py`

LotWatch has its own router (registered at `/api/v1/lotwatch`):

- `GET /property/{property_id}` -- single property analysis with 30min cache
- `GET /territory/{territory_id}` -- all analyses within a territory polygon, filtered by `min_score`, uses `ST_Within(Property.geometry, territory.geometry)`, requires territory ownership verification via `user_id`
- `GET /bbox` -- bounding box query for map overlay rendering, accepts `min_lon`, `min_lat`, `max_lon`, `max_lat`, `min_score`, `limit` (max 500), cached with MD5 hash key

The `/bbox` endpoint must also return `latitude` and `longitude` from the joined `Property` row.

Register in `backend/app/main.py`:
```python
from app.api.v1.lotwatch import router as lotwatch_router
app.include_router(lotwatch_router, prefix="/api/v1")
```

#### Frontend TypeScript Type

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

#### Frontend Map Overlay

Uses Deck.gl `ScatterplotLayer` with colored circles:
```typescript
new ScatterplotLayer({
  id: 'lotwatch-layer',
  data: lotwatchData,
  getPosition: (d) => [d.longitude, d.latitude],
  getFillColor: (d) => {
    const hex = d.color.replace('#', '')
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
      180
    ]
  },
  getRadius: 40,
  pickable: true,
  visible: lotwatchLayerEnabled,
})
```

Opportunity score legend (floating card, bottom-left of map, visible when layer toggled on):
```typescript
const LEGEND_ITEMS = [
  { color: '#ef4444', label: '80-100 -- High opportunity' },
  { color: '#f97316', label: '60-79 -- Medium-high' },
  { color: '#eab308', label: '40-59 -- Medium' },
  { color: '#22c55e', label: '20-39 -- Low-medium' },
  { color: '#94a3b8', label: '0-19 -- Low' },
]
```

Add toggle in `frontend/components/map/layer-controls.tsx`.

#### External Dependencies

| Dependency | Purpose |
|------------|---------|
| Regrid Parcel API | `https://regrid.com/api` -- full parcel data with zoning (commercial, paid) |
| County GIS open data | Free alternative: many counties publish parcel shapefiles on ArcGIS Hub |
| PostGIS `ST_Within` | Spatial filtering by territory -- already in use |
| Deck.gl `ScatterplotLayer` | Map overlay rendering -- already in frontend stack |

#### Testing

- `alembic upgrade head` creates `lotwatch_analyses` table
- Score algorithm: vacant lot with no sale data scores exactly 30 (only vacant_lot component fires)
- Score algorithm: vacant + zoning change + DOM > 180 + low price-to-land-ratio scores >= 95
- `GET /api/v1/lotwatch/property/{id}` returns analysis with `opportunity_score` 0-100 and `color` hex string
- `GET /api/v1/lotwatch/bbox` returns array sorted by score descending
- `GET /api/v1/lotwatch/territory/{id}?min_score=60` returns only high-opportunity parcels
- Clicking a LotWatch circle shows the opportunity score and breakdown

---

### 3.7 TradeZone AI -- Lead Scoring and Territory Intelligence

**Purpose**: Scores properties as contractor leads by combining signals from RoofIQ, PermitScope, DrivewayPro, and property age. Aggregates scores to the Territory level for sales team prioritization.

**No existing model.** Two new artifacts required:
1. **`TradeZoneScore`** -- per-property lead score (`tradezone_scores` table)
2. **`TerritoryTradeZone`** -- territory-level aggregates (`territory_tradezone_stats` table), refreshed nightly

#### TradeZoneScore Model

```python
class TradeZoneScore(Base):
    __tablename__ = "tradezone_scores"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    property_id = Column(UUID(as_uuid=True), ForeignKey("properties.id"), nullable=False, index=True, unique=True)

    lead_score = Column(Integer, nullable=False, index=True)  # 0-100
    confidence = Column(Integer, nullable=False)              # 0-100

    # Component scores (stored for transparency / debugging)
    roof_condition_pts = Column(Integer, default=0)    # 0-30
    roof_age_pts = Column(Integer, default=0)          # 0-20
    permit_recency_pts = Column(Integer, default=0)    # 0-20
    permit_activity_pts = Column(Integer, default=0)   # 0-15
    driveway_condition_pts = Column(Integer, default=0)  # 0-15

    signals_used = Column(Integer, default=0)
    scored_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    property = relationship("Property", back_populates="tradezone_score")

    __table_args__ = (
        CheckConstraint("lead_score >= 0 AND lead_score <= 100", name="valid_lead_score"),
        CheckConstraint("confidence >= 0 AND confidence <= 100", name="valid_tradezone_confidence"),
    )
```

#### TerritoryTradeZone Model

```python
class TerritoryTradeZone(Base):
    __tablename__ = "territory_tradezone_stats"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    territory_id = Column(UUID(as_uuid=True), ForeignKey("territories.id"), nullable=False, index=True, unique=True)

    avg_lead_score = Column(DECIMAL(5, 2))
    high_value_property_count = Column(Integer, default=0)  # lead_score >= 70
    total_scored_properties = Column(Integer, default=0)
    permit_velocity = Column(DECIMAL(5, 2))                 # avg construction_activity_score

    refreshed_at = Column(DateTime, default=datetime.utcnow)

    territory = relationship("Territory", back_populates="tradezone_stats")
```

Add relationships on `Property` (`tradezone_score`) and `Territory` (`tradezone_stats`). Export both from `models/__init__.py`.

#### Lead Scoring Algorithm

Service: `backend/app/services/tradezone_service.py`

**`def score_property(...) -> dict`**

| Signal | Weight | Source | Scoring |
|--------|--------|--------|---------|
| Roof condition poor/fair | 0-30 pts | `RoofIQAnalysis.condition` | poor=30, fair=20, good=5, excellent=0 |
| Roof age >= 15 years | 0-20 pts | `RoofIQAnalysis.age_years` | >=20yr=20, >=15yr=15, >=10yr=10, <10yr=0 |
| Last renovation permit > 5 years ago | 0-20 pts | `PermitScopeAnalysis.last_permit_date` | None/no data=20, >5yr=20, 3-5yr=10, <3yr=0 |
| High construction permit activity | 0-15 pts | `PermitScopeAnalysis.construction_activity_score` | >=70=15, 40-69=8, <40=0 |
| Driveway condition fair/poor | 0-15 pts | `DrivewayProAnalysis.condition` | poor=15, fair=10, good=0, excellent=0 |

Properties with no analysis data still receive a score on available signals. Confidence scales with signal coverage: `30 + min(65, signals_used * 13)`. So 5 signals = 95%, 1 signal = 43%, 0 signals = 30%.

Returns:
```python
{
    "lead_score": min(100, total),
    "confidence": confidence,
    "roof_condition_pts": ...,
    "roof_age_pts": ...,
    "permit_recency_pts": ...,
    "permit_activity_pts": ...,
    "driveway_condition_pts": ...,
    "signals_used": ...,
}
```

#### Territory Aggregation (PostGIS `ST_Within`)

```python
from geoalchemy2.functions import ST_Within

stmt = (
    select(
        func.avg(TradeZoneScore.lead_score).label("avg_lead_score"),
        func.count(TradeZoneScore.id).filter(TradeZoneScore.lead_score >= 70).label("high_value_count"),
        func.count(TradeZoneScore.id).label("total_scored"),
    )
    .join(Property, TradeZoneScore.property_id == Property.id)
    .where(ST_Within(Property.geometry, territory.boundary))
)
```

Aggregate fields: `avg_lead_score`, `high_value_property_count` (score >= 70), `total_scored_properties`, `permit_velocity` (avg `construction_activity_score` within territory).

#### Celery Tasks: `backend/app/tasks/tradezone_tasks.py`

Two tasks:

1. **`score_single_property(property_id: str)`** -- on-demand scoring using `joinedload` to pull `roofiq`, `permitscope`, `drivewaypro` in a single query.

2. **`refresh_all_territory_aggregates()`** -- nightly batch that queries all territories, uses PostGIS spatial query for each, computes aggregates, and upserts `TerritoryTradeZone` rows.

Nightly beat entry:
```python
"tradezone-nightly-refresh": {
    "task": "app.tasks.tradezone_tasks.refresh_all_territory_aggregates",
    "schedule": crontab(hour=2, minute=30),  # 2:30 AM UTC
},
```

#### API Endpoints: `backend/app/api/v1/tradezone.py`

Own router at `/api/v1/tradezone`:

- `GET /properties/{property_id}` -- single property lead score with trigger support (202 pattern)
- `GET /territories/{territory_id}` -- territory aggregate stats

Register in `backend/app/main.py`.

#### Pydantic Schemas: `backend/app/schemas/tradezone.py`

```python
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

#### Frontend TypeScript Types

```typescript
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
```

#### Frontend: Lead Density Heatmap

MapLibre heatmap layer (blue palette, complementary to StormShield's red):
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

#### Frontend: Territory Score Card

Add to `frontend/components/territory/territory-list.tsx`. For each territory, fetch `TerritoryTradeZoneStats` and display:
- `avg_lead_score` as badge (blue >= 70, yellow 40-69, gray < 40)
- `high_value_property_count` -- "X high-value leads"
- `total_scored_properties` -- total properties scored

Add `showTradeZoneLayer: boolean` toggle in `frontend/lib/stores/map-store.ts`.

#### External APIs

TradeZone AI has **no direct external API dependencies**. It derives all signals from internal analysis models (RoofIQ, PermitScope, DrivewayPro). The `signals_used` field tracks which analysis records contributed.

#### Testing

1. **Scoring unit test**: `score_property` with all five signals -> assert ranges correct. With `roof_condition="poor"` only -> assert `lead_score == 30`, `confidence == 43`, `signals_used == 1`.
2. **Zero signals test**: `score_property()` with no args -> assert `lead_score == 20` (permit_recency default when `last_permit_date is None`), `signals_used == 0`.
3. **Route test**: standard 404/202/200 pattern.
4. **Territory aggregation test**: seed 3 properties with scores 80, 60, 40 inside test territory -> assert `avg_lead_score ~ 60`, `high_value_property_count == 1`.
5. **Celery task test**: `score_single_property.apply(args=[str(property_id)])` with seeded property having RoofIQ record -> assert `TradeZoneScore` row created with `roof_condition_pts > 0`.

---

## Section 4: Naming Conventions

| Pattern | Format | Example |
|---------|--------|---------|
| **Table name** | `{product}_analyses` or `{product}_scores` | `roofiq_analyses`, `tradezone_scores` |
| **Task name** | `app.tasks.{product}_tasks.{action}` | `app.tasks.roofiq_tasks.analyze_property_roof` |
| **Cache key** | `{product}:{property_id}` or `{product}:{entity}:{id}` | `roofiq:{uuid}`, `tradezone:territory:{uuid}` |
| **API path** | `/api/v1/properties/{product}/{property_id}` or `/api/v1/{product}/...` | `/api/v1/properties/roofiq/{id}`, `/api/v1/lotwatch/bbox` |
| **Query key** | `["{product}-analysis", propertyId]` | `["roofiq-analysis", 123]` |
| **Service file** | `backend/app/services/{product}_service.py` | `solarfit_service.py` |
| **Task file** | `backend/app/tasks/{product}_tasks.py` | `stormshield_tasks.py` |
| **Schema file** | `backend/app/schemas/property.py` or `schemas/{product}.py` | `schemas/tradezone.py` |
| **Model file** | `backend/app/models/property.py` or `models/{product}.py` | `models/lotwatch.py` |
| **Frontend type** | `frontend/types/property.ts` or `types/{product}.ts` | `types/lotwatch.ts` |
| **Frontend API** | `frontend/lib/api/properties.ts` or `lib/api/{product}.ts` | `lib/api/tradezone.ts` |
| **Frontend component** | `frontend/components/property/{product}-panel.tsx` | `drivewaypro-panel.tsx` |
| **Map overlay** | `frontend/components/map/{product}-overlay.tsx` | `lotwatch-overlay.tsx` |

Products that share the properties router (RoofIQ, SolarFit, DrivewayPro, PermitScope, StormShield) use the `/api/v1/properties/{product}/{id}` pattern.

Products with their own router (LotWatch, TradeZone) use `/api/v1/{product}/...` with a dedicated file in `api/v1/`.

Cache TTL: `settings.CACHE_PRODUCT_ANALYSIS_TTL` = 1800s (30 min) for all analysis data.

---

## Section 5: Quality Checklist

Before marking any AI pipeline complete:

### Backend

- [ ] Alembic migration generated and runs cleanly (`alembic revision --autogenerate`, `alembic upgrade head`)
- [ ] Pydantic schema has field constraints (`ge`, `le`, `max_length`, `Literal`, `CheckConstraint`)
- [ ] Celery task handles `RateLimitError` with 60-second retry backoff
- [ ] Celery task handles JSON parse errors with up to 3 retries
- [ ] `status` field transitions: `pending -> running -> complete | error`
- [ ] FastAPI endpoint returns `202 Accepted` for trigger endpoints, not `200`
- [ ] Analysis results cached in Redis with 30-minute TTL (`settings.CACHE_PRODUCT_ANALYSIS_TTL`)
- [ ] `ANTHROPIC_API_KEY` and all external API keys loaded from environment, not hardcoded
- [ ] Model version string stored with each result for reproducibility
- [ ] New env vars added to `.env.example` with placeholder value and comment
- [ ] Service module implements exponential back-off retry (3 attempts) for external API calls
- [ ] Error path updates status field and commits before returning
- [ ] Task registered in `__init__.py` or autodiscovered via `celery_app.autodiscover_tasks`
- [ ] Beat schedule entry added if periodic refresh is needed

### Frontend

- [ ] Frontend hook polls when `status` is `pending` or `running` (5-10s interval)
- [ ] Hook stops polling when data arrives (complete status)
- [ ] `staleTime` set to 30 minutes to match backend cache
- [ ] Component handles all four states: loading, pending (202), success, error
- [ ] Color-coded badges for score/risk/condition values
- [ ] TypeScript interface field names match Pydantic schema field names exactly
- [ ] API function URL matches FastAPI route path exactly
- [ ] Map overlay toggle added to layer controls (if applicable)
- [ ] Zustand store toggle added for map layer visibility (if applicable)

### Testing

- [ ] Service unit test with mocked external API calls
- [ ] Route integration test: 404 -> 202 -> 200 pattern
- [ ] Score algorithm edge cases (zero inputs, max inputs, division by zero)
- [ ] Celery task smoke test using `.apply()` against test DB
- [ ] Cache test verifying Redis key format and TTL
- [ ] Frontend type check passes: `npx tsc --noEmit`
- [ ] Never call real external APIs in tests -- always mock at the service boundary

### Integration

- [ ] Cross-check TypeScript interface against Pydantic schema field names
- [ ] API function URL matches FastAPI route path
- [ ] Env var documented in `.env.example`
- [ ] Product entry added to `docs/planning/DEVELOPMENT_PLAN.md`
