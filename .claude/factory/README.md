# .claude/factory — Development Workflow Reference

This folder contains configuration and reference files that connect Claude Code's agent/skill system to Maptelli's unified development workflow.

## Unified Development Documents

All development tracking lives in three files at `docs/`:

| File | Purpose | When to Reference |
|------|---------|-------------------|
| [`docs/Dev_Workstream.md`](../../docs/Dev_Workstream.md) | Active phases, tasks, subtasks | Before starting any implementation work |
| [`docs/ROADMAP.md`](../../docs/ROADMAP.md) | Upcoming phases (backlog) | When planning future work or promoting phases |
| [`docs/Completed_Task.md`](../../docs/Completed_Task.md) | Verified end-to-end implementations | When checking what's done or moving completed tasks |

## Workflow Rules

1. **Before coding**: Check `Dev_Workstream.md` for the current active task
2. **After completing a task**: Move it from `Dev_Workstream.md` to `Completed_Task.md` with implementation details
3. **To start a new phase**: Move it from `ROADMAP.md` to `Dev_Workstream.md` with detailed subtasks
4. **Completion criteria**: A task is only "complete" when code is implemented end-to-end (files written, logic working, not just files created)

## Agent ↔ Phase Mapping

| Phase | Primary Agent(s) | Skill |
|-------|-------------------|-------|
| 1.1 Auth | `backend-execution-executive` + `frontend-ux-executive` | `/auth` |
| 1.2 Tests | `testing-automation` | `/test-suite` |
| 1.3 Analytics | `frontend-ux-executive` | `/property-ui` |
| 1.4 Alerts | `backend-execution-executive` + `frontend-ux-executive` | `/feature-ship` |
| 1.5 Terraform | `infrastructure-devops-agent` | `/infra` |
| 2.x Map UX | `frontend-ux-executive` | `/map-layers`, `/property-ui` |
| 3.x AI Pipelines | `backend-execution-executive` | `/ai-pipeline` |
| 5.x Routing | `backend-execution-executive` + `frontend-ux-executive` | `/feature-ship` |

## Source Plans (Archived — consolidated into unified docs)

These original planning documents were consolidated. They remain as detailed reference:

| Document | Contains |
|----------|----------|
| `docs/planning/DEVELOPMENT_PLAN.md` | 6-enhancement implementation specs with code examples |
| `docs/strategy/DEVELOPMENT_ROADMAP.md` | 6-phase product roadmap (MVP → Edge cameras) |
| `docs/strategy/AI_DEVELOPMENT_STRATEGY.md` | 13-agent development queue, gap analysis, TODO markers |
| `docs/integration/CONSOLIDATED_ROADMAP.md` | UX consolidation, map-first layout specs |
| `docs/planning/route-optimization-implementation-plan.md` | OSRM routing architecture, NextBillion.ai competitive analysis |
| `docs/strategy/CLAUDE_CODE_ECOSYSTEM.md` | MCP servers, skills, hooks research |
| `docs/integration/geospatial-map-ux-design-proposal.md` | Full UX design proposal with wireframes |
| `docs/integration/free-scalable-mapping-solution.md` | MapLibre + PMTiles $0 architecture |
