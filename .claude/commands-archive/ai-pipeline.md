---
name: ai-pipeline
description: Build a new Maptelli AI analysis product pipeline following the 5-layer pattern: model → schema → Celery task → FastAPI endpoint → React Query hook
---

# AI Analysis Pipeline Skill

Use this skill when asked to build a new AI-powered property analysis product for Maptelli. All AI pipelines follow the established pattern used by RoofIQ, SolarFit, and StormShield.

## When to use

Invoke this skill for tasks like:
- Building a new analysis product (e.g. FoundationScan, FloodRisk, EnergyScore)
- Adding a new Anthropic-powered scoring model to an existing product
- Extending an existing pipeline with additional data sources
- Debugging a Celery task that runs Claude API analysis
- Adding structured output fields to an analysis model

## Architecture pattern (RoofIQ / SolarFit / StormShield)

Every AI pipeline consists of exactly these five layers:

```
1. SQLAlchemy model     — stores analysis results (models/property.py)
2. Pydantic schema      — request/response validation (schemas/property.py)
3. Celery task          — async background job (tasks/google_ads_tasks.py pattern)
4. FastAPI endpoint     — triggers task, returns cached result (api/v1/properties.py)
5. React Query hook     — frontend polling (lib/hooks/use-properties.ts)
```

---

## Step-by-step implementation

### Step 1: SQLAlchemy model

Add the analysis table to `backend/app/models/property.py`. Follow the existing 1:1 pattern:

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

Add the back-reference to the `Property` model:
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

### Step 2: Pydantic schemas

Add to `backend/app/schemas/property.py`:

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

### Step 3: Celery task

Create `backend/app/tasks/newproduct_tasks.py`:

```python
import anthropic
from celery import shared_task
from sqlalchemy import select
from app.core.database import SyncSessionLocal  # use sync session in Celery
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

        # Create or update analysis record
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

            # Parse structured output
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

### Step 4: FastAPI endpoint

Add to `backend/app/api/v1/properties.py`:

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
        # Trigger background analysis; return pending status immediately
        analyze_property_newproduct.delay(property_id)
        return NewProductAnalysisResponse(
            property_id=property_id,
            status="pending",
            score=None,
            risk_level=None,
            summary=None,
            key_findings=None,
            analyzed_at=None,
            model_version=None,
        )

    if analysis.status == "complete":
        # Cache for 30 minutes (matches existing analysis TTL)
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

### Step 5: Frontend React Query hook

Add to `frontend/lib/hooks/use-properties.ts` (or create `use-newproduct.ts`):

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

---

## Environment variables required

Add to `.env` (never hardcode):
```
ANTHROPIC_API_KEY=sk-ant-...
```

The `anthropic` Python package reads `ANTHROPIC_API_KEY` automatically. No explicit configuration needed.

---

## Naming conventions

Follow the existing product names when creating a new pipeline:

| Pattern | Example |
|---------|---------|
| Table name | `{product}_analyses` → `roofiq_analyses` |
| Task name | `{product}.analyze_property` |
| Cache key | `{product}:{property_id}` |
| API path | `/properties/{product}/{property_id}` |
| Query key | `["{product}-analysis", propertyId]` |

---

## Quality checklist

Before marking an AI pipeline complete:

- [ ] Alembic migration generated and runs cleanly
- [ ] Pydantic schema has field constraints (`ge`, `le`, `max_length`, `Literal`)
- [ ] Celery task handles `RateLimitError` with 60-second retry backoff
- [ ] Celery task handles JSON parse errors with up to 3 retries
- [ ] `status` field transitions: `pending → running → complete | error`
- [ ] FastAPI endpoint returns `202 Accepted` for trigger endpoints, not `200`
- [ ] Analysis results cached in Redis with 30-minute TTL
- [ ] Frontend hook polls when `status` is `pending` or `running`
- [ ] `ANTHROPIC_API_KEY` loaded from environment, not hardcoded
- [ ] Model version string stored with each result for reproducibility
