# Maptelli Documentation — Agents & Droid Configuration

This document provides an overview of available AI agents (droids) for working with Maptelli documentation and codebase.

## Available Droids

### Project-Specific Droids

| Droid | Purpose |
|-------|---------|
| `maptelli-orchestrator` | Master orchestrator for geospatial intelligence platform development |
| `maptelli-backend-specialist` | FastAPI + PostGIS + Celery backend development |
| `maptelli-frontend-specialist` | Next.js 16 + React 19 + MapLibre/Deck.gl frontend |
| `maptelli-postgis-specialist` | PostGIS spatial queries and geospatial optimization |
| `maptelli-ai-pipeline-specialist` | AI pipeline for RoofIQ, SolarFit, StormShield, PermitScope |

### General Development Droids

| Droid | Purpose |
|-------|---------|
| `maptelli-testing` | pytest (backend), Jest/React Testing Library (frontend) |
| `geospatial-analysis` | PostGIS queries, MapLibre/Deck.gl visualizations |
| `ai-property-analysis` | Natural language property search, RoofIQ/SolarFit pipelines |

## Documentation Structure

- **[strategy/](strategy/)** — High-level AI development strategy, roadmap, Claude Code ecosystem
- **[integration/](integration/)** — External service integrations (MapLibre, Mapbox, NextBillion AI)
- **[planning/](planning/)** — Implementation plans and development timelines
- **[research/](research/)** — Investigation and analysis (geo-intelligence APIs, platform, Vercel)
- **[reference/](reference/)** — Product documentation, API reference, deployment guides

## Quick Commands

```bash
# Run backend tests
droid maptelli-testing --scope backend

# Run frontend tests  
droid maptelli-testing --scope frontend

# Analyze PostGIS queries
droid maptelli-postgis-specialist --analyze

# Build AI pipelines
droid maptelli-ai-pipeline-specialist --product=RoofIQ
```

Last updated: 2026-03-16
