---
name: tinybird-analytics
description: Real-time analytics pipelines for TradeZone AI and platform dashboards — ingest Maptelli events and serve fast recharts-ready endpoints
---

# Tinybird Analytics

Real-time analytics for TradeZone AI and platform dashboards. Ingest Maptelli events into Tinybird and serve fast analytics endpoints that feed recharts components directly.

---
name: tinybird
description: Tinybird file formats, SQL rules, optimization patterns, and best practices for datasources, pipes, endpoints, and materialized views.
---

## When to Apply

- Creating or updating Tinybird resources (`.datasource`, `.pipe`, `.connection`)
- Writing or optimizing SQL queries for analytics
- Designing endpoint schemas and data models
- Working with materialized views or copy pipes
- Implementing deduplication patterns
- Replacing heavy PostGIS aggregation queries for the analytics dashboard

## Core Principles

- **Project local files are the source of truth.**
- SQL is SELECT-only with Tinybird templating rules and strict parameter handling.
- Use MergeTree by default; AggregatingMergeTree for materialized targets.
- Filter early, select only needed columns, push complex work later in the pipeline.

## Maptelli Event Schema

```sql
-- datasources/maptelli_events.datasource
SCHEMA >
    `timestamp`        DateTime `json:$.timestamp`,
    `event_type`       LowCardinality(String) `json:$.event_type`,
    `user_id`          String `json:$.user_id`,
    `property_id`      String `json:$.property_id`,
    `territory_id`     String `json:$.territory_id`,
    `search_id`        String `json:$.search_id`,
    `audience_id`      String `json:$.audience_id`,
    `metadata`         String `json:$.metadata`

ENGINE "MergeTree"
ENGINE_PARTITION_KEY "toYYYYMM(timestamp)"
ENGINE_SORTING_KEY "timestamp, event_type, user_id"
```

**Event types to ingest:**
- `property_view`, `property_analysis_requested`, `property_compared`
- `territory_saved`, `territory_properties_queried`
- `saved_search_created`, `alert_triggered`, `alert_email_sent`
- `audience_synced`, `google_ads_connected`

## Key Pipes

### Permit Velocity by Territory

```sql
-- pipes/permit_velocity_by_territory.pipe
NODE permit_velocity
SQL >
    SELECT
        territory_id,
        countMerge(permit_count)     AS total_permits,
        toStartOfWeek(timestamp)     AS week
    FROM permit_events_mv
    WHERE
        timestamp >= now() - INTERVAL 90 DAY
        {% if defined(territory_id) %}
        AND territory_id = {{ String(territory_id) }}
        {% end %}
    GROUP BY territory_id, week
    ORDER BY week DESC
```

### Property Analysis Coverage

```sql
-- pipes/analysis_coverage.pipe
NODE coverage_rates
SQL >
    SELECT
        toStartOfDay(timestamp)     AS day,
        countIf(event_type = 'roofiq_completed')      AS roofiq_count,
        countIf(event_type = 'solarfit_completed')    AS solarfit_count,
        countIf(event_type = 'drivewaypro_completed') AS drivewaypro_count,
        countIf(event_type = 'permitscope_completed') AS permitscope_count,
        count()                                        AS total_analyses
    FROM maptelli_events
    WHERE timestamp >= now() - INTERVAL 30 DAY
    GROUP BY day
    ORDER BY day DESC
```

### Alert Engagement Metrics

```sql
-- pipes/alert_engagement.pipe
NODE alert_metrics
SQL >
    SELECT
        search_id,
        countIf(event_type = 'alert_triggered')    AS triggers,
        countIf(event_type = 'alert_email_sent')   AS emails_sent,
        countIf(event_type = 'alert_email_opened') AS emails_opened,
        max(timestamp)                              AS last_triggered
    FROM maptelli_events
    WHERE event_type IN ('alert_triggered', 'alert_email_sent', 'alert_email_opened')
    {% if defined(user_id) %}
    AND user_id = {{ String(user_id) }}
    {% end %}
    GROUP BY search_id
```

## Ingestion from FastAPI

```python
# backend/app/services/tinybird_service.py
import httpx
import os
from datetime import datetime

TINYBIRD_TOKEN = os.environ["TINYBIRD_API_KEY"]
TINYBIRD_HOST = "https://api.tinybird.co"

async def ingest_event(event_type: str, **kwargs):
    """Send a Maptelli platform event to Tinybird."""
    payload = {
        "timestamp": datetime.utcnow().isoformat(),
        "event_type": event_type,
        **kwargs
    }
    async with httpx.AsyncClient() as client:
        await client.post(
            f"{TINYBIRD_HOST}/v0/events?name=maptelli_events",
            headers={"Authorization": f"Bearer {TINYBIRD_TOKEN}"},
            json=payload,
        )
```

## Serving Endpoints to Frontend

Tinybird REST endpoints feed directly into recharts components in the analytics dashboard:

```typescript
// frontend/lib/api/analytics.ts
export async function getPermitVelocity(territoryId: string) {
  const res = await fetch(
    `https://api.tinybird.co/v0/pipes/permit_velocity_by_territory.json?territory_id=${territoryId}`,
    { headers: { Authorization: `Bearer ${process.env.TINYBIRD_PUBLIC_TOKEN}` } }
  );
  return res.json(); // { data: [...], meta: [...] }
}
```

## Optimization Rules

- Use `LowCardinality(String)` for columns with fewer than 1000 distinct values (event_type, status fields)
- Partition by month (`toYYYYMM(timestamp)`) for time-series tables
- Sort key should order by columns used most frequently in WHERE clauses
- Use materialized views (`AggregatingMergeTree`) to pre-aggregate heavy metrics
- Always filter by time range first before other conditions

## Environment Variables

```
TINYBIRD_API_KEY=p.xxxxxxxx          # server-side ingestion + admin
NEXT_PUBLIC_TINYBIRD_TOKEN=p.xxxxxx  # client-side read-only token
```

## References

- Docs: https://www.tinybird.co/docs
- CLI: `pip install tinybird-cli`
- Rule files: `rules/project-files.md`, `rules/sql.md`, `rules/endpoint-optimization.md`
