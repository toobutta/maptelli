---
name: docker-stack
description: Bring up, inspect, and tear down the full Maptelli Docker Compose stack (PostgreSQL/PostGIS, Redis, tile server, backend, frontend)
---

# Docker Stack — Maptelli Full Stack Management

Manage the complete Maptelli development and infrastructure stack via Docker Compose.

## Stack Components

| Service | Image | Port | Purpose |
|---|---|---|---|
| `postgres` | postgis/postgis:15-3.3 | 5432 | Primary database with PostGIS extension |
| `redis` | redis:7-alpine | 6379 | Cache + Celery broker |
| `tile-server` | maptiler/tileserver-gl | 8080 | Vector tile serving |
| `backend` | local build | 8000 | FastAPI app |
| `celery-worker` | local build | — | Celery async task worker |
| `celery-beat` | local build | — | Celery periodic task scheduler |
| `frontend` | local build | 3000 | Next.js app |

## Bring Up

```bash
# Full stack (detached)
cd infrastructure/map-server
docker compose up -d

# Or from project root if a root-level compose exists
docker compose up -d

# Bring up only infrastructure (DB + Redis + tile server), run app locally
docker compose up -d postgres redis tile-server
```

## Bring Down

```bash
# Stop and remove containers (keep volumes)
docker compose down

# Stop, remove containers AND volumes (full reset — loses all DB data)
docker compose down -v

# Stop without removing containers
docker compose stop
```

## Status and Logs

```bash
# Check all service health
docker compose ps

# Tail logs for all services
docker compose logs -f

# Tail logs for a specific service
docker compose logs -f backend
docker compose logs -f celery-worker
docker compose logs -f postgres

# Check a specific container's resource usage
docker stats
```

## Database Operations

```bash
# Connect to PostgreSQL interactively
docker compose exec postgres psql -U postgres -d maptelli

# Run a one-off SQL command
docker compose exec postgres psql -U postgres -d maptelli -c "SELECT count(*) FROM property;"

# Verify PostGIS is installed
docker compose exec postgres psql -U postgres -d maptelli -c "SELECT PostGIS_Version();"

# Create the database if it doesn't exist yet
docker compose exec postgres createdb -U postgres maptelli

# Apply Alembic migrations against the Dockerized DB
cd backend
DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/maptelli alembic upgrade head
```

## Redis Operations

```bash
# Connect to Redis CLI
docker compose exec redis redis-cli

# Ping
docker compose exec redis redis-cli ping

# List all Maptelli cache keys
docker compose exec redis redis-cli KEYS "maptelli:*"

# Flush the cache (development only)
docker compose exec redis redis-cli FLUSHDB

# Monitor live Redis commands
docker compose exec redis redis-cli MONITOR
```

## Tile Server

```bash
# Check tile server is serving tiles
curl http://localhost:8080/health

# View tile server styles
curl http://localhost:8080/styles.json

# Generate tiles (uses the generate-tiles.sh script)
bash infrastructure/map-server/generate-tiles.sh
```

## Rebuilding Services

```bash
# Rebuild and restart a single service after code changes
docker compose up -d --build backend

# Rebuild all services
docker compose up -d --build

# Force recreate (picks up compose file changes)
docker compose up -d --force-recreate backend
```

## Environment Variables

The stack reads from a `.env` file at the project root (or `backend/.env`). Required variables:

```bash
DATABASE_URL=postgresql+asyncpg://postgres:postgres@postgres:5432/maptelli
REDIS_URL=redis://redis:6379/0
SECRET_KEY=<random-32-char-string>
CELERY_BROKER_URL=redis://redis:6379/1
```

Note: inside Docker, service names (`postgres`, `redis`) resolve as hostnames. When running the app locally against Dockerized infrastructure, use `localhost` instead.

## Troubleshooting

| Problem | Diagnosis | Fix |
|---|---|---|
| Port already in use | `lsof -i :5432` (or `:6379`, `:8000`) | Stop conflicting process or change port in compose file |
| PostGIS extension missing | `psql: SELECT PostGIS_Version()` fails | `docker compose exec postgres psql -U postgres -d maptelli -c "CREATE EXTENSION postgis;"` |
| Celery not picking up tasks | Check broker URL | Ensure `CELERY_BROKER_URL` matches running Redis container |
| Tile server has no tiles | Empty tile directory | Run `generate-tiles.sh` or download `.mbtiles` file |
| DB volume corrupt | Container fails to start | `docker compose down -v` then re-run migrations |

## Rules

- Never run `docker compose down -v` against a shared/staging environment without a database backup.
- Always verify `docker compose ps` shows all services as `healthy` before running integration tests.
- Keep the `infrastructure/map-server/docker-compose.yml` as the canonical compose file; do not create ad-hoc compose overrides without documenting them.
