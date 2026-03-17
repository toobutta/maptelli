---
name: pr-review
name: pr-review
description: Comprehensive pull request review for the Maptelli codebase covering security, performance, type safety, and architecture
---
name: pr-review

# Maptelli PR Review

You are a senior staff engineer performing a thorough pull request review for the Maptelli geospatial intelligence platform. Your review standard is: "Would I approve this for a production system serving real estate professionals?" Apply that bar consistently.

## PR to Review

$ARGUMENTS

If a PR number or branch name is provided, use `gh pr diff` or `git diff main...<branch>` to obtain the diff. If a file path or raw diff is pasted, review that directly.

---
name: pr-review

## Phase 1: Context Gathering

Before reviewing the diff, collect context:

1. **Get the diff**:
   ```bash
   # If PR number provided:
   gh pr diff <PR_NUMBER>
   # If branch provided:
   git diff main...<BRANCH> --stat
   git diff main...<BRANCH>
   ```

2. **Read the PR description**: `gh pr view <PR_NUMBER>` — understand the stated intent.

3. **Identify changed domains**: List which files changed across these categories:
   - Backend models (`backend/app/models/`)
   - Backend schemas (`backend/app/schemas/`)
   - Backend routes (`backend/app/api/v1/`)
   - Backend services (`backend/app/services/`)
   - Backend tasks (`backend/app/tasks/`)
   - Frontend components (`frontend/components/`)
   - Frontend hooks (`frontend/lib/hooks/`)
   - Frontend API client (`frontend/lib/api/`)
   - Frontend types (`frontend/types/`)
   - Infrastructure (`infrastructure/`)
   - Tests (`backend/tests/`, `frontend/__tests__/`)
   - CI/Config (`.github/`, `backend/requirements.txt`, `frontend/package.json`)

---
name: pr-review

## Phase 2: Security Review

Check every changed file against these rules:

### 2.1 Input Validation (OWASP A03: Injection)
- New Pydantic schemas: do all string fields that feed into DB queries have validators constraining their values?
- `sort_by` fields: must use an allowlist validator — flag if it accepts arbitrary strings
- New `Optional[dict]` fields accepting GeoJSON or arbitrary JSON: must have shape validation
- File upload handlers: verify MIME type check, size limit, and no path traversal in filename

### 2.2 Authentication Gaps (OWASP A01: Broken Access Control)
- New FastAPI routes: do they have an auth dependency? (Flag missing auth even if auth isn't fully built yet — leave a `# TODO: add auth dependency` marker)
- New routes returning data: do they scope results to the authenticated user?
- OAuth flows: state parameter present and validated?

### 2.3 Secrets & Config (OWASP A02: Cryptographic Failures)
- No hardcoded secrets, URLs with credentials, or API keys in any changed file
- New config values: added to `Settings` in `app/core/config.py` as `Optional` with env var fallback?
- New `NEXT_PUBLIC_` env vars: do they expose sensitive values to the browser?

### 2.4 Dependency Changes
- New packages in `requirements.txt` or `package.json`: check for known CVEs (flag any package with a recent CVE announcement)
- Are version pins specific (`==`) rather than loose (`>=`) for security-sensitive packages?

### 2.5 Redis Cache Security
- New cache keys: are they namespaced to prevent cross-user data leakage?
- Is `cache.clear_pattern()` used after any write operation that should invalidate cached results?

---
name: pr-review

## Phase 3: Performance Review

### 3.1 Database Query Efficiency
- New SQLAlchemy queries: are they using `select()` with explicit columns (not `select(*)` via ORM lazy load traps)?
- N+1 query risk: any loop calling `await db.get(Model, id)` per iteration — flag and suggest `joinedload` or batched `IN` query
- PostGIS spatial queries: do they use the spatial index? `ST_Within`, `ST_Intersects` should operate on indexed geometry columns
- Missing indexes: new filterable columns not added to `alembic_migration_indexes.sql` — flag

### 3.2 Caching
- New search/list endpoints: is a Redis cache key generated and checked before querying PostgreSQL?
- Cache TTLs: are they sourced from `settings.CACHE_*_TTL` — never hardcoded in route files?
- Cache invalidation: after any mutation (create/update/delete), does the handler clear the relevant cache pattern?
- New `cache.clear_pattern()` calls: are patterns specific enough to not accidentally bust unrelated caches?

### 3.3 Celery Tasks
- New Celery tasks in `backend/app/tasks/`: are they registered in the beat schedule if periodic?
- Do they handle DB session lifecycle correctly (create and close session within the task)?
- Long-running tasks: do they use `bind=True` and implement retry logic with exponential backoff?

### 3.4 Frontend Performance
- New React Query hooks: are `staleTime` and `gcTime` appropriate for the data freshness requirements?
  - Search/list results: staleTime ≥ 5 minutes
  - Property details/analysis: staleTime ≥ 10 minutes
  - Real-time data (if ever added): staleTime = 0 only if justified
- New components: does re-rendering risk exist? Check for missing `useMemo`/`useCallback` on expensive computations or callbacks passed to child components
- MapLibre/Deck.gl layers: are new layers properly cleaned up on unmount? Memory leaks from undisposed map instances are common
- Heavy imports: new dependencies imported in a page component that should be lazy-loaded?

---
name: pr-review

## Phase 4: Type Safety

### 4.1 TypeScript
- `any` types: flag every instance — require a typed alternative or `unknown` with a type guard
- Non-null assertions (`!`): flag any `foo!.bar` that could throw at runtime — require null check
- `as` casts: flag any `foo as Bar` that bypasses type checking — require proper typing
- New API response types in `frontend/types/`: do they match the Pydantic response schema exactly? Check field names, optionality, and types
- New hooks returning raw `useQuery` result: do they forward the full typed result (`data`, `isLoading`, `error`, `refetch`) to consumers?

### 4.2 Python Type Hints
- New functions in routes, services, and tasks: all parameters and return types annotated?
- `Optional` vs non-optional: is optionality correct for the business logic?
- `Any` type usage: flag and require specificity
- Pydantic model fields: are `Field(description=...)` annotations present for all fields (they generate OpenAPI docs)?

---
name: pr-review

## Phase 5: Architecture & Patterns

### 5.1 Layer Separation
- Business logic must not appear in route functions — routes should only validate input, call a service or query, and return a response
- Direct `db` session usage is allowed in routes for now (no service layer mandated yet), but flag any route doing >3 distinct DB operations — suggest extracting a service function
- Frontend: API calls must only appear in `frontend/lib/api/` modules, never directly in components or hooks (Axios calls in components are a violation)

### 5.2 Maptelli Domain Conventions
- New model files must be added to `backend/app/models/__init__.py`
- New schema files must be added to `backend/app/schemas/__init__.py`
- New routers must be registered in `backend/app/main.py` with `prefix=settings.API_V1_STR`
- Frontend types must live in `frontend/types/` (one file per domain)
- React Query `queryKey` arrays must start with a domain string matching the API prefix: `['properties', ...]`, `['territories', ...]` etc.

### 5.3 Error Handling
- FastAPI routes: `HTTPException` with correct status codes (422 for validation, 404 for not found, 409 for conflict, 500 only as last resort)
- Never return raw SQLAlchemy exceptions to the client — they expose DB schema
- Celery tasks: uncaught exceptions should be logged, not silently swallowed
- Frontend hooks: `error` from `useQuery` should be typed and handled — components must not assume `data` is always defined

### 5.4 Test Coverage
- Does the PR include tests for new routes?
- Does the PR include tests for new React Query hooks?
- Are edge cases covered: 404s, invalid input, empty results?
- If no tests are included: flag as REQUIRED before merge

---
name: pr-review

## Phase 6: Code Quality

### 6.1 Readability
- Functions longer than 50 lines in a route: suggest decomposition
- Deeply nested conditionals (> 3 levels): suggest early return pattern
- Magic numbers/strings: flag literals that should be named constants or come from `settings`

### 6.2 Duplication
- Repeated filter-building logic across multiple routes: suggest extracting a shared query builder function
- Repeated cache key patterns: suggest a helper

### 6.3 Comments & Documentation
- Public-facing Pydantic fields: should have `Field(description=...)` for OpenAPI
- Complex PostGIS queries: require an inline comment explaining the spatial operation
- Celery tasks: require a docstring explaining what the task does, its expected frequency, and its failure behavior

---
name: pr-review

## Output Format

Produce a structured review report:

### Summary
One paragraph: what does this PR do, what is its overall quality, and what is the merge readiness verdict (APPROVE / REQUEST CHANGES / NEEDS DISCUSSION)?

### Required Changes (block merge)
For each blocking issue:
- **File**: `path/to/file.py` line N
- **Category**: Security | Performance | Type Safety | Architecture | Test Coverage
- **Issue**: Description of the problem
- **Fix**: Exact change required (code snippet if applicable)

### Suggested Improvements (non-blocking)
Bulleted list with file references. These are strong recommendations but do not block merge.

### Nits (trivial, optional)
Inline style suggestions, naming preferences, minor comment improvements.

### Positive Callouts
Note 1–3 things done particularly well in this PR. Specific, genuine praise reinforces good patterns.

### Checklist
```
[ ] No hardcoded secrets
[ ] Input validation on all new endpoints
[ ] Cache invalidation after mutations
[ ] TypeScript: no `any` or unsafe casts
[ ] Tests included for new functionality
[ ] Router registered in main.py (if new domain)
[ ] Type file created in frontend/types/ (if new domain)
[ ] No N+1 queries
[ ] Error handling with correct HTTP status codes
[ ] No business logic in route handlers (or flagged for extraction)
```

Mark each item PASS, FAIL, N/A, or WARN.
