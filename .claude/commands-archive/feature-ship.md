---
name: feature-ship
description: Full-stack feature shipping workflow — spawns parallel backend and frontend subagents, runs tests in both layers, and creates a PR with a conventional commit message
---

# Feature Ship — Full-Stack Orchestration

Ship a complete feature end-to-end: FastAPI route + Alembic migration + tests on the backend, React Query hook + UI component + tests on the frontend, culminating in a pull request.

## Usage

```
/feature-ship <feature description>
```

**Example**: `/feature-ship add permit history timeline to PermitScope property panel`

---

## Orchestration Protocol

### Phase 0: Clarify and Plan

Before spawning any subagents, resolve the following upfront:

1. Identify the domain model involved (Property, Territory, SavedSearch, GoogleAdsAccount, or a new model).
2. Determine whether a new DB migration is needed (new table, new column, or index).
3. Identify which existing React Query hook will be extended vs. a new one created.
4. Write a short spec (3–5 bullet points) confirming understanding before proceeding.

If the feature description is ambiguous, ask one clarifying question — not multiple — then proceed.

---

### Phase 1: Parallel Implementation (spawn both subagents simultaneously)

Use the **Agent tool** to spawn two subagents in parallel. Do not wait for one to finish before starting the other.

#### Backend Subagent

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

#### Frontend Subagent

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

### Phase 2: Integration Verification

After both subagents report back:

1. Confirm the backend route path matches the Axios call in the frontend API module.
2. Confirm the response schema field names match the TypeScript type definitions.
3. Run `cd backend && pytest` and `cd frontend && npm test` once more from the main context to confirm no cross-contamination.
4. If mismatches exist, fix them directly in the main context (do not re-spawn subagents for small corrections).

---

### Phase 3: Pull Request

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

🤖 Generated with Claude Code /feature-ship
EOF
)"
```

---

## Rules

- Never merge without all tests passing.
- Never hardcode secrets; use environment variables from `app/core/config.py` (backend) or `process.env.NEXT_PUBLIC_*` (frontend).
- Migration files must have a descriptive `revision` message; never leave the default autogenerated name.
- If either subagent reports a blocker, stop and report it rather than shipping a partial feature.
- The PR must not include debug logging, `print()` statements, `console.log` calls, or commented-out code.
