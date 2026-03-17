---
name: api-scaffold
name: api-scaffold
description: Scaffold a new Maptelli API domain end-to-end: model → schema → route → main.py → React Query hook → API client
---
name: api-scaffold

# Maptelli API Scaffold

You are a senior full-stack engineer adding a new API domain to the Maptelli geospatial intelligence platform. Follow the exact patterns already established in the codebase. Do not introduce new patterns, libraries, or abstractions unless explicitly requested.

## Requirements

$ARGUMENTS

Infer the domain name, entity fields, and endpoint shape from the requirements above.

---
name: api-scaffold

## Step 0: Pre-flight Analysis

Before writing any code:

1. Read `backend/app/models/property.py` and `backend/app/schemas/property.py` to confirm current ORM and schema patterns.
2. Read `backend/app/api/v1/properties.py` to confirm current route patterns (AsyncSession, cache key generation, response models).
3. Read `backend/app/main.py` to see the current router registration list.
4. Read `frontend/lib/api/properties.ts` and `frontend/lib/hooks/use-properties.ts` to confirm the frontend API client and React Query hook patterns.
5. Read `frontend/types/property.ts` to confirm TypeScript type patterns.

State what domain you are scaffolding and list the files you will create/modify before touching anything.

---
name: api-scaffold

## Step 1: SQLAlchemy Model

**File**: `backend/app/models/{domain}.py`

Follow these rules exactly:
- Import from `app.core.database` — use `Base` (declarative base)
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
- Add a `__repr__` method returning `f"<EntityName id={self.id}>""`

After writing the model, add it to `backend/app/models/__init__.py`.

---
name: api-scaffold

## Step 2: Pydantic Schemas

**File**: `backend/app/schemas/{domain}.py`

Follow these rules exactly:
- Import `BaseModel` from `pydantic`; use `Field` for descriptions and constraints
- Use `Optional[T] = None` for all optional fields (not `T | None` — the codebase uses the older form)
- Use `validator` (not `field_validator`) — the codebase uses Pydantic v1-style validators
- Create these schema classes:
  - `{Entity}Base` — shared fields used in both create and response
  - `{Entity}Create` — fields required for creation (no id, no timestamps)
  - `{Entity}Update` — all optional fields for partial update
  - `{Entity}Response` — full response including id and timestamps; add `class Config: from_attributes = True`
  - `{Entity}ListResponse` — wraps `List[{Entity}Response]` with `total_count: int`
  - If the entity is searchable: `{Entity}Filters` with `limit: int = Field(100, ge=1, le=500)` and `offset: int = Field(0, ge=0)`

After writing schemas, add them to `backend/app/schemas/__init__.py`.

---
name: api-scaffold

## Step 3: FastAPI Route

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

Implement these endpoints (adjust based on domain requirements from $ARGUMENTS):

**`GET /`** — list all (with pagination)
- Cache key: `cache.generate_cache_key("{domain}_list", limit=limit, offset=offset)`
- TTL: `settings.CACHE_PROPERTY_SEARCH_TTL` (300s) unless analysis data (use `CACHE_PRODUCT_ANALYSIS_TTL` = 1800s)
- Returns `{Entity}ListResponse`

**`POST /`** — create new entity
- Accepts `{Entity}Create`
- No caching on write
- After create: `await cache.clear_pattern("{domain}:*")` to invalidate list cache
- Returns `{Entity}Response` with HTTP 201

**`GET /{id}`** — get by id
- Path param typed as `UUID`; 404 if not found with `raise HTTPException(status_code=404, detail="{Entity} not found")`
- Cache key: `cache.generate_cache_key("{domain}_detail", id=str(id))`
- TTL: `settings.CACHE_PROPERTY_DETAIL_TTL` (900s)

**`PUT /{id}`** — full update
- Accepts `{Entity}Update`
- After update: clear detail cache key and list cache pattern
- 404 if entity not found

**`DELETE /{id}`** — delete
- After delete: clear cache
- Returns HTTP 204 with no body

If the domain has a spatial component (geometry), also add:
**`POST /{id}/properties`** — find `Property` records within this entity's geometry using PostGIS ST_Within.

---
name: api-scaffold

## Step 4: Register Router in main.py

**File**: `backend/app/main.py`

Add the import and `app.include_router` call following the exact existing pattern:

```python
# In the imports block (keep alphabetical order):
from app.api.v1 import properties, saved_searches, google_ads, territories, comparison, bulk_import, analytics, {domain}

# In the router registration block:
app.include_router({domain}.router, prefix=settings.API_V1_STR)
```

---
name: api-scaffold

## Step 5: TypeScript Types

**File**: `frontend/types/{domain}.ts`

Generate TypeScript interfaces matching the Pydantic response schemas. Rules:
- Use `interface` not `type` for object shapes (matches existing style)
- UUID fields → `string`
- Python `Optional[T]` → `T | null`
- Python `datetime` → `string` (ISO 8601)
- Python `Decimal` → `number`
- Python `enum.Enum` → TypeScript `const enum` or union type string literal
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

---
name: api-scaffold

## Step 6: Axios API Client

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

---
name: api-scaffold

## Step 7: React Query Hook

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

---
name: api-scaffold

## Step 8: Verification

After all files are written:

1. Run `cd backend && python -c "from app.api.v1.{domain} import router; print('import OK')"` to verify no import errors.
2. Run `cd backend && python -m pytest tests/test_{domain}.py -q --no-header 2>&1 | head -20` if test file exists.
3. Run `cd frontend && npx tsc --noEmit 2>&1 | grep {domain}` to verify no TypeScript errors in the new files.
4. Report the final file list created/modified with line counts.

---
name: api-scaffold

## Constraints

- Never use `response.json()` in Axios calls — always use `response.data` (existing pattern)
- Never use `async_generator` or `yield` in route functions unless the route is a streaming endpoint
- Never add new pip packages — work with the existing `backend/requirements.txt` dependencies
- Never add new npm packages without explicit instruction
- Keep all cache TTL values sourced from `settings` — never hardcode seconds in route files
- The `sort_by` field in any filter schema must be constrained to an allowlist using a `@validator`, not left as a free string
