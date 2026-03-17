---
name: clickhouse-best-practices
description: ClickHouse best practices for TradeZone AI analytics — 28 rules covering schema design, query optimization, materialized views, and aggregation pipelines
---

# ClickHouse Best Practices

ClickHouse for TradeZone AI analytics — column-oriented storage for permit volume trends, contractor concentration data, and lead scoring aggregations.

## Overview

ClickHouse agent skills extend AI coding agents with ClickHouse database expertise, following the open specification at agentskills.io. 28 best-practice rules are organized by impact level.

**Installation:** `npx skills add clickhouse/agent-skills`

## When to Apply

- Creating or optimizing ClickHouse tables for TradeZone AI analytics
- Designing data pipelines for permit volume and contractor data
- Implementing lead scoring aggregation queries
- Reviewing schemas, query plans, or insert patterns
- Handling deduplication and update patterns

## Critical Priority Rules

### 1. Primary Key Selection

Primary keys in ClickHouse are **not** unique constraints — they define the sort order and determine query performance.

```sql
-- Good: order by columns used in WHERE clauses, low-to-high cardinality
CREATE TABLE permit_events (
    date        Date,
    territory_id LowCardinality(String),
    permit_type  LowCardinality(String),
    property_id  String,
    contractor   String,
    valuation    Float64,
    created_at   DateTime
) ENGINE = MergeTree()
PARTITION BY toYYYYMM(date)
ORDER BY (territory_id, date, permit_type);

-- Bad: high-cardinality UUID first in ORDER BY
-- ORDER BY (property_id, date)  -- property_id UUID kills range scan efficiency
```

**Rule:** Order by columns used most in WHERE filters, lowest cardinality first.

### 2. Data Types

```sql
-- Use LowCardinality for columns with < 1000 distinct values
territory_id    LowCardinality(String),
permit_type     LowCardinality(String),
status          LowCardinality(String),

-- Use appropriate numeric types (avoid oversizing)
valuation       Float64,          -- not Decimal128 unless precision required
year_built      UInt16,           -- not Int64 for a 4-digit year
condition_score UInt8,            -- 0-100 score fits UInt8

-- Nullable only when truly nullable (has overhead)
contractor      Nullable(String), -- contractor may be unknown
```

### 3. JOIN Optimization

```sql
-- Good: put the larger table on the left
SELECT p.property_id, t.name, COUNT(pe.permit_id) AS permit_count
FROM permit_events pe   -- large table LEFT
JOIN territories t ON pe.territory_id = t.id    -- small table RIGHT
JOIN properties p ON pe.property_id = p.id
WHERE pe.date >= today() - INTERVAL 90 DAY
GROUP BY p.property_id, t.name;

-- Use IN instead of JOIN for simple lookups
SELECT * FROM permit_events
WHERE territory_id IN (SELECT id FROM territories WHERE user_id = 'abc');
```

### 4. Insert Batching

```sql
-- Good: batch inserts of 10,000-100,000 rows
-- Bad: inserting row-by-row
```

```python
# backend: batch via buffer table or async inserts
async def batch_insert_permits(permits: list[dict]):
    """Buffer inserts — never insert row by row into ClickHouse."""
    if len(permits) < 1000:
        # Buffer in Redis, flush when threshold reached
        await redis.rpush("permit_insert_buffer", *[json.dumps(p) for p in permits])
    else:
        await ch_client.execute(
            "INSERT INTO permit_events VALUES",
            permits
        )
```

Use `async_insert = 1` setting to let ClickHouse buffer small inserts server-side.

### 5. Avoid Mutations

```sql
-- Bad: ALTER TABLE ... UPDATE/DELETE is expensive (full file rewrite)
ALTER TABLE permit_events UPDATE status = 'cancelled' WHERE permit_id = 'xxx';

-- Good: Use ReplacingMergeTree for upserts
CREATE TABLE permit_events (
    permit_id   String,
    status      LowCardinality(String),
    updated_at  DateTime,
    -- ... other columns
    version     UInt64  -- use unix timestamp or incrementing counter
) ENGINE = ReplacingMergeTree(version)
ORDER BY permit_id;

-- Insert new version — old will be deduplicated at merge time
INSERT INTO permit_events SELECT ..., now() AS updated_at, toUnixTimestamp(now()) AS version;
```

## High Priority Rules

### Partitioning

```sql
-- Partition time-series data by month
PARTITION BY toYYYYMM(date)

-- Partition large lookup tables by first char for even distribution
PARTITION BY substring(territory_id, 1, 1)
```

### Materialized Views for Pre-Aggregation

```sql
-- Pre-aggregate permit counts by territory + month
CREATE MATERIALIZED VIEW permit_monthly_mv
ENGINE = AggregatingMergeTree()
PARTITION BY toYYYYMM(month)
ORDER BY (territory_id, month, permit_type)
AS SELECT
    territory_id,
    toStartOfMonth(date)      AS month,
    permit_type,
    countState()              AS permit_count,
    sumState(valuation)       AS total_valuation
FROM permit_events
GROUP BY territory_id, month, permit_type;

-- Query the materialized view
SELECT
    territory_id,
    month,
    countMerge(permit_count)    AS permits,
    sumMerge(total_valuation)   AS total_value
FROM permit_monthly_mv
WHERE month >= toStartOfMonth(today() - INTERVAL 12 MONTH)
GROUP BY territory_id, month;
```

### Async Inserts

```sql
-- Enable server-side buffering for small-batch inserts
SET async_insert = 1;
SET wait_for_async_insert = 0;
```

## Medium Priority Rules

### JSON Usage

```sql
-- Avoid storing raw JSON blobs — extract fields at insert time
-- If JSON is unavoidable, use JSONExtract functions
SELECT JSONExtractString(metadata, 'contractor_license') FROM permit_events;

-- Better: define concrete columns and insert structured data
```

## FastAPI Integration

```python
# backend/app/core/clickhouse.py
from clickhouse_driver.asyncio import Client as AsyncClient
import os

ch_client = AsyncClient(
    host=os.environ["CLICKHOUSE_HOST"],
    port=int(os.environ.get("CLICKHOUSE_PORT", 9000)),
    user=os.environ.get("CLICKHOUSE_USER", "default"),
    password=os.environ.get("CLICKHOUSE_PASSWORD", ""),
    database=os.environ.get("CLICKHOUSE_DB", "maptelli"),
)

async def query_permit_velocity(territory_id: str, days: int = 90):
    result = await ch_client.execute(
        """
        SELECT
            toStartOfWeek(date) AS week,
            countMerge(permit_count) AS permits
        FROM permit_monthly_mv
        WHERE territory_id = %(territory_id)s
          AND date >= today() - INTERVAL %(days)s DAY
        GROUP BY week
        ORDER BY week DESC
        """,
        {"territory_id": territory_id, "days": days}
    )
    return result
```

## Environment Variables

```
CLICKHOUSE_HOST=localhost
CLICKHOUSE_PORT=9000
CLICKHOUSE_USER=default
CLICKHOUSE_PASSWORD=
CLICKHOUSE_DB=maptelli
```

## Dependencies

```
clickhouse-driver[asyncio]>=0.2.7
```

## References

- Docs: https://clickhouse.com/docs
- agentskills.io spec: https://agentskills.io
- License: Apache 2.0
