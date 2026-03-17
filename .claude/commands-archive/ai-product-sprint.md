---
name: ai-product-sprint
description: Build one of Maptelli's AI analysis products end-to-end — researches the required external API, spawns a backend Celery pipeline + FastAPI endpoint, and a frontend result display component
---

# AI Product Sprint — Maptelli Intelligence Products

Build one of Maptelli's AI-powered property analysis products from external API integration through to the UI result panel.

## Supported Products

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

## Usage

```
/ai-product-sprint <ProductName>
```

**Example**: `/ai-product-sprint SolarFit`

---

## Orchestration Protocol

### Phase 0: Product Research (main context)

Before spawning subagents, research the external API for the named product:

**For SolarFit**: Fetch NREL PVWatts v8 API docs — endpoint is `https://developer.nrel.gov/api/pvwatts/v8.json`. Key params: `lat`, `lon`, `system_capacity`, `azimuth`, `tilt`, `array_type`. Free tier allows 1000 req/day.

**For StormShield**: NOAA Storm Events API at `https://www.ncdc.noaa.gov/stormevents/`. First Street Foundation Flood Factor API requires key (`FIRST_STREET_API_KEY` env var).

**For RoofIQ / DrivewayPro**: EagleView or Nearmap imagery APIs — key stored in `EAGLEVIEW_API_KEY` or `NEARMAP_API_KEY`.

**For PermitScope**: Target county open-data APIs. Start with the property's county FIPS code from the Property model to select the correct endpoint.

**For LotWatch**: USGS TNM API at `https://tnmaccess.nationalmap.gov/api/v1/`. Free, no key required.

**For HomeSCOPE**: Attom Data API (`ATTOM_API_KEY` env var), base URL `https://api.gateway.attomdata.com/propertyapi/v1.0.0/`.

**For SurgeRadar**: CoreLogic API (`CORELOGIC_API_KEY`). FEMA NFIP flood map layer via WMS.

Document the findings (endpoint, auth method, rate limits, key response fields) before spawning subagents.

---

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
   - <ProductName>Request (optional — if user can supply params)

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

1. TypeScript types in frontend/types/property.ts — add <ProductName>Result interface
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

5. Wire into frontend/components/property/property-panel.tsx — add the new panel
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

---

### Phase 2: Integration Verification

After both subagents report back:

1. Cross-check TypeScript interface field names against the Pydantic schema field names.
2. Confirm the API function URL matches the FastAPI route path exactly.
3. Confirm the env var name the backend expects is documented in the project's `.env.example` (add it if not present).
4. Run both test suites from the main context to confirm clean state.

---

### Phase 3: Integration Tests

Write an integration test in `backend/tests/integration/test_<product_name>_pipeline.py` that:

1. Seeds a test property into the test DB.
2. Calls the FastAPI endpoint to trigger the task.
3. Directly invokes the Celery task synchronously (`task.apply()`) — no real broker needed.
4. Asserts the result is persisted and the GET endpoint returns 200 with the expected fields.

---

### Phase 4: Documentation

Add a one-paragraph entry to `docs/planning/DEVELOPMENT_PLAN.md` under the product's section noting:
- The external API used and its rate limit
- The env var key name
- The Celery task name and its beat schedule (if periodic)

---

## Rules

- Never call real external APIs in tests — always mock at the service boundary.
- Every new env var must be added to `.env.example` with a placeholder value and comment.
- The 202 polling pattern is standard for all AI products; do not return a blocking 200 for long computations.
- Cache analysis results for 30 minutes (matches the backend convention for analysis data).
- The frontend component must handle all four states: loading, pending (202), success, and error.
