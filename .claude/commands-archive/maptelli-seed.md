---
name: maptelli-seed
description: Seed the Maptelli development database with 500+ realistic properties, AI analysis data, territories, and saved searches
---

# Maptelli Seed

## Purpose
Populates the development PostgreSQL/PostGIS database with realistic fixture data: 500+ properties distributed across four US metros, AI analysis records for every AI product, three example territories, and two saved searches with active alerts. Produces a deterministic, reproducible dataset that exercises all map layers and dashboard features without requiring real property data.

## Trigger Conditions
- Setting up a fresh development environment for the first time
- After running database migrations to a clean schema
- When the map or dashboard shows no data and the backend is confirmed running
- When a new AI product (e.g., LotWatch) is added and needs seed data for testing
- When the seed script itself is being created or modified

## Step-by-Step Execution

### 1. Read the existing models and schemas

Read these files before writing any seed data to ensure field names and types match exactly:
- `backend/app/models/property.py`
- `backend/app/models/territory.py`
- `backend/app/models/saved_search.py`
- `backend/app/core/database.py` — for the async session factory
- `backend/app/core/config.py` — for the DATABASE_URL setting

### 2. Create `backend/scripts/seed_properties.py`

The script runs standalone via `python seed_properties.py` from the `backend/scripts/` directory. It does not import the FastAPI app — only the SQLAlchemy models, session factory, and config.

**Metro coordinate centroids (lat, lon):**
```python
METROS = [
    # (name, center_lat, center_lon, count)
    ("Phoenix, AZ",  33.4484, -112.0740, 150),
    ("Dallas, TX",   32.7767,  -96.7970, 150),
    ("Denver, CO",   39.7392, -104.9903, 100),
    ("Atlanta, GA",  33.7490,  -84.3880, 100),
]
```

**Property generation — spread around each centroid:**
Use normally distributed offsets (stddev ~0.08 degrees ≈ 8 km radius):
```python
import random, math
def random_offset(stddev=0.08):
    return random.gauss(0, stddev)
```

**Type distribution:** 70% residential, 30% commercial — use `random.choices(['residential', 'commercial'], weights=[70, 30])`.

**PostGIS geometry:** Generate a small polygon (roughly 30m × 15m) from the lat/lon centroid. Use `ST_GeomFromText` with SRID 4326:
```python
from geoalchemy2.elements import WKTElement

def make_property_polygon(lat: float, lon: float) -> WKTElement:
    # delta degrees for ~30m × ~15m at mid-latitudes
    dlat = 0.000135   # ~15m
    dlon = 0.000270   # ~30m
    wkt = (
        f"POLYGON(("
        f"{lon - dlon} {lat - dlat}, "
        f"{lon + dlon} {lat - dlat}, "
        f"{lon + dlon} {lat + dlat}, "
        f"{lon - dlon} {lat + dlat}, "
        f"{lon - dlon} {lat - dlat}"
        f"))"
    )
    return WKTElement(wkt, srid=4326)
```

**Realistic price ranges by type:**
- residential: $180,000 – $850,000
- commercial: $400,000 – $3,200,000

### 3. Seed AI analysis data

For every property generated, create the corresponding analysis records.

**RoofIQ — condition distribution:**
```python
ROOFIQ_CONDITIONS = random.choices(
    ['excellent', 'good', 'fair', 'poor'],
    weights=[30, 40, 20, 10]
)
```
Realistic cost ranges by condition:
- excellent: repair $500–$2,000; replace $12,000–$18,000
- good: repair $1,500–$5,000; replace $14,000–$22,000
- fair: repair $4,000–$10,000; replace $16,000–$28,000
- poor: repair $8,000–$18,000; replace $20,000–$38,000

**SolarFit — score correlated with latitude:**
Lower latitudes (Phoenix, Dallas) get more sun. Score formula:
```python
def solar_score(lat: float) -> int:
    # Phoenix (33°) → ~85, Denver (40°) → ~72, Atlanta (33°) → ~80, Dallas (33°) → ~83
    base = max(40, 110 - int(lat * 0.8))
    jitter = random.randint(-8, 8)
    return max(0, min(100, base + jitter))
```

**DrivewayPro — condition distribution:**
```python
DRIVEWAY_CONDITIONS = random.choices(
    ['excellent', 'good', 'fair', 'poor'],
    weights=[20, 45, 25, 10]
)
```
Cost ranges: similar scale to RoofIQ but smaller (driveways cost less than roofs).

**PermitScope — permit history JSONB:**
```python
def random_permit_history() -> list[dict]:
    permit_types = ['roof_replacement', 'solar_install', 'addition', 'electrical', 'plumbing', 'hvac']
    count = random.randint(0, 5)
    return [
        {
            "permit_number": f"BP-{random.randint(2015, 2024)}-{random.randint(10000, 99999)}",
            "type": random.choice(permit_types),
            "year": random.randint(2015, 2024),
            "value": random.randint(2000, 75000),
            "status": random.choice(["finaled", "finaled", "active"])
        }
        for _ in range(count)
    ]
```

**Activity score:** `len(permit_history) * 18 + random.randint(0, 10)` capped at 100.

### 4. Seed example territories

Create three territories using downtown polygon coordinates. Use `ST_GeomFromText` with SRID 4326:

```python
TERRITORIES = [
    {
        "name": "Downtown Phoenix Core",
        "type": "polygon",
        "geometry": "POLYGON((-112.085 33.442, -112.063 33.442, -112.063 33.455, -112.085 33.455, -112.085 33.442))"
    },
    {
        "name": "Dallas Uptown",
        "type": "polygon",
        "geometry": "POLYGON((-96.810 32.790, -96.790 32.790, -96.790 32.805, -96.810 32.805, -96.810 32.790))"
    },
    {
        "name": "Denver LoDo",
        "type": "polygon",
        "geometry": "POLYGON((-105.005 39.748, -104.990 39.748, -104.990 39.758, -105.005 39.758, -105.005 39.748))"
    }
]
```

### 5. Seed saved searches

Create two saved searches with different filter combinations and active alert configurations:

```python
SAVED_SEARCHES = [
    {
        "name": "Phoenix Residential Under $400k",
        "filters": {
            "property_type": "residential",
            "max_price": 400000,
            "metro": "Phoenix, AZ",
            "roofiq_condition": ["good", "excellent"]
        },
        "alert_frequency": "daily",
        "alert_active": True
    },
    {
        "name": "Dallas High Solar Score",
        "filters": {
            "metro": "Dallas, TX",
            "min_solarfit_score": 75,
            "property_type": "residential"
        },
        "alert_frequency": "weekly",
        "alert_active": True
    }
]
```

### 6. Write the seed runner

The script uses `asyncio.run()` with an async function that:
1. Creates the async engine from `DATABASE_URL` env var
2. Drops and recreates PostGIS extension if needed: `CREATE EXTENSION IF NOT EXISTS postgis`
3. Inserts properties in batches of 50 using `session.bulk_save_objects()` or `session.execute(insert(...))`
4. Inserts analysis records in matching batches
5. Inserts territories
6. Inserts saved searches
7. Commits once at the end
8. Prints the seed summary

### 7. Run the script

```bash
cd /c/Users/Andrew/DEVELLO/maptelli/backend
python scripts/seed_properties.py
```

Confirm the output matches the Expected Output format. Then verify in the app: start the frontend dev server, open the map, and confirm properties appear in all four metros with colored RoofIQ markers.

## Files Involved

**READ**
- `backend/app/models/property.py`
- `backend/app/models/territory.py`
- `backend/app/models/saved_search.py`
- `backend/app/core/database.py`
- `backend/app/core/config.py`

**CREATE**
- `backend/scripts/seed_properties.py` — standalone seed script
- `backend/scripts/__init__.py` — empty init if directory is new

## Expected Output

```
=== Maptelli Development Seed ===

Connecting to database...
Seeding properties...
  Phoenix, AZ  →  150 properties
  Dallas, TX   →  150 properties
  Denver, CO   →  100 properties
  Atlanta, GA  →  100 properties

Seeding AI analysis data...
  RoofIQ:     500 records  (excellent: 153, good: 199, fair: 98, poor: 50)
  SolarFit:   500 records  (avg score: 79.3)
  DrivewayPro: 500 records
  PermitScope: 500 records (avg permits: 2.4)

Seeding territories...
  Downtown Phoenix Core
  Dallas Uptown
  Denver LoDo

Seeding saved searches...
  Phoenix Residential Under $400k  (alert: daily)
  Dallas High Solar Score          (alert: weekly)

=== Seed complete ===
  properties:    500
  territories:     3
  saved searches:  2
  total time:   4.2s
```

## Common Issues & Fixes

**`asyncpg` connection refused**
The PostgreSQL service must be running before the seed script executes. Start it with Docker: `docker compose up -d postgres` from the `infrastructure/` directory. Confirm `DATABASE_URL` is set in the environment or `.env` file.

**`postgis` extension not found**
Run `CREATE EXTENSION IF NOT EXISTS postgis;` in the database before inserting geometry columns. The seed script should include this as its first operation via `await session.execute(text("CREATE EXTENSION IF NOT EXISTS postgis"))`.

**`WKTElement` import error**
`WKTElement` is in `geoalchemy2.elements`. If the import fails, check that `geoalchemy2` is installed: `pip install geoalchemy2`. It must be in `backend/requirements.txt`.

**Seed script creates duplicate data on re-run**
Add a guard at the top: `result = await session.execute(select(func.count()).select_from(Property))` — if count > 0, print "Database already seeded. Use --force to reseed." and exit. With `--force`, truncate the relevant tables first.

**Properties not visible on map after seeding**
The frontend property search hits `/api/v1/properties/search` which uses cached Redis results. If the cache is warm from a previous empty-DB run, flush it: `redis-cli FLUSHDB` or restart the Redis container. The 5min TTL will naturally expire otherwise.

**Solar scores unexpectedly low for Phoenix**
Verify the `solar_score()` formula uses the property's actual `lat` value, not the metro centroid. Each property has a slightly offset lat from the centroid, which should produce a slightly varied score — a 1–2 point spread is expected.
