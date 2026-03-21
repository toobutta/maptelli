# Celery vs Temporal: Comparative Analysis for Maptelli

**Date:** 2026-03-20
**Analysts:** backend-architect, droid-api-specialist, worker droids
**Purpose:** Evaluate task queue/workflow systems for Maptelli's geospatial intelligence platform

---

## Executive Summary

| Aspect | Recommendation |
|--------|----------------|
| **Current Tasks** | Keep Celery (working well for alerts/sync) |
| **Future Pipelines** | Add Temporal (AI analysis, long-running workflows) |
| **Migration Strategy** | Hybrid approach - run both systems |
| **Timeline** | Phase 1: Keep Celery, Phase 2: Add Temporal for complex workflows |

---

## Current Maptelli Task Infrastructure

### Existing Celery Setup

```
Beat Schedule:
├── instant-alerts-check     → Every 5 minutes
├── daily-alerts             → Daily at 8:00 AM
├── weekly-alerts            → Weekly Monday 8:00 AM
├── monthly-alerts           → Monthly 1st 8:00 AM
├── audience-auto-sync       → Hourly
└── alert-cleanup            → Daily at 2:00 AM
```

### Infrastructure
- **Broker:** Redis (shared with caching)
- **Result Backend:** Redis
- **Workers:** Configurable, task time limit 300s
- **Monitoring:** Flower

---

## Detailed Comparison

### 1. Architecture Fit

| Criterion | Celery | Temporal | Winner |
|-----------|--------|----------|--------|
| Periodic scheduling | Beat scheduler | Native Schedules | Tie |
| Simple fire-and-forget | Excellent | Overkill | Celery |
| Multi-step orchestration | Manual chaining | Native Workflows | Temporal |
| Long-running processes | Limited (5min limit) | Years-long support | Temporal |
| Async/await support | Wrapped (asyncio.run) | Native async | Temporal |

**Maptelli Impact:**
- Current tasks (alerts, sync) are simple and fit Celery well
- Future AI pipelines (RoofIQ → SolarFit → DrivewayPro) need orchestration

### 2. Reliability & Durability

| Feature | Celery | Temporal |
|---------|--------|----------|
| Delivery guarantee | At-least-once | Exactly-once |
| Worker crash recovery | Task lost | Durable replay |
| State persistence | Manual (Redis/DB) | Event-sourced |
| Retry mechanisms | Basic (max_retries) | Advanced (exponential backoff, timeouts) |
| Dead letter handling | Manual | Built-in |
| SAGA compensation | Manual | Built-in |

**Maptelli Impact:**
- Lost alerts during worker crashes = poor UX
- Google Ads sync failures require manual intervention
- Property analysis pipelines need checkpoint recovery

### 3. API Integration Patterns

| Aspect | Celery | Temporal |
|--------|--------|----------|
| FastAPI integration | BackgroundTasks + .delay() | Native client, async |
| Webhook support | Polling or custom | Signals (native) |
| Progress tracking | DB polling | Queries (native) |
| Rate limit handling | Manual delays | Retry-After aware |
| Cancellation | Hard kill only | Graceful with heartbeats |

**Maptelli Impact:**
- Google Ads API has rate limits - Temporal handles natively
- Bulk imports need progress tracking - Temporal queries simplify this
- Webhook callbacks from external services - Temporal signals

### 4. Observability & Debugging

| Feature | Celery | Temporal |
|---------|--------|----------|
| Monitoring UI | Flower (basic) | Web UI (comprehensive) |
| Workflow history | None | Full event history |
| Distributed tracing | Manual (OTLP) | Built-in OpenTelemetry |
| Replay debugging | N/A | Recreate exact state |
| Search/filter | Limited | Visibility APIs |

**Maptelli Impact:**
- Debugging failed syncs requires log digging
- No visibility into multi-step pipeline progress
- Production incidents harder to diagnose

### 5. Scalability

| Factor | Celery | Temporal |
|--------|--------|----------|
| Horizontal scaling | Add workers | Add workers |
| Message broker bottleneck | Redis can bottleneck | Separate persistence |
| Multi-tenancy | Manual | Namespaces |
| 1M+ concurrent tasks | Requires partitioning | Native |

**Maptelli Projections:**
- Current: ~1000 saved searches, hourly syncs
- Future: 100k+ properties, concurrent AI analysis

### 6. Cost Analysis

#### Infrastructure Costs

| Component | Celery | Temporal (Self-Hosted) | Temporal Cloud |
|-----------|--------|------------------------|----------------|
| Message broker | Redis (existing) | PostgreSQL + Redis | Included |
| Server runtime | None | 2-3 nodes | Included |
| Monitoring | Flower (light) | Built-in | Included |
| **Monthly estimate** | $0 | $100-300 | $100-500 |

#### Temporal Cloud Pricing (2025)

| Usage | Monthly Cost |
|-------|--------------|
| <1M actions | ~$50-100 |
| 1-5M actions | ~$100-300 |
| 5-40M actions | ~$300-2000 |

**Maptelli Estimate:** ~$200-500/month at projected scale

#### Development Costs

| Factor | Celery | Temporal |
|--------|--------|----------|
| Initial setup | Done | 2-3 weeks |
| Team training | N/A | 1-2 weeks |
| Migration effort | N/A | 2-4 weeks |

### 7. Development Experience

| Aspect | Celery | Temporal |
|--------|--------|----------|
| Learning curve | Low | Moderate |
| Code patterns | Familiar decorators | Workflows + Activities |
| Type safety | Optional | Required (mypy) |
| Testing | Mock Celery | Time-skipping, replay |
| Documentation | Good | Excellent |

---

## Use Case Mapping

### Keep Celery For:

| Task | Reason |
|------|--------|
| Instant alerts (5min) | Simple, periodic, working well |
| Daily/weekly/monthly alerts | Cron-like, stable |
| Alert cleanup | Fire-and-forget, lightweight |
| Audience auto-sync (hourly) | Simple trigger, existing implementation |

### Migrate to Temporal For:

| Workflow | Reason |
|----------|--------|
| **Google Ads audience sync** | Multi-step, external API, rate limits, webhooks |
| **Property analysis pipeline** | RoofIQ → SolarFit → DrivewayPro orchestration |
| **Bulk import** | Long-running, progress tracking, cancellable |
| **Satellite imagery processing** | Hours-long, checkpoint recovery needed |
| **ML model orchestration** | Complex dependencies, parallel execution |

---

## Recommended Architecture

### Hybrid Approach

```
┌─────────────────────────────────────────────────────────────┐
│                       FastAPI Backend                        │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────────┐          ┌──────────────────────────┐│
│  │     Celery       │          │       Temporal           ││
│  │                  │          │                          ││
│  │  • Alert tasks   │          │  • Audience sync         ││
│  │  • Cleanup jobs  │          │  • Analysis pipelines    ││
│  │  • Simple syncs  │          │  • Bulk imports          ││
│  │                  │          │  • ML orchestration      ││
│  └────────┬─────────┘          └────────────┬─────────────┘│
│           │                                  │              │
│           ▼                                  ▼              │
│  ┌──────────────────┐          ┌──────────────────────────┐│
│  │      Redis       │          │   Temporal Server        ││
│  │   (Broker +      │          │   (PostgreSQL +          ││
│  │    Cache)        │          │    Workers)              ││
│  └──────────────────┘          └──────────────────────────┘│
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Task Assignment

| Current Task | System | Rationale |
|--------------|--------|-----------|
| `check-instant-alerts` | Celery | Simple, periodic |
| `send-daily-alerts` | Celery | Simple, periodic |
| `send-weekly-alerts` | Celery | Simple, periodic |
| `send-monthly-alerts` | Celery | Simple, periodic |
| `sync_audience_to_google_ads` | **Temporal** | Multi-step, external API |
| `cleanup-old-alerts` | Celery | Simple, fire-and-forget |
| `audience-auto-sync` | **Temporal** | Complex orchestration |
| *New:* Property analysis | **Temporal** | Multi-step pipeline |
| *New:* Bulk import | **Temporal** | Long-running, progress |

---

## Migration Path

### Phase 1: Evaluation (Week 1-2)

1. Run Temporal Server locally via Docker Compose
2. Implement proof-of-concept: Google Ads sync workflow
3. Compare developer experience with Celery
4. Document learnings and decision criteria

### Phase 2: Implementation (Week 3-6)

1. Deploy Temporal to staging (self-hosted or Cloud)
2. Migrate Google Ads sync to Temporal workflow
3. Build property analysis pipeline in Temporal
4. Implement bulk import with progress tracking
5. Add Temporal client to FastAPI app

### Phase 3: Production (Week 7-8)

1. Deploy to production with feature flag
2. Gradual rollout of Temporal workflows
3. Monitor performance and reliability
4. Document operational runbooks

### Phase 4: Optimization (Ongoing)

1. Migrate remaining complex tasks if beneficial
2. Optimize workflow configurations
3. Evaluate Temporal Cloud vs self-hosted economics

---

## Decision Matrix

| Criterion | Weight | Celery | Temporal | Winner |
|-----------|--------|--------|----------|--------|
| Current task fit | 20% | 9/10 | 7/10 | Celery |
| Future pipeline fit | 25% | 3/10 | 9/10 | Temporal |
| Reliability | 15% | 6/10 | 9/10 | Temporal |
| Observability | 10% | 5/10 | 8/10 | Temporal |
| Scalability | 10% | 6/10 | 9/10 | Temporal |
| Dev complexity | 10% | 9/10 | 5/10 | Celery |
| Ops complexity | 5% | 7/10 | 6/10 | Celery |
| Infrastructure cost | 5% | 10/10 | 5/10 | Celery |
| **Weighted Score** | 100% | **6.55** | **7.85** | **Temporal** |

---

## Final Recommendation

### For Maptelli: Hybrid Approach

**Keep Celery for:**
- Existing alert tasks (instant, daily, weekly, monthly)
- Simple periodic jobs (cleanup, auto-sync trigger)
- Well-established patterns

**Add Temporal for:**
- Google Ads audience sync (multi-step, external API)
- Property analysis pipelines (RoofIQ, SolarFit, DrivewayPro)
- Bulk import workflows (progress tracking)
- Future ML orchestration

### Rationale

1. **Current Celery tasks work well** - No urgent need to migrate
2. **Future workflows need orchestration** - Temporal excels here
3. **Gradual adoption** - Reduce risk with hybrid approach
4. **Cost-effective** - Start with Temporal Cloud, evaluate self-hosted later
5. **Team learning** - Parallel learning curve with fallback

### Next Steps

1. [ ] Set up local Temporal development environment
2. [ ] Implement Google Ads sync as Temporal workflow (PoC)
3. [ ] Evaluate developer experience vs Celery
4. [ ] Decide on Temporal Cloud vs self-hosted
5. [ ] Create migration plan for property analysis pipelines

---

## Appendix: Code Examples

### Current Celery Pattern

```python
# app/tasks/google_ads_tasks.py
@celery_app.task(name="app.tasks.google_ads_tasks.sync_audience_to_google_ads")
def sync_audience_to_google_ads(audience_id: str, sync_id: Optional[str] = None):
    import asyncio
    return asyncio.run(_sync_audience_to_google_ads(audience_id, sync_id))

async def _sync_audience_to_google_ads(audience_id: str, sync_id: Optional[str]):
    async with AsyncSessionLocal() as session:
        # Manual error handling, no retry awareness
        try:
            await google_ads_service.upload_customer_match_data(...)
        except Exception as e:
            sync_record.status = AudienceSyncStatus.FAILED
            raise
```

### Temporal Workflow Pattern

```python
# workflows/audience_sync.py
from datetime import timedelta
from temporalio import workflow

@workflow.defn
class AudienceSyncWorkflow:
    def __init__(self):
        self.status = "pending"
        self.contacts_synced = 0

    @workflow.run
    async def run(self, audience_id: str) -> dict:
        # Step 1: Fetch contacts
        contacts = await workflow.execute_activity(
            fetch_contacts_activity,
            audience_id,
            start_to_close_timeout=timedelta(minutes=5)
        )

        # Step 2: Upload to Google Ads (with automatic retry)
        result = await workflow.execute_activity(
            upload_to_google_ads_activity,
            contacts,
            start_to_close_timeout=timedelta(minutes=10),
            retry_policy=RetryPolicy(
                maximum_attempts=5,
                exponential_backoff_coefficient=2.0
            )
        )

        # Step 3: Update status
        self.status = "completed"
        self.contacts_synced = result["uploaded"]

        return {"success": True, "contacts_synced": self.contacts_synced}

    @workflow.query
    def get_status(self) -> dict:
        return {"status": self.status, "contacts_synced": self.contacts_synced}

    @workflow.signal
    async def cancel_sync(self):
        self.status = "cancelled"
```

### FastAPI Integration

```python
# app/api/v1/google_ads.py
from temporalio.client import Client

@router.post("/audiences/{audience_id}/sync")
async def trigger_sync(
    audience_id: UUID,
    temporal: Client = Depends(get_temporal_client)
) -> SyncResponse:
    workflow_id = f"audience-sync-{audience_id}-{uuid4()}"

    handle = await temporal.start_workflow(
        AudienceSyncWorkflow.run,
        str(audience_id),
        id=workflow_id,
        task_queue="google-ads-sync"
    )

    return SyncResponse(workflow_id=workflow_id, status="started")

@router.get("/workflows/{workflow_id}/status")
async def get_workflow_status(
    workflow_id: str,
    temporal: Client = Depends(get_temporal_client)
) -> dict:
    handle = temporal.get_workflow_handle(workflow_id)
    return await handle.query(AudienceSyncWorkflow.get_status)
```

---

*Analysis completed by multi-droid team: backend-architect, droid-api-specialist, worker*
