# Maptelli Factory Configuration

This directory contains project-specific Factory AI configuration for the Maptelli geospatial intelligence platform.

## Directory Structure

```
.factory/
├── droids/                    # Project-specific droids
│   ├── maptelli-orchestrator.md       # Master orchestrator
│   ├── maptelli-backend-specialist.md # FastAPI/PostGIS specialist
│   ├── maptelli-frontend-specialist.md # Next.js/MapLibre specialist
│   ├── maptelli-ai-pipeline-specialist.md # AI pipeline specialist
│   └── maptelli-postgis-specialist.md # PostGIS spatial specialist
├── skills/                    # Project-specific skills
│   ├── maptelli-testing/      # Testing skill (pytest + Jest)
│   ├── geospatial-analysis/   # PostGIS + MapLibre skill
│   └── ai-property-analysis/  # AI/NLP property analysis
├── hooks/                     # Project-specific hooks
├── settings.json              # Project settings
└── AGENTS.md                  # This file
```

## Available Droids

| Droid | Model | Purpose |
|-------|-------|---------|
| `maptelli-orchestrator` | GLM-5 | Master coordination across all phases |
| `maptelli-backend-specialist` | MiniMax-2.5 | FastAPI/PostGIS/Celery development |
| `maptelli-frontend-specialist` | MiniMax-2.5 | Next.js 16/MapLibre/React Query |
| `maptelli-ai-pipeline-specialist` | MiniMax-2.5 | AI product pipelines (RoofIQ, SolarFit, etc.) |
| `maptelli-postgis-specialist` | Kimi K2.5 | PostGIS spatial queries and optimization |

## Available Skills

| Skill | Purpose |
|-------|---------|
| `maptelli-testing` | pytest + Jest testing patterns |
| `geospatial-analysis` | PostGIS + MapLibre + Deck.gl |
| `ai-property-analysis` | NLP search + AI pipelines |

## MCP Servers

Configured in `.mcp.json`:

| Server | Purpose |
|--------|---------|
| `postgres` | PostGIS spatial queries, schema inspection |
| `mapbox` | Geocoding, isochrones, routing |
| `terraform` | Infrastructure as code |
| `fetch` | External API docs (NREL, NOAA, FEMA) |
| `memory` | Session context persistence |

## Slash Commands

Project commands are in `.claude/commands/`:

- `/auth-implementation` - JWT auth stack
- `/roofiq-pipeline` - Roof analysis pipeline
- `/solarfit-pipeline` - Solar potential pipeline
- `/stormshield-pipeline` - Weather risk pipeline
- `/ai-search-activate` - Natural language search
- `/maptelli-test-runner` - Run all tests
- `/security-audit` - OWASP audit

## Usage

### Run a Droid
```bash
droid run maptelli-orchestrator
```

### Invoke a Skill
Skills are automatically invoked based on task context. You can also reference them directly:

```bash
droid run worker --skill maptelli-testing
```

## Development Workflow

1. **Phase 1 (Current)**: Use `maptelli-backend-specialist` for auth, `maptelli-frontend-specialist` for analytics
2. **Phase 2**: Use `maptelli-ai-pipeline-specialist` for RoofIQ, SolarFit, etc.
3. **All Phases**: Use `maptelli-orchestrator` for coordination

## Model Strategy

| Model | Use Case |
|-------|----------|
| GLM-5 | Master orchestration, complex reasoning |
| MiniMax-2.5 | Development, coding, tool calling |
| Kimi K2.5 | Analysis, code review, PostGIS queries |
| Qwen 3.5 Plus | Documentation, multimodal |

---

*Last Updated: 2026-03-16*
