---
name: feature-ship
description: Ship a full-stack Maptelli feature end-to-end — parallel backend (FastAPI) and frontend (Next.js) subagents, integration verification, and PR creation
allowed-tools: Read, Write, Edit, Bash, Glob, Grep, WebSearch, WebFetch
model: inherit
---

# Feature Ship — Full-Stack Orchestration

Ship a complete feature end-to-end: FastAPI route + Alembic migration + tests on the backend, React Query hook + UI component + tests on the frontend, culminating in a pull request.

## Usage

```
/feature-ship <feature description>
```

**Example**: `/feature-ship add permit history timeline to PermitScope property panel`

---

## Phase 0: Clarify and Plan

Before spawning any subagents, resolve the following upfront:

1. Identify the domain model involved (Property, Territory, SavedSearch, GoogleAdsAccount, or a new model).
2. Determine whether a new DB migration is needed (new table, new column, or index).
3. Identify which existing React Query hook will be extended vs. a new one created.
4. Write a short spec (3-5 bullet points) confirming understanding before proceeding.

If the feature description is ambiguous, ask one clarifying question -- not multiple -- then proceed.

---

## Phase 1: Parallel Implementation (spawn both subagents simultaneously)

Use the **Agent tool** to spawn two subagents in parallel. Do not wait for one to finish before starting the other.

### Backend Subagent

**Objective**: Implement the server-side feature slice.

Spawn with this instruction (filled in for the specific feature):

```
You are a backend-execution-executive subagent for Maptelli.

Project: FastAPI + SQLAlchemy 2.0 async + PostgreSQL/PostGIS + Redis + Celery
Working directory: C:/Users/Andrew/DEVELLO/maptelli/backend/

Your task: <FEATURE_DESCRIPTION> — backend slice only.

Deliver in this order:
1. Alembic migration (if schema changes needed) in backend/alembic/versions/
2. SQLAlchemy model additions/changes in backend/app/models/
3. Pydantic request/response schemas in backend/app/schemas/
4. Service logic (if external API calls or complex business logic) in backend/app/services/
5. FastAPI route handler in backend/app/api/v1/ — register it in app/main.py
6. Celery task if async processing is required in backend/app/tasks/
7. pytest tests in backend/tests/ — use @pytest.mark.asyncio, httpx.AsyncClient, and
   mock all external services with AsyncMock
8. Run: cd backend && pytest — confirm all new tests pass

Conventions:
- Async SQLAlchemy everywhere; no sync DB calls
- Redis cache with TTL: property search=5min, property detail=15min, analysis=30min
- Cache key pattern: MD5 hash of params via app/core/cache.py
- CORS is configured for localhost:3000 only; do not change it
- Use PostGIS SRID=4326 for all geometry columns
- Return structured JSON; use HTTPException for errors

Report back: list of files created/modified, test run output (pass/fail counts), and any
migration SQL generated.
```

### Frontend Subagent

**Objective**: Implement the client-side feature slice.

Spawn with this instruction (filled in for the specific feature):

```
You are a frontend-ux-executive subagent for Maptelli.

Project: Next.js 16 + React 19 + TypeScript 5.9 + Tailwind CSS 4 + shadcn/ui
Working directory: C:/Users/Andrew/DEVELLO/maptelli/frontend/

Your task: <FEATURE_DESCRIPTION> — frontend slice only.
The backend API endpoint and schema will be available at /api/v1/<route> once the
backend subagent completes. Implement against the agreed interface now.

Deliver in this order:
1. TypeScript type definitions in frontend/types/ (extend existing file or create new one)
2. Axios API module in frontend/lib/api/ following the pattern in lib/api/properties.ts
3. React Query hook in frontend/lib/hooks/ following the pattern in lib/hooks/use-properties.ts
4. UI component(s) in frontend/components/<domain>/ using shadcn/ui primitives from
   components/ui/ — do not install new component libraries
5. Wire the component into the appropriate page in frontend/app/(dashboard)/
6. RTL tests co-located with the component (ComponentName.test.tsx) using
   @testing-library/react + msw for API mocking
7. Run: cd frontend && npm test — confirm new tests pass

Conventions:
- Use @/ absolute imports (mapped to project root)
- Zustand store (lib/stores/map-store.ts) for map UI state only; use React Query for server state
- Theme: CSS variables, green primary (HSL 142.1). Match existing component patterns exactly.
- TypeScript strict mode; no `any` types
- All fetch calls go through lib/api/client.ts Axios instance (auth interceptors are there)

Report back: list of files created/modified, test run output, and the component's
exported name and import path.
```

---

## Phase 2: Integration Verification

After both subagents report back:

1. Confirm the backend route path matches the Axios call in the frontend API module.
2. Confirm the response schema field names match the TypeScript type definitions.
3. Run `cd backend && pytest` and `cd frontend && npm test` once more from the main context to confirm no cross-contamination.
4. If mismatches exist, fix them directly in the main context (do not re-spawn subagents for small corrections).

---

## Phase 3: Pull Request

Create a PR using `gh pr create` with:

- **Title format**: `feat(<domain>): <one-line description>` (conventional commits)
- **Body**: Summary of changes, test results, migration notes (if any), and manual testing checklist

Example title: `feat(properties): add permit history timeline to PermitScope panel`

```bash
gh pr create \
  --title "feat(<domain>): <description>" \
  --body "$(cat <<'EOF'
## Summary
- <bullet: what was added backend>
- <bullet: what was added frontend>
- <bullet: migration notes if any>

## Test Results
- Backend: X passed, 0 failed
- Frontend: X passed, 0 failed

## Manual Testing Checklist
- [ ] Dev server starts without errors (`npm run dev`, `uvicorn app.main:app --reload`)
- [ ] New endpoint responds correctly in Swagger UI (localhost:8000/docs)
- [ ] UI component renders correctly on the relevant dashboard page
- [ ] Redis cache populates and serves the second request from cache
- [ ] No TypeScript errors (`npm run build`)

Generated with Claude Code /feature-ship
EOF
)"
```

---

## Phase 4: Failure Recovery

If a subagent reports a blocker or tests fail in Phase 2:

### Migration failure
```bash
# Roll back the failing migration
cd backend && alembic downgrade -1

# Fix the migration file, then re-apply
alembic upgrade head
```
Never delete a migration that has been applied — always write a corrective migration.

### Backend test failure
1. Read the traceback carefully — most failures are import errors or async fixture issues.
2. Check that the new route is registered in `backend/app/main.py`.
3. Verify the Pydantic schema matches what the route actually returns.
4. Fix in the main context; do not re-spawn the backend subagent for small corrections.

### Frontend TypeScript failure
1. Run `npx tsc --noEmit 2>&1 | grep -A3 "error TS"` to see all errors at once.
2. Most errors are `response.json()` vs `response.data` or missing type imports.
3. Fix in the main context without re-spawning the frontend subagent.

### Rollback a shipped feature (post-merge)
```bash
# Revert the migration
cd backend && alembic downgrade -1

# Revert the backend route registration in main.py
# Remove the router import and app.include_router() call

# Frontend: remove the new page/component from the route group
# Remove the API module and hook files
# The PR revert button on GitHub is the cleanest path if tests pass on the revert branch
```

---

## Rules

- Never merge without all tests passing.
- Never hardcode secrets; use environment variables from `app/core/config.py` (backend) or `process.env.NEXT_PUBLIC_*` (frontend).
- Migration files must have a descriptive `revision` message; never leave the default autogenerated name.
- If either subagent reports a blocker, stop and report it rather than shipping a partial feature.
- The PR must not include debug logging, `print()` statements, `console.log` calls, or commented-out code.

---

## Appendix: API Scaffold Template

Use this template when a feature is purely a new CRUD domain (model + schema + route + frontend hook). This provides the exact file-by-file recipe to follow the established Maptelli patterns.

### Pre-flight Analysis (Step 0)

Before writing any code:

1. Read `backend/app/models/property.py` and `backend/app/schemas/property.py` to confirm current ORM and schema patterns.
2. Read `backend/app/api/v1/properties.py` to confirm current route patterns (AsyncSession, cache key generation, response models).
3. Read `backend/app/main.py` to see the current router registration list.
4. Read `frontend/lib/api/properties.ts` and `frontend/lib/hooks/use-properties.ts` to confirm the frontend API client and React Query hook patterns.
5. Read `frontend/types/property.ts` to confirm TypeScript type patterns.

State what domain you are scaffolding and list the files you will create/modify before touching anything.

### Step 1: SQLAlchemy Model

**File**: `backend/app/models/{domain}.py`

Follow these rules exactly:
- Import from `app.core.database` -- use `Base` (declarative base)
- Primary key: `UUID(as_uuid=True)` with `default=uuid.uuid4`
- Timestamps: `created_at` and `updated_at` using `datetime.utcnow`; `updated_at` uses `onupdate=datetime.utcnow`
- String columns use `String` (not `Text`) unless the field stores large free-text
- Use `Enum` for any field with a fixed set of values; define the Python `enum.Enum` class in the same file
- Spatial columns: use `Geometry` from `geoalchemy2` with explicit `srid=4326`
- JSONB columns for flexible metadata: `Column(JSONB, nullable=True)`
- If the entity has a 1:many relationship with `Property`, use:
  ```python
  property_id = Column(UUID(as_uuid=True), ForeignKey("properties.id"), nullable=False, index=True)
  property = relationship("Property", back_populates="{domain}_records")
  ```
- Add `__tablename__` as snake_case plural of the entity name
- Add a `__repr__` method returning `f"<EntityName id={self.id}>"`

After writing the model, add it to `backend/app/models/__init__.py`.

### Step 2: Pydantic Schemas

**File**: `backend/app/schemas/{domain}.py`

Follow these rules exactly:
- Import `BaseModel` from `pydantic`; use `Field` for descriptions and constraints
- Use `Optional[T] = None` for all optional fields (not `T | None` -- the codebase uses the older form)
- Use `validator` (not `field_validator`) -- the codebase uses Pydantic v1-style validators
- Create these schema classes:
  - `{Entity}Base` -- shared fields used in both create and response
  - `{Entity}Create` -- fields required for creation (no id, no timestamps)
  - `{Entity}Update` -- all optional fields for partial update
  - `{Entity}Response` -- full response including id and timestamps; add `class Config: from_attributes = True`
  - `{Entity}ListResponse` -- wraps `List[{Entity}Response]` with `total_count: int`
  - If the entity is searchable: `{Entity}Filters` with `limit: int = Field(100, ge=1, le=500)` and `offset: int = Field(0, ge=0)`

After writing schemas, add them to `backend/app/schemas/__init__.py`.

### Step 3: FastAPI Route

**File**: `backend/app/api/v1/{domain}.py`

Follow these rules exactly:

```python
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
from uuid import UUID

from app.core.database import get_db
from app.core.cache import cache
from app.core.config import settings
from app.models.{domain} import {Entity}
from app.schemas.{domain} import {Entity}Create, {Entity}Update, {Entity}Response, {Entity}ListResponse

router = APIRouter(prefix="/{domain_plural}", tags=["{domain}"])
```

Implement these endpoints (adjust based on domain requirements):

**`GET /`** -- list all (with pagination)
- Cache key: `cache.generate_cache_key("{domain}_list", limit=limit, offset=offset)`
- TTL: `settings.CACHE_PROPERTY_SEARCH_TTL` (300s) unless analysis data (use `CACHE_PRODUCT_ANALYSIS_TTL` = 1800s)
- Returns `{Entity}ListResponse`

**`POST /`** -- create new entity
- Accepts `{Entity}Create`
- No caching on write
- After create: `await cache.clear_pattern("{domain}:*")` to invalidate list cache
- Returns `{Entity}Response` with HTTP 201

**`GET /{id}`** -- get by id
- Path param typed as `UUID`; 404 if not found with `raise HTTPException(status_code=404, detail="{Entity} not found")`
- Cache key: `cache.generate_cache_key("{domain}_detail", id=str(id))`
- TTL: `settings.CACHE_PROPERTY_DETAIL_TTL` (900s)

**`PUT /{id}`** -- full update
- Accepts `{Entity}Update`
- After update: clear detail cache key and list cache pattern
- 404 if entity not found

**`DELETE /{id}`** -- delete
- After delete: clear cache
- Returns HTTP 204 with no body

If the domain has a spatial component (geometry), also add:
**`POST /{id}/properties`** -- find `Property` records within this entity's geometry using PostGIS ST_Within.

### Step 4: Register Router in main.py

**File**: `backend/app/main.py`

Add the import and `app.include_router` call following the exact existing pattern:

```python
# In the imports block (keep alphabetical order):
from app.api.v1 import properties, saved_searches, google_ads, territories, comparison, bulk_import, analytics, {domain}

# In the router registration block:
app.include_router({domain}.router, prefix=settings.API_V1_STR)
```

### Step 5: TypeScript Types

**File**: `frontend/types/{domain}.ts`

Generate TypeScript interfaces matching the Pydantic response schemas. Rules:
- Use `interface` not `type` for object shapes (matches existing style)
- UUID fields -> `string`
- Python `Optional[T]` -> `T | null`
- Python `datetime` -> `string` (ISO 8601)
- Python `Decimal` -> `number`
- Python `enum.Enum` -> TypeScript `const enum` or union type string literal
- Include JSDoc comments on fields that have `description=` in the Pydantic `Field()`

Example structure:
```typescript
export interface {Entity} {
  id: string
  // ... fields
  created_at: string
  updated_at: string
}

export interface {Entity}Create {
  // ... create fields only
}

export interface {Entity}Filters {
  limit?: number
  offset?: number
  // ... filter fields
}

export interface {Entity}ListResponse {
  items: {Entity}[]
  total_count: number
}
```

### Step 6: Axios API Client

**File**: `frontend/lib/api/{domain}.ts`

Follow `frontend/lib/api/properties.ts` exactly:

```typescript
import { apiClient } from './client'
import type { {Entity}, {Entity}Create, {Entity}Update, {Entity}ListResponse, {Entity}Filters } from '@/types/{domain}'

export async function list{Entities}(filters?: {Entity}Filters): Promise<{Entity}ListResponse> {
  const response = await apiClient.get<{Entity}ListResponse>('/api/v1/{domain_plural}', { params: filters })
  return response.data
}

export async function get{Entity}(id: string): Promise<{Entity}> {
  const response = await apiClient.get<{Entity}>(`/api/v1/{domain_plural}/${id}`)
  return response.data
}

export async function create{Entity}(data: {Entity}Create): Promise<{Entity}> {
  const response = await apiClient.post<{Entity}>('/api/v1/{domain_plural}', data)
  return response.data
}

export async function update{Entity}(id: string, data: {Entity}Update): Promise<{Entity}> {
  const response = await apiClient.put<{Entity}>(`/api/v1/{domain_plural}/${id}`, data)
  return response.data
}

export async function delete{Entity}(id: string): Promise<void> {
  await apiClient.delete(`/api/v1/{domain_plural}/${id}`)
}
```

### Step 7: React Query Hook

**File**: `frontend/lib/hooks/use-{domain}.ts`

Follow `frontend/lib/hooks/use-properties.ts` exactly:

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { list{Entities}, get{Entity}, create{Entity}, update{Entity}, delete{Entity} } from '@/lib/api/{domain}'
import type { {Entity}Create, {Entity}Update, {Entity}Filters } from '@/types/{domain}'

export function use{Entities}(filters?: {Entity}Filters) {
  return useQuery({
    queryKey: ['{domain_plural}', filters],
    queryFn: () => list{Entities}(filters),
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
  })
}

export function use{Entity}(id: string | null) {
  return useQuery({
    queryKey: ['{domain}', id],
    queryFn: () => get{Entity}(id!),
    enabled: !!id,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  })
}

export function useCreate{Entity}() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: {Entity}Create) => create{Entity}(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['{domain_plural}'] })
    },
  })
}

export function useUpdate{Entity}() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: {Entity}Update }) => update{Entity}(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['{domain_plural}'] })
      queryClient.invalidateQueries({ queryKey: ['{domain}', id] })
    },
  })
}

export function useDelete{Entity}() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => delete{Entity}(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['{domain_plural}'] })
    },
  })
}
```

### Scaffold Verification (Step 8)

After all files are written:

1. Run `cd backend && python -c "from app.api.v1.{domain} import router; print('import OK')"` to verify no import errors.
2. Run `cd backend && python -m pytest tests/test_{domain}.py -q --no-header 2>&1 | head -20` if test file exists.
3. Run `cd frontend && npx tsc --noEmit 2>&1 | grep {domain}` to verify no TypeScript errors in the new files.
4. Report the final file list created/modified with line counts.

### Scaffold Constraints

- Never use `response.json()` in Axios calls -- always use `response.data` (existing pattern)
- Never use `async_generator` or `yield` in route functions unless the route is a streaming endpoint
- Never add new pip packages -- work with the existing `backend/requirements.txt` dependencies
- Never add new npm packages without explicit instruction
- Keep all cache TTL values sourced from `settings` -- never hardcode seconds in route files
- The `sort_by` field in any filter schema must be constrained to an allowlist using a `@validator`, not left as a free string
