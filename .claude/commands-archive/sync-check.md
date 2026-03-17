---
name: sync-check
description: Drift detection audit — checks API/hook coverage, model/schema parity, Celery task registration, and leftover TODO/FIXME comments, then reports a structured checklist
---

# Sync Check — Codebase Drift Detection

Detect misalignment between layers of the Maptelli stack before it becomes a runtime bug. Run this after any significant feature addition or before a release.

## Usage

```
/sync-check
```

No arguments required. Runs a full four-category audit and outputs a structured checklist.

---

## Audit Protocol

Work through each category in order. For each item found, classify it as:

- `[PASS]` — covered and aligned
- `[FAIL]` — missing or misaligned (requires action)
- `[WARN]` — present but suspicious (review recommended)

---

### Category 1: FastAPI Routes vs. React Query Hooks

**Goal**: Every backend API route must have a corresponding React Query hook in the frontend.

**Step 1** — Enumerate all FastAPI routes:

```bash
cd backend && python -c "
from app.main import app
for route in app.routes:
    if hasattr(route, 'methods'):
        print(sorted(route.methods)[0], route.path)
" | sort
```

If the app cannot be imported without a running DB, fall back to grepping:

```bash
grep -rn "@router\.\(get\|post\|put\|patch\|delete\)" backend/app/api/v1/ \
  --include="*.py" | grep -v "^Binary"
```

**Step 2** — Enumerate all React Query hooks:

```bash
grep -rn "useQuery\|useMutation\|useInfiniteQuery" frontend/lib/hooks/ \
  --include="*.ts" -l
```

Then for each hook file, extract the query keys and URL patterns:

```bash
grep -n "queryKey\|url\|/api/v1" frontend/lib/hooks/*.ts
```

**Step 3** — Cross-reference. For each FastAPI route, check whether a hook exists that calls it. Flag any route with no corresponding hook as `[FAIL]`.

**Known expected pairs**:

| Backend route | Frontend hook |
|---|---|
| `POST /api/v1/properties/search` | `useProperties` in `use-properties.ts` |
| `GET /api/v1/properties/{id}` | `useProperty` in `use-properties.ts` |
| `GET /api/v1/properties/roofiq/{id}` | `useRoofIQ` in `use-properties.ts` |
| `GET /api/v1/properties/solarfit/{id}` | `useSolarFit` in `use-properties.ts` |
| `GET /api/v1/territories` | `useTerritories` in `use-territories.ts` |
| `POST /api/v1/territories/{id}/properties` | `useTerritoryProperties` in `use-territories.ts` |
| `GET /api/v1/saved-searches` | `useSavedSearches` in `use-saved-searches.ts` |
| `POST /api/v1/saved-searches/{id}/run` | `useRunSavedSearch` in `use-saved-searches.ts` |
| `GET /api/v1/google-ads/accounts` | `useGoogleAdsAccounts` in `use-google-ads.ts` |

---

### Category 2: DB Models vs. Pydantic Schemas

**Goal**: Every SQLAlchemy model and every meaningful column must be represented in at least one Pydantic schema.

**Step 1** — List all model classes:

```bash
grep -rn "^class.*Base\|^class.*Model" backend/app/models/ --include="*.py"
```

**Step 2** — List all Pydantic schema classes:

```bash
grep -rn "^class.*BaseModel\|^class.*Schema" backend/app/schemas/ --include="*.py"
```

**Step 3** — For each model, check:
- Is there a corresponding `Create` or `Request` schema? (`[FAIL]` if missing and the model has a POST endpoint)
- Is there a corresponding `Response` or `Read` schema? (`[FAIL]` if missing and the model has a GET endpoint)
- Are all non-nullable, non-default columns present in the Create schema? (`[WARN]` if a column appears in the model but not in any schema)

**Step 4** — Check for orphaned schemas (schemas with no corresponding model):

```bash
# Extract schema names and model names, then diff
grep -rn "^class " backend/app/schemas/ --include="*.py" | awk '{print $2}' | sort > /tmp/schemas.txt
grep -rn "^class " backend/app/models/ --include="*.py" | awk '{print $2}' | sort > /tmp/models.txt
```

---

### Category 3: Celery Tasks vs. Beat Schedule

**Goal**: Every Celery task that is intended to run on a schedule must be registered in the beat schedule.

**Step 1** — List all defined Celery tasks:

```bash
grep -rn "@celery_app\.task\|@shared_task" backend/app/tasks/ --include="*.py"
```

**Step 2** — List all tasks in the beat schedule:

```bash
grep -rn "beat_schedule\|CELERYBEAT_SCHEDULE" backend/app/tasks/celery_app.py
```

**Step 3** — Cross-reference. For each task, determine whether it should be:
- **Periodic** (should be in beat_schedule) — alert tasks, audience sync, cleanup
- **On-demand** (should NOT be in beat_schedule) — property analysis tasks triggered by API

Flag `[FAIL]` for:
- Alert tasks missing from beat schedule
- `audience_auto_sync` missing from beat schedule
- `cleanup_expired_alerts` missing from beat schedule

Flag `[WARN]` for:
- Any task in the beat schedule with an interval shorter than 1 minute (likely a testing artifact)
- Any task imported in `celery_app.py` that is never called from an API route or beat schedule

**Expected beat schedule entries** (from CLAUDE.md):
- Instant alerts: every 5 minutes
- Daily alerts: daily
- Weekly alerts: weekly
- Monthly alerts: monthly
- Audience auto-sync: hourly
- Alert cleanup: daily at 2 AM

---

### Category 4: TODO / FIXME Audit

**Goal**: No unresolved `TODO`, `FIXME`, `HACK`, or `XXX` comments should exist in production code paths.

```bash
grep -rn "TODO\|FIXME\|HACK\|XXX" \
  backend/app/ frontend/app/ frontend/components/ frontend/lib/ \
  --include="*.py" --include="*.ts" --include="*.tsx" \
  | grep -v "node_modules" \
  | grep -v ".next"
```

For each match, classify as:
- `[FAIL]` — in a production code path (route handler, service, component, hook)
- `[WARN]` — in a test file (acceptable, but worth reviewing)

---

## Output Format

After completing all four categories, output a structured report in this format:

```
## Sync Check Report — <date>

### Category 1: FastAPI Routes vs. React Query Hooks
[PASS] POST /api/v1/properties/search → useProperties ✓
[PASS] GET /api/v1/properties/{id} → useProperty ✓
[FAIL] GET /api/v1/analytics/dashboard → no corresponding hook found
  → Action: create useAnalyticsDashboard in frontend/lib/hooks/use-analytics.ts
...

### Category 2: DB Models vs. Pydantic Schemas
[PASS] Property → PropertyResponse, PropertyCreate ✓
[WARN] Territory.group_id column not present in TerritoryCreate schema
  → Review: is group_id intentionally excluded from creation payload?
...

### Category 3: Celery Tasks vs. Beat Schedule
[PASS] send_instant_alerts → registered at */5 * * * * ✓
[FAIL] compute_audience_sync → not found in beat_schedule
  → Action: add hourly entry to celery_app.py beat_schedule
...

### Category 4: TODO / FIXME
[FAIL] backend/app/api/v1/google_ads.py:47 — TODO: implement token refresh
  → Action: implement or file a tracked issue
[WARN] backend/tests/test_properties.py:112 — FIXME: flaky with concurrent requests
...

### Summary
- FAIL: <n> items requiring immediate action
- WARN: <n> items requiring review
- PASS: <n> items confirmed aligned

### Recommended Actions (priority order)
1. <highest impact FAIL>
2. ...
```

---

## Rules

- Do not modify any files during this command — this is a read-only audit.
- Do not dismiss a `[FAIL]` as acceptable without explicitly noting why.
- If the Python import fails (no running DB), use grep-based fallbacks — do not abort the audit.
- Run this command before every release branch cut and after every `/feature-ship` completion.
