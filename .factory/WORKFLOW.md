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

## Agent ↔ Phase Mapping

| Phase | Primary Agent(s) | Skill |
|-------|-------------------|-------|
| 1.1 Auth | `maptelli-backend-specialist` + `maptelli-frontend-specialist` | `/auth` |
| 1.2 Tests | `maptelli-backend-specialist` | `/test-suite` |
| 1.3 Analytics | `maptelli-frontend-specialist` | `/property-ui` |
| 1.4 Alerts | `maptelli-backend-specialist` + `maptelli-frontend-specialist` | `/feature-ship` |
| 1.5 Terraform | `maptelli-orchestrator` | `/infra` |
| 2.x Map UX | `maptelli-frontend-specialist` | `/map-layers`, `/property-ui` |
| 3.x AI Pipelines | `maptelli-ai-pipeline-specialist` | `/ai-pipeline` |
| 5.x Routing | `maptelli-backend-specialist` + `maptelli-frontend-specialist` | `/feature-ship` |

## Task Lifecycle

```
ROADMAP.md (backlog) → Dev_Workstream.md (active) → Completed_Task.md (done)
```

### Moving Tasks

**Backlog → Active**: When development capacity is available and dependencies are met:
1. Copy the phase/task from `ROADMAP.md` to `Dev_Workstream.md`
2. Break into detailed subtasks with status columns
3. Assign agent type and skill

**Active → Completed**: When a task is implemented end-to-end:
1. Verify: code written, logic working, tests pass (if applicable)
2. Move to `Completed_Task.md` with implementation details (files, LOC, what it does)
3. Update status in `Dev_Workstream.md` (mark as complete or remove)

### Completion Criteria

A task is **NOT complete** if:
- Files were created but contain placeholder/stub code
- Models exist but no data pipeline populates them
- UI exists but shows hardcoded mock data
- Endpoint exists but returns empty/mock responses

A task **IS complete** when:
- Code implements the full feature logic
- Data flows end-to-end (backend → frontend or pipeline → storage → API)
- Error cases are handled
- Feature is usable (not necessarily polished)

## Unified Development Documents

All development tracking lives in three files at `docs/`:

| File | Purpose | When to Reference |
|------|---------|-------------------|
| [`docs/Dev_Workstream.md`](../docs/Dev_Workstream.md) | Active phases, tasks, subtasks | Before starting any implementation work |
| [`docs/ROADMAP.md`](../docs/ROADMAP.md) | Upcoming phases (backlog) | When planning future work or promoting phases |
| [`docs/Completed_Task.md`](../docs/Completed_Task.md) | Verified end-to-end implementations | When checking what's done or moving completed tasks |

## Model Strategy

| Model | Use Case |
|-------|----------|
| GLM-5 | Master orchestration, complex reasoning |
| MiniMax-2.5 | Development, coding, tool calling |
| Kimi K2.5 | Analysis, code review, PostGIS queries |
| Qwen 3.5 Plus | Documentation, multimodal |

---

*Last Updated: 2026-03-16*
