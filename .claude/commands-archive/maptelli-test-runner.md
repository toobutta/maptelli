---
name: maptelli-test-runner
description: Run all Maptelli backend and frontend tests, type checks, and linters in parallel with a structured pass/fail report
---

# Maptelli Test Runner

## Purpose
The primary test command for the Maptelli platform. Runs backend pytest (async), mypy, and ruff in parallel with frontend Jest, TypeScript build check, and ESLint. Produces a structured pass/fail report with counts, coverage percentage, and exact file:line references for any failures. Fails loudly — any single failure stops the report from marking the suite as passing.

## Trigger Conditions
- Before committing or merging any code change
- After completing a feature implementation to verify nothing regressed
- When a CI failure needs to be reproduced locally
- When the user asks to run tests, check types, or lint the codebase
- As the final verification step in any multi-step implementation task

## Step-by-Step Execution

### 1. Spawn two parallel subagents — do not run sequentially

Spawn both subagents at the same time. Do not wait for one to finish before starting the other.

**Subagent 1 — Backend (Python)**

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

**Subagent 2 — Frontend (TypeScript/Node)**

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

### 2. Wait for both subagents to complete

Merge all collected output into a single structured report (see Expected Output format).

### 3. Determine overall pass/fail

The suite PASSES only if ALL of the following are true:
- pytest: 0 failures, 0 errors
- mypy: 0 errors
- ruff: 0 errors (warnings are acceptable)
- Jest: 0 failures
- TypeScript build: exits 0
- ESLint: 0 errors (warnings are acceptable)

If any condition is false, the suite FAILS. Do not round up or mark as passing with caveats.

### 4. For any failure, trace to root cause

Do not just report the error. Read the failing file and identify whether the failure is:
- A genuine test regression (logic change broke behavior)
- A type error introduced by a recent change
- A lint rule violation that can be auto-fixed
- A missing import or dependency

If the fix is unambiguous and low-risk (e.g., a lint auto-fix or an obvious import), apply it and re-run the affected check. If the fix requires logic changes, report it clearly without making the change.

### 5. Report results

Print the structured report defined in Expected Output. If the suite failed, end with a prioritized fix list.

## Files Involved

**READ (to interpret failures)**
- Any file referenced in a failing test traceback
- `backend/pytest.ini` or `backend/pyproject.toml` — for pytest configuration
- `frontend/jest.config.*` — for Jest configuration
- `frontend/tsconfig.json` — for TypeScript strict settings
- `frontend/eslint.config.mjs` — for ESLint rules

**MODIFY (only for safe auto-fixes)**
- Files with ruff-auto-fixable lint errors (`ruff check . --fix`)
- Files with ESLint auto-fixable errors (`npm run lint -- --fix`)

## Expected Output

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

## Common Issues & Fixes

**`pytest: command not found` in the backend directory**
The project uses a virtual environment. Activate it first: `source .venv/bin/activate` (Linux/Mac) or check if pytest is installed globally. On Windows with bash, try `python -m pytest` instead of `pytest`.

**`--asyncio-mode=auto` not recognized**
Install `pytest-asyncio`: `pip install pytest-asyncio`. Add `asyncio_mode = "auto"` to `pytest.ini` or `pyproject.toml` under `[tool.pytest.ini_options]` so the flag is not required each run.

**Jest exits with "No tests found"**
The `--passWithNoTests` flag handles this — Jest exits 0 when no test files are present. If tests exist but are not found, check `jest.config.*` for the `testMatch` or `testPathPattern` configuration.

**`npm run test` not defined**
Check `frontend/package.json` for the `"test"` script. If absent, add `"test": "jest"` and ensure `jest` and `@testing-library/react` are in `devDependencies`.

**mypy reports errors in third-party stubs**
Use `--ignore-missing-imports` (already included in the command). For persistent errors in specific packages, add `[[tool.mypy.overrides]]` in `pyproject.toml` with `ignore_errors = true` for those modules.

**TypeScript build fails on unused variables**
The `tsconfig.json` may have `"noUnusedLocals": true`. Prefix intentionally unused variables with `_` or remove them. Do not change the tsconfig to suppress the error — fix the code.

**Coverage threshold failure after adding new files**
New files with no tests drop overall coverage. Either add a smoke test for the new module or add it to the coverage exclude list in `pytest.ini` if it is infrastructure code (migrations, seed scripts).
