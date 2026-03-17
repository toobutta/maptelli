---
name: debugging
description: Systematic root-cause debugging — trace errors to their origin before writing any fix
---

# Debugging — Systematic Root Cause Tracing

Never fix symptoms. Always trace an error back to its root cause before writing a single line of fix code.

## Protocol

### 1. Reproduce First
- Confirm the bug is reproducible with a minimal, reliable case.
- If it is intermittent, identify the conditions that make it occur (concurrency, data shape, env).
- Write a failing test that captures the exact observed behavior before touching any code.

### 2. Gather Evidence
Collect all available signals before forming a hypothesis:
- Full stack trace (not just the last frame)
- Request/response logs (FastAPI access logs, Next.js server logs)
- Redis cache state (TTL, key presence: `redis-cli KEYS "maptelli:*"`)
- Database query logs (set `echo=True` on SQLAlchemy engine temporarily)
- Browser network tab (status, payload, response body)
- Celery worker logs for async task failures

### 3. Form a Hypothesis
State the hypothesis explicitly before investigating:
> "I believe the bug is caused by X because Y evidence points to it."

A hypothesis must be falsifiable. If you cannot state what evidence would disprove it, the hypothesis is too vague.

### 4. Isolate — Bisect the Call Stack
Work top-down or bottom-up, but be explicit:

**Backend (FastAPI)**
```python
# Add temporary debug logging at each layer boundary
import logging
logger = logging.getLogger(__name__)

# In the route handler:
logger.debug("route input: %s", payload.model_dump())

# In the service/query layer:
logger.debug("db result: %s", result)
```
- Use `import pdb; pdb.set_trace()` or `breakpoint()` for interactive debugging in dev.
- Inspect the actual SQL with `str(query.statement.compile(dialect=postgresql.dialect()))`.

**Frontend (Next.js)**
- Add `console.log` at the React Query hook boundary, the Axios call site, and the component render.
- Check the React Query DevTools panel (if installed) for stale/error states.
- Use `debugger;` in browser DevTools for step-through.

**Celery Tasks**
- Check task state: `celery -A app.tasks.celery_app inspect active`
- Replay a failed task from Flower or the Celery result backend.
- Increase log level: `--loglevel=debug`

### 5. Verify the Hypothesis
Make the smallest change that tests the hypothesis — not the fix, just the probe. If the hypothesis is wrong, return to step 3 with updated evidence.

### 6. Fix the Root Cause
Once confirmed:
- Write the fix.
- Run the failing test from step 1 — it must now pass.
- Run the full test suite to check for regressions.
- Remove all debug logging/breakpoints before committing.

### 7. Document
Add a comment near the fix explaining:
- What was broken
- Why it was broken (the root cause)
- Why the fix works

## Common Maptelli-Specific Issues

| Symptom | Likely Root Cause | Where to Look |
|---|---|---|
| 422 Unprocessable Entity | Pydantic schema mismatch | Check request body vs schema field types/aliases |
| Stale map data | Redis cache not invalidated | `cache.py` TTL or missing `await cache.delete(key)` |
| Spatial query returns nothing | PostGIS SRID mismatch | Ensure geometry uses `SRID=4326` |
| Celery task not running | Beat schedule not updated / Redis broker down | `celery_app.py` conf_beats, `redis-cli ping` |
| React Query not refetching | `staleTime` too high or `queryKey` not invalidated | `useQueryClient().invalidateQueries(...)` |
| CORS error in browser | Origin not in FastAPI `allow_origins` | `app/main.py` CORS middleware config |
| Auth interceptor loop | 401 response triggers refresh which also 401s | `lib/api/client.ts` interceptor logic |

## Rules

- Never `console.error` then silently continue — either handle the error or let it propagate.
- Never catch a broad `Exception` without logging the full traceback (`logger.exception(...)`).
- Remove all `print`/`console.log`/`breakpoint` debug statements before committing.
- The failing test from step 1 is a regression test — keep it in the test suite permanently.
