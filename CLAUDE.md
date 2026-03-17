# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Maptelli is a geospatial intelligence platform for property analysis and territory management. It serves real estate professionals with interactive mapping, property analytics, saved searches with alerts, and Google Ads audience sync.

## Commands

### Frontend (from `frontend/`)

```bash
npm install              # Install dependencies
npm run dev              # Dev server on localhost:3000
npm run build            # Production build
npm run start            # Serve production build
npm run lint             # ESLint
```

### Backend (from `backend/`)

```bash
pip install -r requirements.txt      # Install dependencies
uvicorn app.main:app --reload        # Dev server on localhost:8000
pytest                               # Run tests
pytest tests/test_foo.py::test_bar   # Run single test
alembic upgrade head                 # Run migrations
celery -A app.tasks.celery_app worker --loglevel=info   # Celery worker
celery -A app.tasks.celery_app beat --loglevel=info     # Celery beat scheduler
```

### Code Quality (backend)

```bash
black .          # Format Python
ruff check .     # Lint Python
mypy .           # Type check
```

## Architecture

**Frontend**: Next.js 16 + React 19 + TypeScript 5.9 + Tailwind CSS 4

- App Router with `(dashboard)` route group — all pages share `AppShell` layout
- Root `page.tsx` redirects to `/dashboard`
- **State**: Zustand for map UI state (persisted to localStorage as `maptelli-map-state`), TanStack React Query for server state (5min stale, 15min GC)
- **API layer**: Axios client in `lib/api/client.ts` with auth interceptors; each domain has its own API module + React Query hook in `lib/hooks/`
- **Maps**: MapLibre GL JS + Deck.gl + react-map-gl. Map styles defined in `lib/constants/map-styles.ts`
- **UI**: shadcn/ui components in `components/ui/`, configured via `components.json`. Theme uses CSS variables in `globals.css` with green primary (HSL 142.1)
- **Imports**: Use `@/` absolute imports (mapped to project root in tsconfig)

**Backend**: FastAPI (async) + SQLAlchemy 2.0 + PostgreSQL/PostGIS + Redis + Celery

- Entry point: `app/main.py` — registers v1 routers under `/api/v1/`
- **Config**: Pydantic Settings in `app/core/config.py`, reads from env vars
- **Database**: Async SQLAlchemy with `asyncpg` driver. Session factory in `app/core/database.py`. Models use PostGIS geometry columns via GeoAlchemy2
- **Cache**: Redis async wrapper in `app/core/cache.py` with TTL-based key generation (MD5 hash of params)
- **Tasks**: Celery with Redis broker. Beat schedule runs: instant alerts (5min), daily/weekly/monthly alerts, audience auto-sync (hourly), alert cleanup (daily 2AM)

### Data Flow

```text
Browser → Next.js pages → React Query hooks → Axios client → FastAPI routes
                                                                    ↓
                                                              Pydantic schemas
                                                                    ↓
                                                         SQLAlchemy async queries
                                                              ↓           ↓
                                                         PostgreSQL    Redis cache
```

### Key Domain Models

- **Property** — core entity with 1:1 analysis models: RoofIQ, SolarFit, DrivewayPro, PermitScope
- **Territory** — user-drawn polygons/circles/rectangles stored as PostGIS geometry
- **SavedSearch** — persisted filters with configurable email alerts (instant/daily/weekly/monthly)
- **GoogleAdsAccount** + **CustomerMatchAudience** — OAuth-connected Google Ads with audience sync

### API Routes (all under `/api/v1/`)

| Prefix | Key endpoints |
| ------ | ------------- |
| `/properties` | `POST /search` (cached), `GET /{id}`, `GET /roofiq/{id}`, `GET /solarfit/{id}` |
| `/territories` | CRUD + `POST /{id}/properties` (spatial query) + groups |
| `/saved-searches` | CRUD + `POST /{id}/run` + alert configuration |
| `/google-ads` | OAuth, accounts, audiences, sync |
| `/comparison` | `POST /` side-by-side property comparison |
| `/bulk-import` | `POST /csv`, `POST /excel` |
| `/analytics` | Dashboard aggregation |

## Environment Variables

Required: `DATABASE_URL` (postgresql+asyncpg://), `REDIS_URL`, `SECRET_KEY`
Optional: `CELERY_BROKER_URL`, `SENDGRID_API_KEY`, `GOOGLE_ADS_CLIENT_ID`, `GOOGLE_ADS_CLIENT_SECRET`, `GOOGLE_ADS_DEVELOPER_TOKEN`, `FRONTEND_URL`

## MCP Tools

The following MCP servers are enabled for this project (configured in `.mcp.json`):

| Server | Use For |
|--------|---------|
| `MCP_DOCKER` | Docker containers, GitHub repos/PRs, external doc fetching |
| `postgres` | PostGIS spatial queries, schema inspection, migration verification — 16 native PostGIS tools |
| `mapbox` | Geocoding, isochrones, routing, drive-time polygons, offline spatial math (area/buffer/distance) |
| `terraform` | Registry search, provider docs, workspace management — use when editing `infrastructure/` |
| `filesystem` | Local file operations across the project root |
| `fetch` | Web content retrieval — use for NREL, NOAA, FEMA, Census API docs |
| `memory` | Knowledge graph persistence across long agent sessions |

All servers are registered in `.claude/settings.json` → `enabledMcpjsonServers`.

## Skills

12 project skills in `.claude/skills/` (each is a `SKILL.md` with frontmatter):

| Skill | Description | Model |
|-------|-------------|-------|
| `/ai-pipeline` | Build any AI analysis product (RoofIQ, SolarFit, StormShield, DrivewayPro, PermitScope, LotWatch, TradeZone) using the 5-layer pattern | inherit |
| `/feature-ship` | Ship full-stack features — parallel backend + frontend subagents, integration verification, PR | inherit |
| `/auth` | JWT authentication — User model, FastAPI auth routes, Zustand store, Axios refresh, middleware | inherit |
| `/map-layers` | MapLibre GL + Deck.gl layers, territory drawing, spatial analysis | inherit |
| `/property-ui` | Property panel, comparison view, saved searches, settings, analytics dashboard, AI search bar | inherit |
| `/data-ingest` | CSV/Excel bulk import, ATTOM/BatchData integration, Firecrawl scraping, dev seeding | inherit |
| `/google-ads` | Google Ads OAuth, audience sync, email alert system with SendGrid | inherit |
| `/sync-audit` | Detect structural drift between backend and frontend (read-only report) | sonnet |
| `/test-suite` | Parallel test runner (pytest + Jest + mypy + ESLint + ruff) and test bootstrap | inherit |
| `/infra` | Docker Compose stack, Terraform AWS modules, GitHub Actions CI/CD | inherit |
| `/performance` | Cache TTL audit, Redis health, PostGIS indexes, N+1 detection, Celery monitoring | sonnet |
| `/security` | OWASP security audit with Maptelli-specific phases and MAPTELLI-SEC-XXX findings | sonnet |

## Project Agents

5 Maptelli-customized agents in `.claude/agents/` (copied from user-level with project context):

| Agent | Customization |
|-------|---------------|
| `backend-execution-executive` | Async SQLAlchemy, PostGIS SRID=4326, Redis cache TTLs, Celery patterns |
| `frontend-ux-executive` | Next.js 16, React 19, shadcn/ui, Zustand map store, green theme |
| `infrastructure-devops-agent` | Terraform AWS modules, Docker Compose, GitHub Actions CI/CD |
| `api-specialist` | v1 prefix, Pydantic schemas, Redis cache, PostGIS spatial endpoints |
| `mcp-specialist` | .mcp.json servers, postgres PostGIS tools, mapbox isochrones |

## Development Workflow

Three unified documents track all development. Check these before starting any work:

| Document | Purpose |
|----------|---------|
| [`docs/Dev_Workstream.md`](docs/Dev_Workstream.md) | **Active** phases, tasks, subtasks — the current sprint |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | **Upcoming** phases (backlog) — future work, prioritized top-down |
| [`docs/Completed_Task.md`](docs/Completed_Task.md) | **Done** tasks — only end-to-end implementations, not scaffolds |

Workflow config and agent-to-phase mapping: `.claude/factory/`

**Task lifecycle**: `ROADMAP.md` → `Dev_Workstream.md` → `Completed_Task.md`

**Completion rule**: A task is complete only when code is implemented end-to-end (logic working, data flowing). Files created with placeholder/stub code do not count.

## Conventions

- Frontend types live in `frontend/types/` (one file per domain)
- Backend follows model/schema/route separation: `models/` (ORM), `schemas/` (Pydantic), `api/v1/` (routes)
- Backend services in `app/services/` for external integrations (SendGrid, Google Ads)
- CORS is configured for `localhost:3000` in `app/main.py`
- Property search results are Redis-cached with 5min TTL; property details 15min; analysis data 30min
