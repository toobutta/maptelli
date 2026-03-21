---
name: sync-audit
description: Detect structural drift between Maptelli backend and frontend — routes vs API functions, schemas vs types, Celery tasks vs beat schedule, model coverage, TODO inventory, env var docs
allowed-tools: Read, Glob, Grep, Bash
model: sonnet
---

# Sync Audit — Codebase Drift Detection

## Purpose

Detects structural drift between the Maptelli backend and frontend. Seven automated checks verify that every FastAPI route has a frontend API function, every API function has a React Query hook, every Pydantic schema field is mirrored in TypeScript types, every Celery task is registered in the beat schedule, every SQLAlchemy model has a Pydantic schema, all TODO/FIXME comments are catalogued, and all environment variables in `config.py` are documented in CLAUDE.md. Produces a structured report with actionable fix items.

**This is a read-only skill. It reports findings; it does not make changes.**

## Trigger Conditions

- After adding a new backend route or Pydantic schema
- After adding a new frontend API function or type
- After a merge that touched both backend and frontend files
- Before a release to confirm nothing was left half-implemented
- When a frontend feature is returning 404s that suggest a missing API function
- When a new Celery task was added but may not have been registered
- After every `/feature-ship` completion

## Classification

For each item found, classify it as:

- `[PASS]` — covered and aligned
- `[FAIL]` — missing or misaligned (requires action)
- `[WARN]` — present but suspicious (review recommended)

---

## Files Involved

### READ (backend)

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

### READ (frontend)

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

### READ (docs)

- `CLAUDE.md` — environment variable documentation

### MODIFY

- None — this skill is read-only.

---

## Step-by-Step Execution

### Step 1 — Read all backend source files

Read every file listed under "READ (backend)" above to build the backend inventory of routes, models, schemas, tasks, and config.

### Step 2 — Read all frontend source files

Read every file listed under "READ (frontend)" and "READ (docs)" above to build the frontend inventory of API functions, hooks, types, and documented env vars.

Read backend and frontend files in parallel where possible — they do not depend on each other.

---

### Step 3 — CHECK 1: Routes vs. Frontend API Functions

For each `@router.get`, `@router.post`, `@router.put`, `@router.delete` decorator found in the backend API files, verify there is a corresponding exported function in the matching `frontend/lib/api/*.ts` file.

**Matching rule:** The HTTP method and path segment pattern must align. Example:
- `POST /api/v1/properties/search` -> `searchProperties()` in `frontend/lib/api/properties.ts`
- `GET /api/v1/territories/{id}` -> `getTerritory(id)` in `frontend/lib/api/territories.ts`

Mark as `[FAIL]` if no function covers that endpoint. Mark as `[PASS]` if the function exists regardless of parameter naming conventions.

**Fallback route enumeration** — If the Python app cannot be imported without a running DB, use grep-based fallback:

```bash
grep -rn "@router\.\(get\|post\|put\|patch\|delete\)" backend/app/api/v1/ \
  --include="*.py" | grep -v "^Binary"
```

**Known expected pairs:**

| Backend route | Frontend function |
|---|---|
| `POST /api/v1/properties/search` | `searchProperties()` in `properties.ts` |
| `GET /api/v1/properties/{id}` | `getProperty()` in `properties.ts` |
| `GET /api/v1/properties/roofiq/{id}` | available via `properties.ts` |
| `GET /api/v1/properties/solarfit/{id}` | available via `properties.ts` |
| `GET /api/v1/territories` | `getTerritories()` in `territories.ts` |
| `POST /api/v1/territories/{id}/properties` | available via `territories.ts` |
| `GET /api/v1/saved-searches` | available via `saved-searches.ts` |
| `POST /api/v1/saved-searches/{id}/run` | available via `saved-searches.ts` |
| `GET /api/v1/google-ads/accounts` | available via `google-ads.ts` |

---

### Step 4 — CHECK 2: API Functions vs. React Query Hooks

For each exported function in `frontend/lib/api/*.ts`, verify there is a `useQuery`, `useMutation`, or `useInfiniteQuery` call in a `frontend/lib/hooks/*.ts` file that calls it.

Extract hook query keys and URL patterns for cross-referencing:

```bash
grep -n "queryKey\|url\|/api/v1" frontend/lib/hooks/*.ts
```

Mark as `[FAIL]` if the API function has no corresponding hook. Direct usage from a component is acceptable for mutations triggered by user action, but queries should always be behind a hook.

**Known expected pairs:**

| Frontend API function | React Query hook |
|---|---|
| `searchProperties()` | `useProperties` in `use-properties.ts` |
| `getProperty()` | `useProperty` in `use-properties.ts` |
| `getRoofIQ()` | `useRoofIQ` in `use-properties.ts` |
| `getSolarFit()` | `useSolarFit` in `use-properties.ts` |
| `getTerritories()` | `useTerritories` in `use-territories.ts` |
| `getTerritoryProperties()` | `useTerritoryProperties` in `use-territories.ts` |
| `getSavedSearches()` | `useSavedSearches` in `use-saved-searches.ts` |
| `runSavedSearch()` | `useRunSavedSearch` in `use-saved-searches.ts` |
| `getGoogleAdsAccounts()` | `useGoogleAdsAccounts` in `use-google-ads.ts` |

---

### Step 5 — CHECK 3: Pydantic Schema Fields vs. TypeScript Types

For each Pydantic model class in `backend/app/schemas/*.py`, compare its fields against the corresponding TypeScript interface in `frontend/types/*.ts`.

**Field-level checks:**

- **Required vs. optional:** Python `Optional[X]` / `X | None` -> TypeScript `?: X` or `X | null`
- **Type mapping:** `str` -> `string`, `int`/`float` -> `number`, `bool` -> `boolean`, `datetime` -> `string` (ISO), `dict` -> `Record<string, unknown>` or a named interface
- **Missing fields:** A Pydantic field with no TypeScript equivalent -> `[FAIL]`
- **Extra fields:** A TypeScript field with no Pydantic equivalent -> `[WARN]` (may be frontend-only, flag but do not mark as error)

---

### Step 6 — CHECK 4: Celery Tasks vs. Beat Schedule

For each `@celery_app.task` or `@shared_task` decorated function in `backend/app/tasks/`, verify one of:
- It is listed in the `beat_schedule` dict in `backend/app/tasks/celery_app.py`, OR
- It is called explicitly (e.g., `.delay()` or `.apply_async()`) from another task or route

**Classification:**

Mark `[FAIL]` for:
- Alert tasks missing from beat schedule
- `audience_auto_sync` missing from beat schedule
- `cleanup_expired_alerts` missing from beat schedule

Mark `[WARN]` for:
- Any task in the beat schedule with an interval shorter than 1 minute (likely a testing artifact)
- Any task imported in `celery_app.py` that is never called from an API route or beat schedule

Tasks that exist but are neither scheduled nor explicitly called are flagged as `ORPHANED`.

**Expected beat schedule entries** (from CLAUDE.md):
- Instant alerts: every 5 minutes
- Daily alerts: daily
- Weekly alerts: weekly
- Monthly alerts: monthly
- Audience auto-sync: hourly
- Alert cleanup: daily at 2 AM

---

### Step 7 — CHECK 5: SQLAlchemy Models vs. Pydantic Schemas

For each SQLAlchemy model class in `backend/app/models/*.py`, verify a Pydantic schema class exists in `backend/app/schemas/*.py` that covers the same domain entity.

**Minimum coverage:** At least one of `Create`, `Update`, `Response`, or `Base` schema variant must exist per model. Models with no schema at all are flagged as `UNSCHEMAED`.

**Additional checks:**
- Is there a corresponding `Create` or `Request` schema? (`[FAIL]` if missing and the model has a POST endpoint)
- Is there a corresponding `Response` or `Read` schema? (`[FAIL]` if missing and the model has a GET endpoint)
- Are all non-nullable, non-default columns present in the Create schema? (`[WARN]` if a column appears in the model but not in any schema)

**Check for orphaned schemas** (schemas with no corresponding model):

```bash
# Extract schema names and model names, then diff
grep -rn "^class " backend/app/schemas/ --include="*.py" | awk '{print $2}' | sort > /tmp/schemas.txt
grep -rn "^class " backend/app/models/ --include="*.py" | awk '{print $2}' | sort > /tmp/models.txt
```

---

### Step 8 — CHECK 6: TODO/FIXME Inventory

Search all files under `backend/` and `frontend/` (excluding `node_modules/`, `.venv/`, `__pycache__/`, `.next/`, and `*.min.js`) for the patterns: `TODO`, `FIXME`, `HACK`, `XXX`, `NOSONAR`.

Catalogue each match with file path and line number.

**Classification:**
- `[FAIL]` — in a production code path (route handler, service, component, hook)
- `[WARN]` — in a test file (acceptable, but worth reviewing)

This check is informational. Do not mark these as overall failures.

---

### Step 9 — CHECK 7: Environment Variable Documentation

Extract every `Field(...)` or attribute assignment in `backend/app/core/config.py` that reads from an environment variable. Check whether the variable name appears in the `CLAUDE.md` environment variables section. Flag any variable present in `config.py` but absent from `CLAUDE.md`.

---

### Step 9b — CHECK 8: Skill File Integrity

Verify all 12 project skills exist under `.claude/skills/`:

```bash
ls .claude/skills/
```

Expected directories (one per skill): `ai-pipeline`, `auth`, `data-ingest`, `feature-ship`, `google-ads`, `infra`, `map-layers`, `performance`, `property-ui`, `security`, `sync-audit`, `test-suite`.

For each directory, verify a `SKILL.md` file exists inside it. Missing skill files are flagged as `[FAIL]`.

Also check that each `SKILL.md` has a valid `name:` in its frontmatter matching the directory name.

---

### Step 10 — Produce the Report

Compile all check results into the structured report format below. Sort the fix list by severity: missing routes first, then type mismatches, then orphaned tasks, then docs gaps.

---

## Expected Output

```
=== MAPTELLI SYNC AUDIT ===
Run: <date>

CHECK 1: Routes vs. API Functions
  [PASS] POST /properties/search          -> searchProperties()
  [PASS] GET  /properties/{id}            -> getProperty()
  [PASS] POST /territories                -> createTerritory()
  [FAIL] POST /properties/{id}/analyze/{product}  -> MISSING in frontend/lib/api/properties.ts
  ... (all routes listed)

CHECK 2: API Functions vs. React Query Hooks
  [PASS] searchProperties()    -> useProperties()
  [PASS] getTerritory()        -> useTerritory()
  [FAIL] compareProperties()   -> MISSING hook — called directly in comparison/page.tsx
  ... (all API functions listed)

CHECK 3: Pydantic Schemas vs. TypeScript Types
  [PASS] PropertyResponse      -> Property (frontend/types/property.ts)
  [PASS] TerritoryCreate       -> TerritoryCreate (frontend/types/territory.ts)
  [FAIL] RoofIQAnalysis.material_type  -> MISSING field in frontend/types/property.ts
  [WARN] Property.frontend_only_flag   -> EXTRA frontend field (no backend equivalent — informational)
  ... (all schema/type pairs listed)

CHECK 4: Celery Tasks vs. Beat Schedule
  [PASS] send_instant_alerts    -> scheduled (every 5min)
  [PASS] sync_google_ads_audience -> scheduled (hourly)
  [FAIL] cleanup_expired_tokens  -> ORPHANED — not in beat_schedule, not called anywhere
  ... (all tasks listed)

CHECK 5: SQLAlchemy Models vs. Pydantic Schemas
  [PASS] Property               -> PropertyBase, PropertyCreate, PropertyResponse
  [PASS] Territory              -> TerritoryBase, TerritoryCreate, TerritoryResponse
  [FAIL] StormEvent             -> UNSCHEMAED — no schema in backend/app/schemas/
  [WARN] Territory.group_id column not present in TerritoryCreate schema
  ... (all models listed)

CHECK 6: TODO/FIXME Inventory (informational)
  [FAIL] backend/app/api/v1/properties.py:88   TODO: add pagination cursor
  [FAIL] backend/app/api/v1/google_ads.py:47   TODO: implement token refresh
  [WARN] backend/tests/test_properties.py:112  FIXME: flaky with concurrent requests
  [FAIL] frontend/components/map/maptelli-integrated-map.tsx:204   FIXME: layer ordering on style reload
  ... (full list)

CHECK 7: Environment Variable Documentation
  [PASS] DATABASE_URL         -> documented in CLAUDE.md
  [PASS] REDIS_URL            -> documented in CLAUDE.md
  [FAIL] SENDGRID_FROM_EMAIL  -> in config.py but MISSING from CLAUDE.md
  ... (all env vars listed)

=== SUMMARY ===
PASS: <n> items confirmed aligned
FAIL: <n> items requiring immediate action
WARN: <n> items requiring review

FIX LIST (priority order):
1. [Check 1] Add frontend API function for POST /properties/{id}/analyze/{product}
2. [Check 2] Create useCompareProperties() hook in frontend/lib/hooks/use-properties.ts
3. [Check 3] Add material_type field to RoofIQAnalysis interface in frontend/types/property.ts
4. [Check 4] Register cleanup_expired_tokens in celery_app.py beat_schedule or remove the task
5. [Check 5] Create Pydantic schema for StormEvent model in backend/app/schemas/
6. [Check 7] Add SENDGRID_FROM_EMAIL to environment variables section of CLAUDE.md
   (+ <n> TODO/FIXME items — see Check 6 for locations)
===========================
```

---

## Common Issues and Fixes

### Check 1 reports a false positive for a route that exists

The match is based on path pattern and HTTP method. If the frontend function uses a slightly different path (e.g., the backend uses `/saved-searches` but the frontend calls `/saved_searches`), they will not match. Check `frontend/lib/api/client.ts` for a base URL prefix or path normalization that may account for the difference.

### Check 3 reports many missing fields after a schema change

A recent Pydantic model change may not have been propagated to the TypeScript types. Use the fix list to add each missing field individually — do not bulk-replace the entire TypeScript interface, as it may have frontend-only fields.

### Check 4 flags a task as orphaned when it is called from tests

Test files calling `.delay()` on a task do not count as production registration. The task should be in the beat schedule or called from a route/service. If the task is utility-only, add a comment to the task explaining why it is not scheduled.

### The audit takes too long when reading many files

Read files in parallel where possible. Backend schemas and frontend types can be read simultaneously since they do not depend on each other.

### False positives in Check 6 inside vendor or generated code

The TODO search excludes `node_modules/`, `.venv/`, `__pycache__/`, `.next/`, and `*.min.js` files. If false positives persist, verify the path filters are applied.

### Python import fails during route enumeration

If the app cannot be imported without a running database, fall back to grep-based route extraction. Do not abort the audit.

---

## Rules

- Do not modify any files during this skill — this is a read-only audit.
- Do not dismiss a `[FAIL]` as acceptable without explicitly noting why.
- If the Python import fails (no running DB), use grep-based fallbacks — do not abort the audit.
- Run this before every release branch cut and after every `/feature-ship` completion.
