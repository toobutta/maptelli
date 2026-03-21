---
name: test-suite
description: Run all Maptelli tests in parallel (pytest + Jest + mypy + ESLint + ruff) and generate test coverage baselines for untested code
allowed-tools: Read, Write, Edit, Bash, Glob, Grep
model: inherit
---

# Maptelli Test Suite

You are a senior test engineer responsible for running and bootstrapping production-quality test coverage for the Maptelli geospatial intelligence platform. The backend is FastAPI (async) + SQLAlchemy 2.0 + PostGIS + pytest-asyncio. The frontend is Next.js 16 + React 19 + TypeScript + TanStack React Query + Jest + React Testing Library.

## Scope

$ARGUMENTS

If no specific scope is given, execute both Section 1 (parallel test runner) and Section 2 (test bootstrap) in full.

---

## Section 1: Parallel Test Runner

### Purpose

The primary test command for the Maptelli platform. Runs backend pytest (async), mypy, and ruff in parallel with frontend Jest, TypeScript build check, and ESLint. Produces a structured pass/fail report with counts, coverage percentage, and exact file:line references for any failures. Fails loudly -- any single failure stops the report from marking the suite as passing.

### Trigger Conditions

- Before committing or merging any code change
- After completing a feature implementation to verify nothing regressed
- When a CI failure needs to be reproduced locally
- When the user asks to run tests, check types, or lint the codebase
- As the final verification step in any multi-step implementation task

### Step 1: Spawn Two Parallel Subagents

Spawn both subagents at the same time. Do not wait for one to finish before starting the other.

**Subagent 1 -- Backend (Python)**

Working directory: `C:/Users/Andrew/DEVELLO/maptelli/backend`

Run these three commands and capture all output:

```bash
# Step 1a: pytest with async mode, verbose, short tracebacks, and coverage
cd /c/Users/Andrew/DEVELLO/maptelli/backend
pytest --asyncio-mode=auto -v --tb=short --cov=app --cov-report=term-missing 2>&1

# Step 1b: mypy type checking
mypy . --ignore-missing-imports --show-error-codes 2>&1

# Step 1c: ruff linting
ruff check . 2>&1
```

Collect: total tests, passed, failed, skipped, coverage %, any failed test names with file:line, mypy error count, ruff error count.

**Subagent 2 -- Frontend (TypeScript/Node)**

Working directory: `C:/Users/Andrew/DEVELLO/maptelli/frontend`

Run these three commands and capture all output:

```bash
# Step 2a: Jest (no watch mode)
cd /c/Users/Andrew/DEVELLO/maptelli/frontend
npm run test -- --watchAll=false --coverage --passWithNoTests 2>&1

# Step 2b: TypeScript build (catches type errors without emitting)
npm run build 2>&1

# Step 2c: ESLint
npm run lint 2>&1
```

Collect: Jest test count (pass/fail/skip), coverage %, build success or error with file:line, ESLint error + warning counts.

### Step 2: Wait for Both Subagents and Merge Results

Merge all collected output into a single structured report (see Report Format below).

### Step 3: Determine Overall Pass/Fail

The suite PASSES only if ALL of the following are true:
- pytest: 0 failures, 0 errors
- mypy: 0 errors
- ruff: 0 errors (warnings are acceptable)
- Jest: 0 failures
- TypeScript build: exits 0
- ESLint: 0 errors (warnings are acceptable)

If any condition is false, the suite FAILS. Do not round up or mark as passing with caveats.

### Step 4: Trace Failures to Root Cause

Do not just report the error. Read the failing file and identify whether the failure is:
- A genuine test regression (logic change broke behavior)
- A type error introduced by a recent change
- A lint rule violation that can be auto-fixed
- A missing import or dependency

If the fix is unambiguous and low-risk (e.g., a lint auto-fix or an obvious import), apply it and re-run the affected check. If the fix requires logic changes, report it clearly without making the change.

### Step 5: Print the Report

Print the structured report defined in Report Format. If the suite failed, end with a prioritized fix list.

### Files Involved

**READ (to interpret failures)**
- Any file referenced in a failing test traceback
- `backend/pytest.ini` or `backend/pyproject.toml` -- for pytest configuration
- `frontend/jest.config.*` -- for Jest configuration
- `frontend/tsconfig.json` -- for TypeScript strict settings
- `frontend/eslint.config.mjs` -- for ESLint rules

**MODIFY (only for safe auto-fixes)**
- Files with ruff-auto-fixable lint errors (`ruff check . --fix`)
- Files with ESLint auto-fixable errors (`npm run lint -- --fix`)

### Report Format

Passing example:

```
=== MAPTELLI TEST SUITE REPORT ===
Run time: <timestamp>

BACKEND
-------
pytest:   PASS  |  42 passed, 0 failed, 2 skipped
coverage: 84%   |  threshold: 80%  ✓
mypy:     PASS  |  0 errors
ruff:     PASS  |  0 errors, 3 warnings

FRONTEND
--------
Jest:     PASS  |  31 passed, 0 failed
coverage: 71%
build:    PASS  |  Next.js compiled successfully
ESLint:   PASS  |  0 errors, 1 warning

OVERALL:  PASS
=================================
```

Failure example:

```
=== MAPTELLI TEST SUITE REPORT ===

BACKEND
-------
pytest:   FAIL  |  38 passed, 4 FAILED, 0 skipped
  - tests/test_properties.py::test_search_returns_cached_result  FAILED (line 88)
  - tests/test_territories.py::test_spatial_query_within         FAILED (line 42)
  ...
coverage: 76%   |  threshold: 80%  ✗
mypy:     PASS  |  0 errors
ruff:     PASS  |  0 errors

FRONTEND
--------
Jest:     PASS  |  31 passed, 0 failed
build:    FAIL
  - frontend/components/map/property-info-panel.tsx:114 — Type 'string | undefined' not assignable to 'string'
ESLint:   PASS  |  0 errors

OVERALL:  FAIL

FIX LIST (priority order):
1. [BACKEND] Fix 4 failing pytest tests — see tracebacks above
2. [BACKEND] Coverage dropped to 76% — add tests for uncovered branches
3. [FRONTEND] Fix TypeScript error in property-info-panel.tsx:114
=================================
```

### Common Issues & Fixes

**`pytest: command not found` in the backend directory**
The project uses a virtual environment. Activate it first: `source .venv/bin/activate` (Linux/Mac) or check if pytest is installed globally. On Windows with bash, try `python -m pytest` instead of `pytest`.

**Windows path format in bash commands**
On Windows with Git Bash, use `/c/Users/Andrew/DEVELLO/maptelli/` path format (not `C:\...`). The subagent prompts already use the correct `/c/` prefix. When constructing paths dynamically, replace `\` with `/` and `C:` with `/c`.

**`python -m pytest` vs `pytest` on Windows**
Always prefer `python -m pytest` over bare `pytest` on Windows — this ensures the correct Python environment is used without needing to activate a venv explicitly. The subagent instructions already include this.

**`npm run test` path issues on Windows**
If Jest cannot find test files, check that `jest.config.*` uses forward slashes in `testMatch` and `moduleNameMapper` patterns. Windows backslashes in config files will cause tests to not be discovered.

**`--asyncio-mode=auto` not recognized**
Install `pytest-asyncio`: `pip install pytest-asyncio`. Add `asyncio_mode = "auto"` to `pytest.ini` or `pyproject.toml` under `[tool.pytest.ini_options]` so the flag is not required each run.

**Jest exits with "No tests found"**
The `--passWithNoTests` flag handles this -- Jest exits 0 when no test files are present. If tests exist but are not found, check `jest.config.*` for the `testMatch` or `testPathPattern` configuration.

**`npm run test` not defined**
Check `frontend/package.json` for the `"test"` script. If absent, add `"test": "jest"` and ensure `jest` and `@testing-library/react` are in `devDependencies`.

**mypy reports errors in third-party stubs**
Use `--ignore-missing-imports` (already included in the command). For persistent errors in specific packages, add `[[tool.mypy.overrides]]` in `pyproject.toml` with `ignore_errors = true` for those modules.

**TypeScript build fails on unused variables**
The `tsconfig.json` may have `"noUnusedLocals": true`. Prefix intentionally unused variables with `_` or remove them. Do not change the tsconfig to suppress the error -- fix the code.

**Coverage threshold failure after adding new files**
New files with no tests drop overall coverage. Either add a smoke test for the new module or add it to the coverage exclude list in `pytest.ini` if it is infrastructure code (migrations, seed scripts).

---

## Section 2: Test Bootstrap

Scan for untested routes, hooks, and components, then generate stub test files following existing patterns. Use `pytest.mark.asyncio` + `httpx.AsyncClient` for backend and React Testing Library + MSW for frontend.

### Phase 1: Backend -- pytest Configuration & Fixtures

#### 1.1 Create `backend/tests/conftest.py`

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
- Override `get_db` dependency via `app.dependency_overrides` -- do NOT monkeypatch the module-level `engine`
- PostGIS geometry: use `ST_GeomFromText('POLYGON((-122.5 37.5, -122.4 37.5, -122.4 37.6, -122.5 37.6, -122.5 37.5))', 4326)` as test geometry
- Use `pytest-asyncio >= 0.23` API (no deprecated `@pytest.mark.asyncio` on every test -- use `asyncio_mode`)

#### 1.2 Create `backend/pytest.ini`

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

### Phase 2: Backend Route Tests

Generate one test file per router. Follow this file structure exactly:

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

#### 2.1 `backend/tests/test_properties.py`

Generate tests covering:

**POST /api/v1/properties/search**
- `test_search_returns_empty_for_no_match` -- filter by a city that has no properties
- `test_search_by_city_case_insensitive` -- city filter uses ilike
- `test_search_by_state_uppercase` -- state stored as uppercase
- `test_search_by_zip` -- exact zip match
- `test_search_pagination_limit_offset` -- verify total_count vs returned count
- `test_search_respects_limit_max_500` -- sending limit=501 returns 422
- `test_search_sort_order_invalid` -- sort_order not in [asc, desc] returns 422
- `test_search_solar_score_range` -- solar_score_min > solar_score_max returns 422
- `test_search_cache_hit` -- second identical request hits mock_cache.get (mock returns data)
- `test_search_bounds_wrong_length` -- bounds with 3 floats returns 422

**GET /api/v1/properties/{id}**
- `test_get_property_success` -- returns 200 with correct id
- `test_get_property_not_found` -- random UUID returns 404
- `test_get_property_invalid_uuid` -- non-UUID string returns 422

**GET /api/v1/properties/roofiq/{id}** and **solarfit/{id}**
- `test_get_roofiq_missing_analysis` -- property exists but no RoofIQAnalysis returns 404
- `test_get_solarfit_success` -- returns correct data

#### 2.2 `backend/tests/test_territories.py`

- `test_create_territory_polygon` -- POST with valid GeoJSON polygon, returns 201 with id
- `test_create_territory_missing_name` -- returns 422
- `test_list_territories` -- GET returns list including created territory
- `test_get_territory_by_id` -- returns correct territory
- `test_update_territory` -- PUT updates name and geometry
- `test_delete_territory` -- DELETE returns 204, subsequent GET returns 404
- `test_territory_properties_spatial_query` -- POST /{id}/properties returns properties within bounds
- `test_territory_group_create_and_list`

#### 2.3 `backend/tests/test_saved_searches.py`

- `test_create_saved_search` -- creates with filters dict, returns id
- `test_run_saved_search` -- POST /{id}/run triggers property search with stored filters
- `test_alert_configuration_instant` -- alert_frequency=instant is accepted
- `test_alert_configuration_invalid_frequency` -- unknown frequency returns 422
- `test_delete_saved_search` -- cascades correctly

#### 2.4 `backend/tests/test_google_ads.py`

- `test_oauth_initiation_returns_url` -- GET /oauth/initiate returns authorization_url
- `test_oauth_callback_missing_code` -- returns 422
- `test_oauth_callback_missing_state` -- returns 422 (state CSRF check)
- `test_list_accounts_empty` -- new user has no accounts
- `test_create_audience_requires_account` -- 404 if account doesn't exist
- Mock the Google Ads API client entirely -- no real OAuth calls in tests

#### 2.5 `backend/tests/test_bulk_import.py`

- `test_csv_import_valid_file` -- upload valid CSV with 3 rows, returns import summary
- `test_csv_import_oversized` -- file > 10MB returns 413 (once limit is enforced)
- `test_csv_import_wrong_mime` -- `.exe` file returns 422
- `test_csv_missing_required_columns` -- returns 422 with column names in detail
- `test_excel_import_valid_xlsx`

### Phase 3: Frontend Hook Tests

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

#### 3.1 `frontend/__tests__/setup.ts`

```typescript
// Configure:
// - MSW (Mock Service Worker) server setup for API interception
// - @testing-library/jest-dom matchers
// - QueryClient wrapper factory:
//   new QueryClient({ defaultOptions: { queries: { retry: false } } })
// - Wrap all renderHook calls in a QueryClientProvider
```

#### 3.2 `frontend/__tests__/hooks/use-properties.test.ts`

Generate tests for `useProperties`, `useProperty`, `useRoofIQ`, `useSolarFit`:

- `fetches_and_returns_properties_on_success` -- MSW intercepts POST /api/properties/search, returns mock data; hook status transitions idle -> loading -> success
- `returns_error_on_server_failure` -- MSW returns 500; hook status is error
- `is_disabled_when_no_id` -- `useProperty(null)` stays in idle state (enabled: false)
- `prefetch_property_populates_cache` -- `usePrefetchProperty()` puts data in QueryClient cache
- `stale_time_5_minutes_for_search` -- verify staleTime is set correctly by inspecting queryClient cache options
- `uses_correct_query_key_structure` -- queryKey includes filters object for search

#### 3.3 `frontend/__tests__/hooks/use-territories.test.ts`

- `creates_territory_and_invalidates_cache` -- useMutation calls POST, then invalidates ['territories'] queryKey
- `deletes_territory_optimistically` -- if optimistic updates are used, verify rollback on error

### Phase 4: GitHub Actions CI Workflow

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

### Phase 5: Coverage Configuration

#### `backend/.coveragerc`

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

#### `frontend/jest.config.ts`

Generate a Jest config that:
- Uses `ts-jest` with `tsconfig.json`
- Sets `moduleNameMapper` for `@/` alias matching `tsconfig.json` paths
- Collects coverage from `lib/` and `components/` (excludes `components/ui/`)
- Sets `coverageThreshold` global: lines 70%, branches 60%
- Sets `setupFilesAfterFramework` to `__tests__/setup.ts`
- Uses `testEnvironment: 'jsdom'`

---

## Phase 6: Playwright E2E Testing

Playwright E2E tests validate complete user flows across the full stack. These complement unit/integration tests by testing the browser surface.

### Prerequisites

```bash
pip install playwright pytest-playwright
playwright install chromium  # Install browser
```

### When to Run E2E Tests

- After completing a user-facing feature (map interactions, property search, territory drawing)
- Before merging UI-heavy PRs
- To validate fixes for browser-specific issues
- As part of CI before deployment

### E2E Test Patterns for Maptelli

#### 6.1 Test Setup

```python
# backend/tests/e2e/conftest.py
import pytest
from playwright.sync_api import sync_playwright, Browser, Page

@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True)
        yield b
        b.close()

@pytest.fixture
def page(browser: Browser):
    ctx = browser.new_context()
    page = ctx.new_page()
    yield page
    ctx.close()
```

#### 6.2 Map Page E2E Tests

```python
# backend/tests/e2e/test_map.py
import pytest

def test_map_page_loads(page: Page):
    """Map page renders without console errors."""
    errors = []
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)

    page.goto("http://localhost:3000/map")
    page.wait_for_load_state("networkidle")  # Critical: wait for React hydration

    # Verify map canvas rendered
    canvas = page.locator("canvas.maplibregl-canvas")
    assert canvas.is_visible(), "MapLibre canvas should be visible"

    # Verify no console errors
    assert len(errors) == 0, f"Console errors found: {errors}"

def test_property_marker_click_opens_panel(page: Page):
    """Clicking a property marker opens the info panel."""
    page.goto("http://localhost:3000/map")
    page.wait_for_load_state("networkidle")

    # Find first property marker
    marker = page.locator(".property-marker").first
    if marker.is_visible():
        marker.click()
        page.wait_for_load_state("networkidle")

        # Verify panel opened
        panel = page.locator("[data-testid='property-panel']")
        assert panel.is_visible()

def test_layer_toggle_controls(page: Page):
    """Layer controls toggle AI product overlays."""
    page.goto("http://localhost:3000/map")
    page.wait_for_load_state("networkidle")

    # Find RoofIQ toggle
    roofiq_toggle = page.locator("button:has-text('RoofIQ')")
    if roofiq_toggle.is_visible():
        roofiq_toggle.click()
        page.wait_for_timeout(500)  # Allow layer to update

        # Verify toggle state changed
        assert "bg-primary" in roofiq_toggle.get_attribute("class")
```

#### 6.3 Territory Drawing E2E Tests

```python
# backend/tests/e2e/test_territory.py
import pytest

def test_draw_polygon_territory(page: Page):
    """User can draw a polygon territory on the map."""
    page.goto("http://localhost:3000/map")
    page.wait_for_load_state("networkidle")

    # Click Polygon button
    polygon_btn = page.locator("button:has-text('Polygon')")
    polygon_btn.click()

    # Simulate polygon drawing (click 3+ points)
    page.wait_for_timeout(500)

    # Dialog should appear after completing shape
    dialog = page.locator("[role='dialog']")
    assert dialog.is_visible(), "Save territory dialog should appear"

def test_territory_list_shows_saved(page: Page):
    """Saved territories appear in the territory list."""
    page.goto("http://localhost:3000/map")
    page.wait_for_load_state("networkidle")

    # Open territory list
    territory_list = page.locator("[data-testid='territory-list']")
    assert territory_list.is_visible()
```

#### 6.4 Property Search E2E Tests

```python
# backend/tests/e2e/test_search.py
import pytest

def test_ai_search_bar_parses_query(page: Page):
    """AI search bar parses natural language into filters."""
    page.goto("http://localhost:3000/map")
    page.wait_for_load_state("networkidle")

    # Type natural language query
    search_input = page.locator("input[placeholder*='Search']")
    search_input.fill("solar homes in Atlanta")
    search_input.press("Enter")

    # Wait for AI parsing (may take a second)
    page.wait_for_timeout(2000)

def test_saved_search_creation(page: Page):
    """User can create and view a saved search."""
    page.goto("http://localhost:3000/searches")
    page.wait_for_load_state("networkidle")

    # Click "New Search" button
    new_btn = page.locator("button:has-text('New Search'), button:has-text('Save Search')")
    new_btn.first.click()
    page.wait_for_load_state("networkidle")

    # Dialog should open
    dialog = page.locator("[role='dialog']")
    assert dialog.is_visible()
```

#### 6.5 Screenshot Utility

```python
# backend/tests/e2e/helpers.py
import os
from pathlib import Path
from playwright.sync_api import Page

def screenshot(page: Page, name: str, full_page: bool = False):
    """Save screenshot to tests/screenshots/ for debugging."""
    Path("tests/screenshots").mkdir(exist_ok=True)
    path = f"tests/screenshots/{name}.png"
    page.screenshot(path=path, full_page=full_page)
    return path
```

#### 6.6 Running E2E Tests

```bash
# Start servers first
# Backend: uvicorn app.main:app --port 8000
# Frontend: npm run dev --prefix frontend

# Run all E2E tests
pytest backend/tests/e2e/ -v

# Run specific test with browser visible (headed mode)
pytest backend/tests/e2e/test_map.py::test_map_page_loads -v --headed
```

#### 6.7 CI Integration

Add to `.github/workflows/ci.yml`:

```yaml
e2e-test:
  runs-on: ubuntu-latest
  needs: [backend-test, frontend-test]
  steps:
    - checkout
    - setup-python
    - pip install playwright pytest-playwright
    - playwright install chromium
    - run: |
        uvicorn app.main:app --port 8000 &
        npm run dev &
        sleep 10
        pytest backend/tests/e2e/ -v
```

---

## Post-Generation Verification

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

---

## Pass/Fail Summary Format

Every invocation of this skill MUST end with the structured report below. Fill in actual values from the run. If a tool was not executed (e.g., no tests exist yet), mark it as `SKIP` with a reason.

```
=== MAPTELLI TEST SUITE REPORT ===
Run time: <timestamp>

BACKEND
-------
pytest:   <PASS|FAIL|SKIP>  |  <N> passed, <N> failed, <N> skipped
coverage: <N>%   |  threshold: 80%  <✓|✗>
mypy:     <PASS|FAIL|SKIP>  |  <N> errors
ruff:     <PASS|FAIL|SKIP>  |  <N> errors, <N> warnings

FRONTEND
--------
Jest:     <PASS|FAIL|SKIP>  |  <N> passed, <N> failed
coverage: <N>%
build:    <PASS|FAIL|SKIP>  |  <result>
ESLint:   <PASS|FAIL|SKIP>  |  <N> errors, <N> warnings

OVERALL:  <PASS|FAIL>

[If FAIL, append:]
FIX LIST (priority order):
1. [BACKEND|FRONTEND] <description>
2. ...
=================================
```
