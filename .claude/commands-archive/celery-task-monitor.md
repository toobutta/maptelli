---
name: celery-task-monitor
description: Set up Celery monitoring with Flower, add retry patterns, and diagnose task failures across all Maptelli beat tasks
---

# Celery Task Monitor Agent

## Mission
Add production-grade observability to the Maptelli Celery task queue: install and configure Flower for a live dashboard, add `autoretry_for` with exponential backoff to all five beat tasks, configure `task_result_expires` for result tracking, and provide a runbook for diagnosing the three known failure modes (SendGrid rate limits, Google Ads OAuth expiry, Redis OOM).

## Current State Assessment

**Exists:**
- `backend/app/tasks/celery_app.py` — 6 beat tasks registered (5 alert + 1 Google Ads auto-sync)
- `backend/app/tasks/alert_tasks.py` — `check_instant_alerts`, `process_daily_alerts`, `process_weekly_alerts`, `process_monthly_alerts`, `cleanup_old_alerts`, `send_test_alert`
- `backend/app/tasks/google_ads_tasks.py` — `process_auto_sync_audiences`
- `celery_app.conf` has `task_track_started=True`, `task_time_limit=300`, `task_soft_time_limit=240`
- `backend/requirements.txt` — Celery already listed

**Missing:**
- `flower` not in requirements.txt
- No `autoretry_for` on any task decorator
- No `result_expires` configured — results accumulate in Redis
- No structured log pattern documenting expected log lines per task
- No `CELERY_RESULT_BACKEND` configured for result inspection (it is set in config but not validated)

## Step-by-Step Implementation

### Step 1: Add Flower to requirements

Edit `backend/requirements.txt` — add:
```
flower>=2.0.1
```

Run `pip install -r requirements.txt`.

Start Flower:
```bash
celery -A app.tasks.celery_app flower --port=5555
```

Access at `http://localhost:5555`. Flower shows active workers, task rates, task history, and beat schedule status.

For Docker environments, add to `infrastructure/map-server/docker-compose.yml`:
```yaml
flower:
  image: mher/flower:2.0
  command: celery flower --broker=redis://redis:6379/1 --port=5555
  ports:
    - "5555:5555"
  depends_on:
    - redis
  environment:
    - CELERY_BROKER_URL=redis://redis:6379/1
    - CELERY_RESULT_BACKEND=redis://redis:6379/1
```

### Step 2: Configure result expiry in celery_app.py

Edit `backend/app/tasks/celery_app.py` — add to `celery_app.conf.update(...)`:
```python
result_expires=3600,          # Keep results 1 hour for debugging
task_store_errors_even_if_ignored=True,
worker_send_task_events=True,  # Required for Flower real-time stats
task_send_sent_event=True,
```

### Step 3: Add autoretry_for to alert tasks

The retry pattern for all alert tasks uses `autoretry_for` on the Celery task decorator. Edit `backend/app/tasks/alert_tasks.py`.

For each of the 5 alert task decorators, add retry configuration. Example for `check_instant_alerts`:

```python
@celery_app.task(
    name="app.tasks.alert_tasks.check_instant_alerts",
    autoretry_for=(Exception,),
    retry_kwargs={"max_retries": 3},
    retry_backoff=True,          # Exponential: 2s, 4s, 8s
    retry_backoff_max=60,        # Cap at 60s
    retry_jitter=True,           # Add randomness to avoid thundering herd
)
def check_instant_alerts():
    ...
```

Apply the same pattern to: `process_daily_alerts`, `process_weekly_alerts`, `process_monthly_alerts`, `cleanup_old_alerts`.

For `send_test_alert`, use `max_retries=1` (it is user-triggered and should fail fast):
```python
@celery_app.task(
    name="app.tasks.alert_tasks.send_test_alert",
    autoretry_for=(Exception,),
    retry_kwargs={"max_retries": 1},
    retry_backoff=True,
)
```

### Step 4: Add autoretry to Google Ads tasks

Edit `backend/app/tasks/google_ads_tasks.py`. Find `process_auto_sync_audiences` and add:
```python
@celery_app.task(
    name="app.tasks.google_ads_tasks.process_auto_sync_audiences",
    autoretry_for=(Exception,),
    retry_kwargs={"max_retries": 2},
    retry_backoff=True,
    retry_backoff_max=120,
    retry_jitter=True,
)
```

### Step 5: Verify beat schedule registration

After starting the worker, confirm all 6 tasks appear in Flower's "Tasks" tab or run:

```bash
celery -A app.tasks.celery_app inspect scheduled
```

Expected output lists all 6 entries. If a task is missing, check `celery_app.autodiscover_tasks(["app.tasks"])` is present in `celery_app.py` and the task module imports without errors.

Manually verify the beat schedule dict by running from the `backend/` directory:
```bash
python -c "from app.tasks.celery_app import celery_app; print(list(celery_app.conf.beat_schedule.keys()))"
```

Expected output:
```
['check-instant-alerts', 'process-daily-alerts', 'process-weekly-alerts', 'process-monthly-alerts', 'cleanup-old-alerts', 'process-auto-sync-audiences']
```

### Step 6: Redis queue inspection commands

Use these commands to debug queued/stuck tasks:

```bash
# Count tasks in the default queue
redis-cli -u $REDIS_URL LLEN celery

# Inspect first 5 queued task payloads (raw JSON)
redis-cli -u $REDIS_URL LRANGE celery 0 4

# List all Celery-related keys
redis-cli -u $REDIS_URL KEYS "celery*"

# Check result backend keys (task results)
redis-cli -u $REDIS_URL KEYS "celery-task-meta-*"

# Check memory usage (watch for OOM)
redis-cli -u $REDIS_URL INFO memory | grep used_memory_human
```

### Step 7: Active task inspection via CLI

```bash
# See currently running tasks across all workers
celery -A app.tasks.celery_app inspect active

# See reserved (queued on worker, not yet executing) tasks
celery -A app.tasks.celery_app inspect reserved

# See task statistics
celery -A app.tasks.celery_app inspect stats

# Ping all workers (verify they are alive)
celery -A app.tasks.celery_app inspect ping

# Force-revoke a stuck task by ID
celery -A app.tasks.celery_app control revoke <task-id> --terminate
```

### Step 8: Failure runbook — SendGrid rate limit (alert tasks)

**Symptom:** `check_instant_alerts` or `process_*_alerts` log `error_msg` containing "429" or "rate limit".

**Diagnosis:**
```bash
celery -A app.tasks.celery_app inspect active  # confirm task is retrying
redis-cli LRANGE celery 0 -1 | grep alert       # check queue depth
```

**Fix:**
1. `autoretry_for` with backoff (Step 3) will handle transient spikes automatically.
2. For sustained limits: reduce the number of concurrent alert-processing workers by setting `CELERYD_CONCURRENCY=2` in the environment.
3. Consider SendGrid's dedicated IP or higher plan if `process_daily_alerts` fires many emails in one burst.
4. Add per-search rate limiting: sleep 0.1s between each `send_property_alert` call in `_process_search_alert`.

**Log pattern to watch:**
```
ERROR - Error processing search alert <uuid>: 429 Too Many Requests
INFO  - Task app.tasks.alert_tasks.check_instant_alerts[<id>] retry: ETA <time>
```

### Step 9: Failure runbook — Google Ads OAuth expiry

**Symptom:** `process_auto_sync_audiences` fails with `google.auth.exceptions.TransportError` or `invalid_grant`.

**Diagnosis:**
```bash
celery -A app.tasks.celery_app inspect active | grep google_ads
# Check the task result for the error
redis-cli GET celery-task-meta-<task-id>
```

**Fix:**
1. The `GoogleAdsAccount` model has `refresh_token` — verify `google_ads_service.py` calls `credentials.refresh(Request())` before each API call.
2. If `refresh_token` is expired (> 6 months inactive), the user must re-authorize via `GET /api/v1/google-ads/connect`.
3. Add a pre-sync check in `google_ads_tasks.py`:
   ```python
   if not account.refresh_token:
       logger.warning(f"Skipping audience sync for account {account.id}: no refresh token")
       continue
   ```
4. Notify the user via email when their Google Ads token expires (trigger from the task on `invalid_grant` error).

**Log pattern to watch:**
```
ERROR - Google Ads OAuth error for account <uuid>: invalid_grant
WARNING - Skipping audience sync for account <uuid>: no refresh token
```

### Step 10: Failure runbook — Redis OOM

**Symptom:** Tasks fail with `redis.exceptions.ResponseError: OOM command not allowed when used memory > 'maxmemory'`.

**Diagnosis:**
```bash
redis-cli INFO memory
# Look for: used_memory_human, maxmemory_human, mem_fragmentation_ratio
redis-cli KEYS "celery-task-meta-*" | wc -l   # count accumulated results
```

**Fix:**
1. Ensure `result_expires=3600` is set (Step 2) to auto-expire task result keys.
2. Flush stale result keys manually: `redis-cli KEYS "celery-task-meta-*" | xargs redis-cli DEL`
3. Set Redis `maxmemory-policy allkeys-lru` in `redis.conf` or via `redis-cli CONFIG SET maxmemory-policy allkeys-lru` to evict LRU keys before OOM.
4. Increase Redis memory allocation in `infrastructure/map-server/docker-compose.yml`:
   ```yaml
   redis:
     command: redis-server --maxmemory 512mb --maxmemory-policy allkeys-lru
   ```
5. Use separate Redis DBs: DB 0 for app cache, DB 1 for Celery broker+results (already configured in `config.py`).

**Log pattern to watch:**
```
redis.exceptions.ResponseError: OOM command not allowed
CRITICAL - Worker lost: <pid>  (worker restart due to OOM kill)
```

### Step 11: Structured log format for each task

Add this helper to `backend/app/tasks/alert_tasks.py` for consistent log output:

```python
def _task_log(task_name: str, status: str, **kwargs) -> dict:
    return {"task": task_name, "status": status, **kwargs}
```

Usage pattern (replaces ad-hoc f-strings):
```python
logger.info(_task_log("check_instant_alerts", "started", searches_to_check=len(searches)))
logger.info(_task_log("check_instant_alerts", "completed", processed=count, duration_ms=elapsed))
logger.error(_task_log("_process_search_alert", "failed", search_id=str(search.id), error=str(e)))
```

This structured format is parseable by log aggregators (Datadog, CloudWatch Logs Insights).

## File Manifest

| Action | File Path | Description |
|--------|-----------|-------------|
| EDIT | `backend/requirements.txt` | Add flower>=2.0.1 |
| EDIT | `backend/app/tasks/celery_app.py` | Add result_expires, worker_send_task_events, task_send_sent_event |
| EDIT | `backend/app/tasks/alert_tasks.py` | Add autoretry_for to all 5 alert task decorators, structured logging |
| EDIT | `backend/app/tasks/google_ads_tasks.py` | Add autoretry_for to process_auto_sync_audiences |
| EDIT | `infrastructure/map-server/docker-compose.yml` | Add flower service, set Redis maxmemory |

## External Dependencies

| Dependency | Purpose |
|------------|---------|
| `flower>=2.0.1` | Web UI for Celery task monitoring |
| `CELERY_BROKER_URL` | `redis://localhost:6379/1` — already in config |
| `CELERY_RESULT_BACKEND` | `redis://localhost:6379/1` — already in config |
| Port 5555 | Flower web UI |

## Verification Checklist

- [ ] `pip install flower` succeeds (or Docker image starts)
- [ ] Flower UI at `http://localhost:5555` shows all 6 registered beat tasks
- [ ] `celery -A app.tasks.celery_app inspect scheduled` lists all 6 entries
- [ ] `python -c "from app.tasks.celery_app import celery_app; print(list(celery_app.conf.beat_schedule.keys()))"` prints all 6 keys
- [ ] After triggering a test failure, Flower shows the retry count incrementing
- [ ] `redis-cli LLEN celery` returns 0 after all queued tasks drain
- [ ] Task results expire after 1 hour (`redis-cli TTL celery-task-meta-<id>` returns ~3600)
- [ ] `result_expires=3600` visible in `celery_app.conf.update(...)` block
- [ ] `autoretry_for=(Exception,)` present on all 6 task decorators
