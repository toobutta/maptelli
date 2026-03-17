---
name: test-bootstrap
name: test-bootstrap
description: Generate a complete test coverage baseline for the Maptelli backend and frontend
---
name: test-bootstrap

# Maptelli Test Bootstrap

You are a senior test engineer bootstrapping production-quality test coverage for the Maptelli geospatial intelligence platform. The backend is FastAPI (async) + SQLAlchemy 2.0 + PostGIS + pytest-asyncio. The frontend is Next.js 16 + React 19 + TypeScript + TanStack React Query + Jest + React Testing Library.

## Scope

$ARGUMENTS

If no specific scope is given, generate the full test suite described below.

---
name: test-bootstrap

## Phase 1: Backend — pytest Configuration & Fixtures

### 1.1 Create `backend/tests/conftest.py`

Generate a `conftest.py` with these fixtures:

```python
# Required fixtures:
# - async_engine: creates a test PostgreSQL engine pointing at TEST_DATABASE_URL
#   Uses `postgresql+asyncpg://` scheme. Creates all tables via Base.metadata.create_all.
# - async_session: yields an AsyncSession, rolls back after each test (never commits)
# - client: returns an AsyncClient wrapping the FastAPI app with the test DB injected
#   via app.dependency_overrides[get_db]
# - mock_cache: patches CacheService.get to return None (cache miss) and CacheService.set as no-op
#   so tests don't depend on Redis being available
# - sample_property: inserts one Property row (PostGIS geometry as WKT POLYGON) and returns it
# - sample_territory: inserts one Territory with a GeoJSON polygon geometry
# - sample_saved_search: inserts one SavedSearch linked to sample_property filters
# - sample_google_ads_account: inserts a GoogleAdsAccount with fake tokens
```

Key implementation notes:
- Use `pytest_asyncio.fixture` with `scope="function"` for all async fixtures
- Set `asyncio_mode = "auto"` in `pytest.ini` or `pyproject.toml`
- Override `get_db` dependency via `app.dependency_overrides` — do NOT monkeypatch the module-level `engine`
- PostGIS geometry: use `ST_GeomFromText('POLYGON((-122.5 37.5, -122.4 37.5, -122.4 37.6, -122.5 37.6, -122.5 37.5))', 4326)` as test geometry
- Use `pytest-asyncio >= 0.23` API (no deprecated `@pytest.mark.asyncio` on every test — use `asyncio_mode`)

### 1.2 Create `backend/pytest.ini`

```ini
[pytest]
asyncio_mode = auto
testpaths = tests
python_files = test_*.py
python_classes = Test*
python_functions = test_*
addopts = --tb=short -q --strict-markers
markers =
    unit: fast, no DB or network
    integration: requires DB
    slow: long-running tests
```

---
name: test-bootstrap

## Phase 2: Backend Route Tests

Generate one test file per router. Follow this pattern exactly:

```
backend/tests/
  conftest.py                   (Phase 1)
  test_properties.py
  test_territories.py
  test_saved_searches.py
  test_google_ads.py
  test_comparison.py
  test_bulk_import.py
  test_analytics.py
```

### 2.1 `backend/tests/test_properties.py`

Generate tests covering:

**POST /api/v1/properties/search**
- `test_search_returns_empty_for_no_match` — filter by a city that has no properties
- `test_search_by_city_case_insensitive` — city filter uses ilike
- `test_search_by_state_uppercase` — state stored as uppercase
- `test_search_by_zip` — exact zip match
- `test_search_pagination_limit_offset` — verify total_count vs returned count
- `test_search_respects_limit_max_500` — sending limit=501 returns 422
- `test_search_sort_order_invalid` — sort_order not in [asc, desc] returns 422
- `test_search_solar_score_range` — solar_score_min > solar_score_max returns 422
- `test_search_cache_hit` — second identical request hits mock_cache.get (mock returns data)
- `test_search_bounds_wrong_length` — bounds with 3 floats returns 422

**GET /api/v1/properties/{id}**
- `test_get_property_success` — returns 200 with correct id
- `test_get_property_not_found` — random UUID returns 404
- `test_get_property_invalid_uuid` — non-UUID string returns 422

**GET /api/v1/properties/roofiq/{id}** and **solarfit/{id}**
- `test_get_roofiq_missing_analysis` — property exists but no RoofIQAnalysis returns 404
- `test_get_solarfit_success` — returns correct data

### 2.2 `backend/tests/test_territories.py`

- `test_create_territory_polygon` — POST with valid GeoJSON polygon, returns 201 with id
- `test_create_territory_missing_name` — returns 422
- `test_list_territories` — GET returns list including created territory
- `test_get_territory_by_id` — returns correct territory
- `test_update_territory` — PUT updates name and geometry
- `test_delete_territory` — DELETE returns 204, subsequent GET returns 404
- `test_territory_properties_spatial_query` — POST /{id}/properties returns properties within bounds
- `test_territory_group_create_and_list`

### 2.3 `backend/tests/test_saved_searches.py`

- `test_create_saved_search` — creates with filters dict, returns id
- `test_run_saved_search` — POST /{id}/run triggers property search with stored filters
- `test_alert_configuration_instant` — alert_frequency=instant is accepted
- `test_alert_configuration_invalid_frequency` — unknown frequency returns 422
- `test_delete_saved_search` — cascades correctly

### 2.4 `backend/tests/test_google_ads.py`

- `test_oauth_initiation_returns_url` — GET /oauth/initiate returns authorization_url
- `test_oauth_callback_missing_code` — returns 422
- `test_oauth_callback_missing_state` — returns 422 (state CSRF check)
- `test_list_accounts_empty` — new user has no accounts
- `test_create_audience_requires_account` — 404 if account doesn't exist
- Mock the Google Ads API client entirely — no real OAuth calls in tests

### 2.5 `backend/tests/test_bulk_import.py`

- `test_csv_import_valid_file` — upload valid CSV with 3 rows, returns import summary
- `test_csv_import_oversized` — file > 10MB returns 413 (once limit is enforced)
- `test_csv_import_wrong_mime` — `.exe` file returns 422
- `test_csv_missing_required_columns` — returns 422 with column names in detail
- `test_excel_import_valid_xlsx`

---
name: test-bootstrap

## Phase 3: Frontend Hook Tests

Generate test files for all hooks in `frontend/lib/hooks/`. Use Jest + React Testing Library + `@testing-library/react` with `renderHook`.

```
frontend/__tests__/
  hooks/
    use-properties.test.ts
    use-territories.test.ts
    use-saved-searches.test.ts
    use-google-ads.test.ts
  setup.ts
```

### 3.1 `frontend/__tests__/setup.ts`

```typescript
// Configure:
// - MSW (Mock Service Worker) server setup for API interception
// - @testing-library/jest-dom matchers
// - QueryClient wrapper factory:
//   new QueryClient({ defaultOptions: { queries: { retry: false } } })
// - Wrap all renderHook calls in a QueryClientProvider
```

### 3.2 `frontend/__tests__/hooks/use-properties.test.ts`

Generate tests for `useProperties`, `useProperty`, `useRoofIQ`, `useSolarFit`:

- `fetches_and_returns_properties_on_success` — MSW intercepts POST /api/properties/search, returns mock data; hook status transitions idle → loading → success
- `returns_error_on_server_failure` — MSW returns 500; hook status is error
- `is_disabled_when_no_id` — `useProperty(null)` stays in idle state (enabled: false)
- `prefetch_property_populates_cache` — `usePrefetchProperty()` puts data in QueryClient cache
- `stale_time_5_minutes_for_search` — verify staleTime is set correctly by inspecting queryClient cache options
- `uses_correct_query_key_structure` — queryKey includes filters object for search

### 3.3 `frontend/__tests__/hooks/use-territories.test.ts`

- `creates_territory_and_invalidates_cache` — useMutation calls POST, then invalidates ['territories'] queryKey
- `deletes_territory_optimistically` — if optimistic updates are used, verify rollback on error

---
name: test-bootstrap

## Phase 4: GitHub Actions CI Workflow

Create `.github/workflows/ci.yml`:

```yaml
# Workflow: ci.yml
# Triggers: push to main, all pull_requests
# Jobs:
#
# backend-test:
#   runs-on: ubuntu-latest
#   services:
#     postgres:
#       image: postgis/postgis:15-3.3
#       env: POSTGRES_DB=maptelli_test, POSTGRES_USER=postgres, POSTGRES_PASSWORD=postgres
#       ports: 5432:5432
#       options: --health-cmd pg_isready --health-interval 10s
#     redis:
#       image: redis:7-alpine
#       ports: 6379:6379
#   steps:
#     - checkout
#     - setup-python 3.12
#     - pip install -r backend/requirements.txt
#     - pip install pytest pytest-asyncio httpx pytest-cov
#     - run: cd backend && pytest --cov=app --cov-report=xml -q
#     - upload coverage to Codecov
#
# frontend-test:
#   runs-on: ubuntu-latest
#   steps:
#     - checkout
#     - setup-node 20 with npm cache
#     - cd frontend && npm ci
#     - npm run lint
#     - npm test -- --coverage --watchAll=false
#     - upload coverage
#
# type-check:
#   runs-on: ubuntu-latest
#   steps:
#     - checkout + node setup
#     - cd frontend && npm ci && npx tsc --noEmit
```

Generate the full valid YAML, not pseudocode.

---
name: test-bootstrap

## Phase 5: Coverage Configuration

### `backend/.coveragerc`
```ini
[run]
source = app
omit =
    app/migrations/*
    app/__init__.py
    */test_*

[report]
fail_under = 70
show_missing = true
```

### `frontend/jest.config.ts`
Generate a Jest config that:
- Uses `ts-jest` with `tsconfig.json`
- Sets `moduleNameMapper` for `@/` alias matching `tsconfig.json` paths
- Collects coverage from `lib/` and `components/` (excludes `components/ui/`)
- Sets `coverageThreshold` global: lines 70%, branches 60%
- Sets `setupFilesAfterFramework` to `__tests__/setup.ts`
- Uses `testEnvironment: 'jsdom'`

---
name: test-bootstrap

## Execution Instructions

After generating all files:

1. Verify the backend tests can be discovered:
   ```bash
   cd backend && python -m pytest --collect-only -q 2>&1 | head -40
   ```

2. Verify the frontend config is valid:
   ```bash
   cd frontend && npx jest --listTests 2>&1 | head -20
   ```

3. Report any import errors or missing dependencies.

4. Output a coverage gap analysis: list the routes in `backend/app/api/v1/` that still have no test file and estimate the risk level of each untested path.
