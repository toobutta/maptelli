---
name: sync-audit
description: Detect drift between backend FastAPI routes, Pydantic schemas, Celery tasks, and frontend TypeScript API functions, hooks, and types
---

# Sync Audit

## Purpose
Detects structural drift between the Maptelli backend and frontend. Seven automated checks verify that every FastAPI route has a frontend API function, every API function has a React Query hook, every Pydantic schema field is mirrored in TypeScript types, every Celery task is registered in the beat schedule, every SQLAlchemy model has a Pydantic schema, all TODO/FIXME comments are catalogued, and all environment variables in `config.py` are documented in CLAUDE.md. Produces a structured report with actionable fix items.

## Trigger Conditions
- After adding a new backend route or Pydantic schema
- After adding a new frontend API function or type
- After a merge that touched both backend and frontend files
- Before a release to confirm nothing was left half-implemented
- When a frontend feature is returning 404s that suggest a missing API function
- When a new Celery task was added but may not have been registered

## Step-by-Step Execution

### 1. Read all backend source files

Read the following files to build the backend inventory:
- `backend/app/api/v1/properties.py`
- `backend/app/api/v1/territories.py`
- `backend/app/api/v1/saved_searches.py`
- `backend/app/api/v1/google_ads.py`
- `backend/app/api/v1/comparison.py`
- `backend/app/api/v1/bulk_import.py`
- `backend/app/api/v1/analytics.py`
- `backend/app/models/property.py`
- `backend/app/models/territory.py`
- `backend/app/models/saved_search.py`
- `backend/app/models/google_ads.py`
- `backend/app/schemas/property.py`
- `backend/app/schemas/territory.py`
- `backend/app/schemas/saved_search.py`
- `backend/app/schemas/google_ads.py`
- `backend/app/schemas/comparison.py`
- `backend/app/schemas/bulk_import.py`
- `backend/app/tasks/celery_app.py`
- `backend/app/tasks/alert_tasks.py`
- `backend/app/tasks/google_ads_tasks.py`
- `backend/app/core/config.py`

### 2. Read all frontend source files

Read the following files to build the frontend inventory:
- `frontend/lib/api/properties.ts`
- `frontend/lib/api/territories.ts`
- `frontend/lib/api/saved-searches.ts`
- `frontend/lib/api/google-ads.ts`
- `frontend/lib/api/comparison.ts`
- `frontend/lib/api/audiences.ts`
- `frontend/lib/hooks/use-properties.ts`
- `frontend/lib/hooks/use-territories.ts`
- `frontend/lib/hooks/use-saved-searches.ts`
- `frontend/lib/hooks/use-google-ads.ts`
- `frontend/types/property.ts`
- `frontend/types/territory.ts`
- `frontend/types/saved-search.ts`
- `frontend/types/google-ads.ts`
- `frontend/types/audience.ts`
- `frontend/types/user.ts`
- `CLAUDE.md`

### 3. Execute Check 1 — Routes vs. API functions

For each `@router.get`, `@router.post`, `@router.put`, `@router.delete` decorator found in the backend API files, verify there is a corresponding exported function in the matching frontend `lib/api/*.ts` file.

Matching rule: the HTTP method and path segment pattern must align. Example:
- `POST /api/v1/properties/search` → `searchProperties()` in `frontend/lib/api/properties.ts`
- `GET /api/v1/territories/{id}` → `getTerritory(id)` in `frontend/lib/api/territories.ts`

Mark as MISSING if no function covers that endpoint. Mark as PRESENT if the function exists regardless of parameter naming conventions.

### 4. Execute Check 2 — API functions vs. React Query hooks

For each exported function in `frontend/lib/api/*.ts`, verify there is a `useQuery` or `useMutation` call in a `frontend/lib/hooks/*.ts` file that calls it.

Mark as MISSING if the API function is called directly from a component rather than through a hook (direct usage is acceptable for mutations triggered by user action, but queries should always be behind a hook).

### 5. Execute Check 3 — Pydantic schema fields vs. TypeScript types

For each Pydantic model class in `backend/app/schemas/*.py`, compare its fields (via `model_fields` or just field definitions) against the corresponding TypeScript interface in `frontend/types/*.ts`.

Field-level checks:
- Required vs. optional: Python `Optional[X]` / `X | None` → TypeScript `?: X` or `X | null`
- Type mapping: `str` → `string`, `int`/`float` → `number`, `bool` → `boolean`, `datetime` → `string` (ISO), `dict` → `Record<string, unknown>` or a named interface
- Missing fields: a Pydantic field with no TypeScript equivalent
- Extra fields: a TypeScript field with no Pydantic equivalent (may be frontend-only — flag but do not mark as error)

### 6. Execute Check 4 — Celery tasks vs. beat schedule

For each `@celery_app.task` decorated function in `backend/app/tasks/`, verify one of:
- It is listed in the `beat_schedule` dict in `backend/app/tasks/celery_app.py`, OR
- It is called explicitly (e.g., `.delay()` or `.apply_async()`) from another task or route

Tasks that exist but are neither scheduled nor explicitly called are flagged as ORPHANED.

### 7. Execute Check 5 — SQLAlchemy models vs. Pydantic schemas

For each SQLAlchemy model class in `backend/app/models/*.py`, verify a Pydantic schema class exists in `backend/app/schemas/*.py` that covers the same domain entity.

Minimum coverage: at least one of `Create`, `Update`, `Response`, or `Base` schema variant must exist per model. Models with no schema at all are flagged as UNSCHEMAED.

### 8. Execute Check 6 — TODO/FIXME inventory

Search all files under `backend/` and `frontend/` (excluding `node_modules/`, `.venv/`, `__pycache__/`) for the patterns `TODO`, `FIXME`, `HACK`, `XXX`, `NOSONAR`. Catalogue each match with file path and line number. Do not mark these as failures — they are informational.

### 9. Execute Check 7 — Environment variables documentation

Extract every `Field(...)` or attribute assignment in `backend/app/core/config.py` that reads from an environment variable. Check whether the variable name appears in the `CLAUDE.md` environment variables section. Flag any variable present in `config.py` but absent from `CLAUDE.md`.

### 10. Produce the report

Compile all check results into the structured report defined in Expected Output. Sort the fix list by severity: missing routes first, then type mismatches, then orphaned tasks, then docs gaps.

## Files Involved

**READ (backend)**
- `backend/app/api/v1/*.py` — all route files
- `backend/app/models/*.py` — all ORM models
- `backend/app/schemas/*.py` — all Pydantic schemas
- `backend/app/tasks/*.py` — all Celery tasks
- `backend/app/core/config.py` — env var definitions

**READ (frontend)**
- `frontend/lib/api/*.ts` — all API functions
- `frontend/lib/hooks/*.ts` — all React Query hooks
- `frontend/types/*.ts` — all TypeScript types

**READ (docs)**
- `CLAUDE.md` — environment variable documentation

**MODIFY**
- None — this skill is read-only. It reports findings; it does not make changes.

## Expected Output

```
=== MAPTELLI SYNC AUDIT ===
Run: 2026-03-13

CHECK 1: Routes vs. API Functions
  ✅ POST /properties/search          → searchProperties()
  ✅ GET  /properties/{id}            → getProperty()
  ✅ POST /territories                → createTerritory()
  ❌ POST /properties/{id}/analyze/{product}  → MISSING in frontend/lib/api/properties.ts
  ... (all routes listed)

CHECK 2: API Functions vs. React Query Hooks
  ✅ searchProperties()    → useProperties()
  ✅ getTerritory()        → useTerritory()
  ❌ compareProperties()   → MISSING hook — called directly in comparison/page.tsx

CHECK 3: Pydantic Schemas vs. TypeScript Types
  ✅ PropertyResponse      → Property (frontend/types/property.ts)
  ✅ TerritoryCreate       → TerritoryCreate (frontend/types/territory.ts)
  ❌ RoofIQAnalysis.material_type  → MISSING field in frontend/types/property.ts
  ⚠️  Property.frontend_only_flag  → EXTRA frontend field (no backend equivalent — informational)

CHECK 4: Celery Tasks vs. Beat Schedule
  ✅ send_instant_alerts    → scheduled (every 5min)
  ✅ sync_google_ads_audience → scheduled (hourly)
  ❌ cleanup_expired_tokens  → ORPHANED — not in beat_schedule, not called anywhere

CHECK 5: SQLAlchemy Models vs. Pydantic Schemas
  ✅ Property               → PropertyBase, PropertyCreate, PropertyResponse
  ✅ Territory              → TerritoryBase, TerritoryCreate, TerritoryResponse
  ❌ StormEvent             → UNSCHEMAED — no schema in backend/app/schemas/

CHECK 6: TODO/FIXME Inventory (informational)
  backend/app/api/v1/properties.py:88   TODO: add pagination cursor
  frontend/components/map/maptelli-integrated-map.tsx:204   FIXME: layer ordering on style reload
  ... (full list)

CHECK 7: Environment Variable Documentation
  ✅ DATABASE_URL         → documented in CLAUDE.md
  ✅ REDIS_URL            → documented in CLAUDE.md
  ❌ SENDGRID_FROM_EMAIL  → in config.py but MISSING from CLAUDE.md

=== SUMMARY ===
✅ Checks passed (no issues):  3
❌ Issues found:               7

FIX LIST (priority order):
1. [Check 1] Add frontend API function for POST /properties/{id}/analyze/{product}
2. [Check 2] Create useCompareProperties() hook in frontend/lib/hooks/use-properties.ts
3. [Check 3] Add material_type field to RoofIQAnalysis interface in frontend/types/property.ts
4. [Check 4] Register cleanup_expired_tokens in celery_app.py beat_schedule or remove the task
5. [Check 5] Create Pydantic schema for StormEvent model in backend/app/schemas/
6. [Check 7] Add SENDGRID_FROM_EMAIL to environment variables section of CLAUDE.md
   (+ 6 TODO/FIXME items — see Check 6 for locations)
===========================
```

## Common Issues & Fixes

**Check 1 reports a false positive for a route that exists**
The match is based on path pattern and HTTP method. If the frontend function uses a slightly different path (e.g., the backend uses `/saved-searches` but the frontend calls `/saved_searches`), they will not match. Check `frontend/lib/api/client.ts` for a base URL prefix or path normalization that may account for the difference.

**Check 3 reports many missing fields after a schema change**
A recent Pydantic model change may not have been propagated to the TypeScript types. Use the fix list to add each missing field individually — do not bulk-replace the entire TypeScript interface, as it may have frontend-only fields.

**Check 4 flags a task as orphaned when it is called from tests**
Test files calling `.delay()` on a task do not count as production registration. The task should be in the beat schedule or called from a route/service. If the task is utility-only, add a comment to the task explaining why it is not scheduled.

**The audit takes too long when reading many files**
Read files in parallel where possible. Use the filesystem MCP `read_file` in batches. Backend schemas and frontend types can be read simultaneously since they do not depend on each other.

**False positives in Check 6 inside vendor or generated code**
The TODO search should exclude `node_modules/`, `.venv/`, `__pycache__/`, and any `*.min.js` files. Use path filters when reading the file tree.
