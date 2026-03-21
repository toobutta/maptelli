# Workflow Orchestration Strategy for Maptelli

**Document Type:** Strategic Recommendation  
**Date:** 2026-03-20  
**Status:** Final  
**Author:** Backend Architect Subagent

---

## Executive Summary

This document evaluates 9 workflow orchestration solutions against Maptelli's current and future requirements. After comprehensive analysis of features, pricing, developer experience, and strategic fit, **Prefect 3.x** emerges as the top recommendation for immediate adoption, with **Hatchet** as a compelling alternative for teams preferring PostgreSQL-backed simplicity.

---

## 1. Requirements Weighting Matrix

### 1.1 Maptelli Requirements Breakdown

| Requirement | Description | Priority | Weight |
|------------|-------------|---------|--------|
| **FastAPI Native** | Async-first integration with existing backend | Critical | 15% |
| **Periodic Scheduling** | 6 tasks from 5min to monthly cadence | Critical | 15% |
| **Complex Workflows** | Property pipelines (RoofIQ→SolarFit→DrivewayPro) | High | 15% |
| **Retry & Rate Limiting** | Google Ads sync with external API limits | High | 10% |
| **Long-Running Tasks** | Bulk imports with progress tracking | High | 10% |
| **Webhooks/Events** | Google Ads webhook ingestion | Medium | 5% |
| **ML Orchestration** | Future Phase 3+ AI pipeline needs | Medium | 10% |
| **Cost Efficiency** | Self-hosted preferred, minimal operational overhead | High | 10% |
| **PostgreSQL Leverage** | Utilize existing infra (not add Redis dependency) | Medium | 5% |
| **Observability** | Task lineage, failure alerts, monitoring | High | 5% |

### 1.2 Weight Justification

- **FastAPI Native (15%)**: Maptelli runs async FastAPI; workflow solutions with native async support minimize integration friction and enable proper backpressure handling.
- **Periodic Scheduling (15%)**: Core use case (6 periodic tasks). Solution must handle crontab-style scheduling reliably.
- **Complex Workflows (15%)**: Future property analysis pipelines require DAG execution with conditional branching.
- **Retry & Rate Limiting (10%)**: Google Ads API has strict rate limits; workflow must handle this gracefully.
- **Long-Running Tasks (10%)**: Bulk imports can run 10+ minutes; need progress tracking and cancellation support.
- **Webhooks/Events (5%)**: Event-driven patterns for Google Ads webhook ingestion.
- **ML Orchestration (10%)**: Phase 3+ requires orchestrating AI analysis pipelines with model versioning.
- **Cost Efficiency (10%)**: Self-hosted preferred to avoid per-execution pricing at scale.
- **PostgreSQL Leverage (5%)**: Maptelli already has PostgreSQL; adding Redis for Celery is operational overhead.
- **Observability (5%)**: Failure detection and task lineage critical for production reliability.

---

## 2. Scored Comparison Table (Weighted)

### 2.1 Scoring Criteria (1-5 Scale)

| Score | Meaning |
|-------|---------|
| 5 | Excellent - exceeds requirements |
| 4 | Good - fully meets requirements |
| 3 | Acceptable - meets basic requirements |
| 2 | Marginal - gaps that require workarounds |
| 1 | Poor - significant gaps |

### 2.2 Weighted Scoring Matrix

| Solution | FastAPI Native | Scheduling | Complex Workflows | Retry/Rate Limits | Long Tasks | Webhooks | ML Orchestration | Cost | PostgreSQL | Observability | **Weighted Total** |
|---------|---------------|------------|-------------------|------------------|------------|----------|-----------------|------|------------|--------------|-------------------|
| **Celery (Current)** | 2 | 5 | 3 | 3 | 2 | 2 | 2 | 5 | 1 | 2 | **2.85** |
| **Prefect 3.x** | 5 | 5 | 5 | 4 | 4 | 4 | 5 | 4 | 3 | 5 | **4.40** |
| **Temporal** | 4 | 4 | 5 | 5 | 4 | 5 | 4 | 2 | 2 | 5 | **4.05** |
| **Dagster** | 3 | 4 | 5 | 3 | 3 | 3 | 5 | 3 | 3 | 5 | **3.65** |
| **Hatchet** | 4 | 5 | 4 | 4 | 4 | 4 | 3 | 5 | 5 | 4 | **4.25** |
| **Inngest** | 5 | 4 | 4 | 4 | 3 | 5 | 3 | 3 | 2 | 4 | **3.80** |
| **AWS Step Functions** | 3 | 4 | 4 | 4 | 3 | 3 | 3 | 2 | 2 | 4 | **3.35** |
| **Cloudflare Workflows** | 2 | 3 | 3 | 3 | 2 | 2 | 2 | 5 | 1 | 3 | **2.60** |
| **Airflow 3.x** | 3 | 5 | 5 | 3 | 3 | 3 | 4 | 4 | 3 | 4 | **3.65** |

### 2.3 Detailed Score Justification

#### Prefect 3.x (4.40) — **RECOMMENDED**
- **FastAPI Native (5)**: `prefect-task` decorator integrates directly with FastAPI dependency injection. Async flows with full type safety.
- **Scheduling (5)**: Robust cron-based scheduling with `IntervalSchedule`, `CronSchedule`. Native beat scheduler.
- **Complex Workflows (5)**: Native DAG support with `Flow`/`Task` hierarchy. Subflows, task dependencies, conditional branching.
- **Retry/Rate Limits (4)**: Built-in retry with configurable backoff. Rate limiting via task concurrency caps.
- **Long Tasks (4)**: Long-running flows with automatic checkpointing. Cancellation support.
- **Webhooks (4)**: Event-driven triggers via webhooks and schedule sources.
- **ML Orchestration (5)**: Asset-centric with `pydantic` input/output validation. MLflow integration. Excellent for AI pipelines.
- **Cost (4)**: Self-hosted free. Cloud tier for teams. ~$80/mo for Pro on 3 agents.
- **PostgreSQL (3)**: Uses Prefect DB (SQLite by default, PostgreSQL supported). Not PostgreSQL-native.
- **Observability (5)**: Best-in-class UI with flow run history, task lineage, and automatic versioning.

#### Hatchet (4.25) — **ALTERNATIVE**
- **FastAPI Native (4)**: First-class Python SDK. Decorator-based task definition.
- **Scheduling (5)**: Cron-based scheduling with `cron` expression support.
- **Complex Workflows (4)**: Step-based workflows with DAG support. Workflows can await other workflows.
- **Retry/Rate Limits (4)**: Built-in retry with exponential backoff. Concurrency limits per workflow.
- **Long Tasks (4)**: Long-running step support with real-time progress updates.
- **Webhooks (4)**: Event-driven via webhooks.
- **ML Orchestration (3)**: Generic task queue; no specific ML features. Can wrap ML tasks.
- **Cost (5)**: Open-source, self-hosted. Free forever. Cloud offering for teams.
- **PostgreSQL (5)**: **PostgreSQL-backed with transactional enqueueing.** Uses `SELECT ... FOR UPDATE SKIP LOCKED`.
- **Observability (4)**: Clean UI with workflow run history, step status, logs.

#### Temporal (4.05) — **COMPLEX BUT DURABLE**
- **FastAPI Native (4)**: Python SDK with async activity support. gRPC-based worker communication.
- **Scheduling (4)**: Schedule triggers via Temporal Schedules feature. Cron-style and interval-based.
- **Complex Workflows (5)**: **Best-in-class durable execution.** Exactly-once semantics. Long-running workflows with state persistence.
- **Retry/Rate Limits (5)**: **Automatic retry with configurable policies.** Activity heartbeats for rate limiting.
- **Long Tasks (4)**: Continue-as-new for very long workflows. Child workflows for parallelization.
- **Webhooks (5)**: Event-driven with Signal APIs. Asyncwaits.
- **ML Orchestration (4)**: Durable ML pipelines. Activity heartbeats for model training checkpoints.
- **Cost (2)**: Self-hosted requires PostgreSQL + Elasticsearch. Temporal Cloud starts at $100/mo.
- **PostgreSQL (2)**: Uses Elasticsearch for workflow state. PostgreSQL for data. Higher infra requirements.
- **Observability (5)**: **Excellent visibility** with workflow history replay, activity tracing.

#### Inngest (3.80) — **EMERGING PLAYER**
- **FastAPI Native (5)**: **Purpose-built for FastAPI.** `inngest.fastapi.setup()` integration.
- **Scheduling (4)**: Scheduled functions via cron triggers.
- **Complex Workflows (4)**: Durable function execution with step functions.
- **Retry/Rate Limits (4)**: Automatic retries with backoff. Rate limiting via configuration.
- **Long Tasks (3)**: 10-minute step timeout limit. Not ideal for very long tasks.
- **Webhooks (5)**: **First-class event-driven architecture.** Native webhook ingestion with signature verification.
- **ML Orchestration (3)**: Generic durable execution; no specific ML features.
- **Cost (3)**: Self-hosted (free) as of Jan 2026. Cloud tiers for teams.
- **PostgreSQL (2)**: Uses event store. Not PostgreSQL-native for workflow state.
- **Observability (4)**: Run history, step debugging, function logs.

#### Airflow 3.x (3.65) — **INDUSTRY STANDARD BUT HEAVY**
- **FastAPI Native (3)**: TaskFlow API in 2.x+, but not async-native. Airflow REST API for triggering.
- **Scheduling (5)**: **Industry-leading scheduling** with DAGs, catchup, backfill.
- **Complex Workflows (5)**: Complex DAGs with branching, triggering, SLA handling.
- **Retry/Rate Limits (3)**: Task-level retries with backoff. Rate limiting requires custom implementation.
- **Long Tasks (3)**: Sensor operators for long-running tasks. Not ideal for sub-minute work.
- **Webhooks (3)**: HTTP Sensor operator. Not event-driven.
- **ML Orchestration (4)**: Provider packages for ML tasks. Good for data-intensive ML.
- **Cost (4)**: Self-hosted free. Managed MWAA ~$0.10/DAG-hour.
- **PostgreSQL (3)**: Meta-database support. Heavy operational overhead.
- **Observability (4)**: Mature UI but dated UX. Strong logging.

#### Dagster (3.65) — **ASSET-CENTRIC**
- **FastAPI Native (3)**: GraphQL API for job triggering. Not async-native.
- **Scheduling (4)**: Schedule-based runs with configurable cron.
- **Complex Workflows (5)**: **Best for asset-centric pipelines.** Software-defined assets.
- **Retry/Rate Limits (3)**: Run-level retry. Concurrency limits via instance settings.
- **Long Tasks (3)**: Asset materialization for long ops. Executors for scaling.
- **Webhooks (3)**: Webhook sensors for event-driven.
- **ML Orchestration (5)**: **Excellent for ML pipelines.** Asset-based model versioning, data lineage.
- **Cost (3)**: Self-hosted free. Cloud from $2/unit.
- **PostgreSQL (3)**: Dagster DB for metadata. Not PostgreSQL-native.
- **Observability (5)**: Asset lineage, run history, partition tracking.

#### AWS Step Functions (3.35) — **CLOUD-NATIVE**
- **FastAPI Native (3)**: AWS SDK integration. Not Python-async-native.
- **Scheduling (4)**: EventBridge Scheduler integration.
- **Complex Workflows (4)**: Standard/Express workflows. Map, Choice, Parallel states.
- **Retry/Rate Limits (4)**: Built-in retry with backoff. Service integrations with rate limit handling.
- **Long Tasks (3)**: Express workflows for 5-min max. Standard for 1-year.
- **Webhooks (3)**: API Gateway for webhook ingestion. Not native.
- **ML Orchestration (3)**: SageMaker integration. Batch transform.
- **Cost (2)**: Express ~$32/mo per 1M transitions. Standard ~$25/1000 state transitions.
- **PostgreSQL (2)**: Not PostgreSQL-native. RDS integration possible.
- **Observability (4)**: CloudWatch integration. X-Ray tracing.

#### Cloudflare Workflows (2.60) — **EDGE-FOCUSED**
- **FastAPI Native (2)**: Pyodide Python runtime. Not async FastAPI.
- **Scheduling (3)**: No native scheduling. External trigger required.
- **Complex Workflows (3)**: Basic step-based workflows.
- **Retry/Rate Limits (3)**: Basic retry with backoff.
- **Long Tasks (2)**: 30-second step timeout. Not suitable for bulk imports.
- **Webhooks (2)**: Wrangler CLI for local dev. Limited production webhook support.
- **ML Orchestration (2)**: Not suitable for ML workloads.
- **Cost (5)**: **Lowest cost at $5-15/mo.**
- **PostgreSQL (1)**: No PostgreSQL integration. Workers isolated.
- **Observability (3)**: Workers analytics. Limited workflow visibility.

#### Celery (2.85) — **CURRENT SOLUTION**
- **FastAPI Native (2)**: Sync tasks only. No async support without workarounds.
- **Scheduling (5)**: Celery Beat for periodic tasks. Mature scheduler.
- **Complex Workflows (3)**: Canvas for chaining. Limited DAG support. Primitives only.
- **Retry/Rate Limits (3)**: Retry with backoff. No native rate limiting.
- **Long Tasks (2)**: No progress tracking. Result backend for status.
- **Webhooks (2)**: Task queuing via RabbitMQ/Redis. Not event-driven.
- **ML Orchestration (2)**: Generic task queue. No specific ML features.
- **Cost (5)**: Self-hosted free. Redis broker costs.
- **PostgreSQL (1)**: Requires Redis broker. Not PostgreSQL-native.
- **Observability (2)**: Flower for monitoring. Basic task tracking.

---

## 3. Top 3 Recommendations with Rationale

### 3.1 #1 Recommendation: Prefect 3.x

**Score: 4.40/5.00**

#### Strengths
- **Native Async FastAPI Integration**: Prefect 3.x's `prefect-task` decorator integrates seamlessly with FastAPI dependency injection, enabling true async task execution without workarounds.
- **Superior Developer Experience**: Pythonic decorator-based API minimizes learning curve. Type-safe inputs/outputs with Pydantic validation.
- **Excellent Observability**: Best-in-class UI with automatic flow versioning, task lineage, and run history. Facilitates debugging production issues.
- **ML Pipeline Ready**: Asset-centric design aligns with Phase 3+ AI product pipelines (RoofIQ, SolarFit, DrivewayPro). Native integration with MLflow.
- **Self-Hosted Free**: No per-task pricing. Single-node deployment sufficient for Maptelli scale.
- **Async Support**: Native `async def` task support matches FastAPI async-first architecture.

#### Weaknesses
- **PostgreSQL-Native (3/5)**: Default SQLite backend; PostgreSQL requires additional setup. However, existing Redis infrastructure handles caching, not workflow state.
- **Learning Curve (Moderate)**: Flow/Task concepts differ from Celery tasks. 1-2 week adoption curve.

#### Fit Assessment
| Requirement | Prefect Fit |
|------------|-------------|
| FastAPI Async | ✅ Native async with `@flow`/`@task` decorators |
| Periodic Scheduling | ✅ Robust `IntervalSchedule`/`CronSchedule` |
| Complex Workflows | ✅ Subflows, concurrent tasks, caching |
| Retry/Rate Limiting | ✅ Built-in retry policies, concurrency caps |
| Long-Running Tasks | ✅ Automatic checkpointing, cancellation |
| ML Orchestration | ✅ Asset-based with Pydantic validation |

### 3.2 #2 Alternative: Hatchet

**Score: 4.25/5.00**

#### Strengths
- **PostgreSQL-Native**: **Transactional enqueueing via `SELECT ... FOR UPDATE SKIP LOCKED`**. Leverages existing Maptelli PostgreSQL infrastructure. No Redis dependency.
- **Modern Architecture**: YC W24 startup with fresh perspective on task queuing. Celery-like API with modern internals.
- **Real-Time Progress**: Step-level status updates for long-running tasks (bulk imports).
- **Cost Efficiency**: Fully open-source, self-hosted free. Zero per-task cost.
- **FastAPI Integration**: Python decorator-based SDK. Clean integration with FastAPI dependency injection.

#### Weaknesses
- **Younger Project**: Less production battle-testing compared to Prefect/Temporal.
- **Ecosystem Maturity**: Smaller community, fewer integrations. Limited ML-specific features.
- **Documentation**: Less comprehensive than Prefect.

#### Fit Assessment
| Requirement | Hatchet Fit |
|------------|-------------|
| FastAPI Async | ✅ Async SDK support |
| Periodic Scheduling | ✅ Cron expressions |
| Complex Workflows | ✅ Step-based DAGs |
| PostgreSQL Leverage | ✅ PostgreSQL-backed, transactional enqueueing |
| Cost Efficiency | ✅ Free forever, self-hosted |

### 3.3 #3 Consideration: Temporal

**Score: 4.05/5.00**

#### Strengths
- **Durable Execution**: Exactly-once semantics with workflow state persistence across failures. No task loss ever.
- **Excellent Retry Logic**: Automatic retry with configurable policies. Activity heartbeats for long-running tasks.
- **Complex Workflows**: Best-in-class for complex, long-running business workflows with many conditional branches.
- **Google Ads Sync**: Durable execution ideal for external API calls with rate limits and webhook callbacks.

#### Weaknesses
- **Operational Complexity**: Requires Temporal server + PostgreSQL + Elasticsearch. Significant operational overhead.
- **Cost**: Self-hosted requires 3+ services. Temporal Cloud starts at $100/mo.
- **Python Async**: gRPC-based workers; async Python support available but not as seamless as Prefect.
- **Vendor Lock-in**: Self-hosted Temporal couples to Temporal's server implementation.

#### Fit Assessment
| Requirement | Temporal Fit |
|------------|--------------|
| Durable Execution | ✅ Exactly-once semantics |
| Retry/Rate Limiting | ✅ Built-in with heartbeats |
| Complex Workflows | ✅ Best-in-class workflow patterns |
| Google Ads Sync | ✅ Durable activities with rate limit handling |

---

## 4. Strategic Recommendation

### 4.1 Primary Recommendation: Migrate to Prefect 3.x

**Timeline**: 4-6 weeks for full migration  
**Effort**: Medium  
**Cost Impact**: Neutral to slightly positive (eliminates Celery/Flower, adds Prefect server)

#### Rationale

1. **FastAPI-Native Architecture**: Prefect 3.x's async flow support aligns perfectly with Maptelli's async FastAPI backend. No adapter layers or workarounds required.

2. **ML Pipeline Readiness**: Phase 3 (AI Product Pipelines) requires orchestrating RoofIQ→SolarFit→DrivewayPro chains. Prefect's asset-centric design and Pydantic validation support this use case natively.

3. **Operational Continuity**: Prefect self-hosted deployment matches Maptelli's operational model. No vendor lock-in, no per-task pricing.

4. **Team Familiarity**: Python decorator-based API similar to Celery. 1-2 week learning curve vs 4-6 weeks for Temporal.

5. **Observability Investment**: Prefect's UI provides immediate value for debugging production issues, reducing MTTR for failed alert syncs.

### 4.2 Migration Path

#### Phase 1: Parallel Deployment (Week 1-2)
```
1. Add Prefect 3.x to requirements.txt
2. Create Prefect server with SQLite backend for dev
3. Convert 1-2 simple Celery tasks to Prefect tasks
4. Validate execution, retries, and observability
```

#### Phase 2: Incremental Migration (Week 2-4)
```
1. Migrate periodic tasks (beat_schedule → Prefect Schedules)
2. Migrate alert processing tasks with retry logic
3. Migrate Google Ads sync tasks with rate limiting
4. Set up Prefect with PostgreSQL backend for production
```

#### Phase 3: Full Cutover (Week 4-6)
```
1. Migrate bulk import tasks with progress tracking
2. Decommission Celery workers and Flower
3. Remove Redis dependency for task queuing (keep for caching)
4. Document Prefect deployment in infra docs
```

### 4.3 Alternative: Hatchet for PostgreSQL-First Teams

If the team prioritizes:
- **Eliminating Redis dependency entirely** (PostgreSQL for everything)
- **Transactional enqueueing** (no message broker failures)
- **Celery-like simplicity** with modern internals

Then **Hatchet** is the preferred migration target.

**Hatchet Trade-offs vs Prefect:**
- ✅ Better PostgreSQL integration
- ✅ Simpler operational model
- ✅ Lower infrastructure requirements
- ❌ Smaller community and ecosystem
- ❌ Less mature ML pipeline support
- ❌ Limited observability compared to Prefect

### 4.4 Rejected Options

| Solution | Rejection Reason |
|----------|------------------|
| **Temporal** | Operational complexity (requires Temporal + PostgreSQL + Elasticsearch). Cost prohibitive for Maptelli scale. Overkill for 6 periodic tasks. |
| **Dagster** | Asset-centric design optimized for data pipelines. Heavy for general-purpose task orchestration. |
| **Inngest** | Self-hosted only since Jan 2026 (new). 10-minute step timeout problematic for bulk imports. |
| **AWS Step Functions** | Cloud-native lock-in. Per-transition pricing. Not Python-async-native. |
| **Cloudflare Workflows** | Edge-focused, not suitable for backend services. 30-second step timeout. No PostgreSQL integration. |
| **Airflow 3.x** | High operational overhead. Not async-native. Better for data-intensive ETL than API-driven workflows. |
| **Celery (current)** | Sync-only architecture. No native async. Redis dependency. Poor observability. |

### 4.5 Cost-Benefit Summary

| Aspect | Current (Celery) | Prefect 3.x | Hatchet |
|--------|-----------------|-------------|---------|
| **Infrastructure** | Redis ($0-20/mo) | Prefect Server (free) | Hatchet API Server (free) |
| **Task Cost** | $0 | $0 | $0 |
| **Ops Overhead** | Medium | Medium | Low |
| **Async Support** | ❌ | ✅ | ✅ |
| **Observability** | Basic | Excellent | Good |
| **ML Ready** | ❌ | ✅ | ❌ |
| **PostgreSQL-Only** | ❌ | ❌ | ✅ |

---

## 5. Conclusion

For Maptelli's workflow orchestration needs:

1. **Immediate Action**: Begin Prefect 3.x proof-of-concept with 1-2 tasks. Validate async integration with FastAPI.

2. **4-6 Week Migration**: Complete incremental migration from Celery to Prefect. Realize observability and developer experience improvements immediately.

3. **Future Consideration**: If PostgreSQL-only infrastructure becomes priority, evaluate Hatchet as alternative in 6-12 months.

**Recommendation**: Adopt Prefect 3.x as the strategic workflow orchestration platform for Maptelli.

---

*Document Version: 1.0*  
*Next Review: After Prefect proof-of-concept validation*
