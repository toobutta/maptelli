# Workstream Configuration

## Active Phase

**Phase 1: Foundation & MVP Completion** (Weeks 1–4)

### Priority Order

1. **1.1 JWT Authentication** — CRITICAL, unblocks all multi-user features
2. **1.2 Test Coverage Bootstrap** — HIGH, 0% coverage is risk multiplier
3. **1.3 Analytics Dashboard** — HIGH, most visible placeholder
4. **1.4 Alert System Completion** — HIGH, backend done, frontend not wired
5. **1.5 Terraform Infrastructure** — MEDIUM, needed before deployment

### Next Phase (Queued)

**Phase 2: Map-First UX Overhaul** (Weeks 3–6, overlaps after auth lands)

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
3. Update status in `Dev_Workstream.md` (mark ✅ or remove)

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

## Build Status

| Metric | Value |
|--------|-------|
| Overall completion | ~35-40% |
| Backend models | 5 core + 4 analysis (scaffolded) |
| API routes | 7 routers, ~2,000 LOC |
| Frontend pages | 12 dashboard pages |
| Frontend components | ~40 components |
| Test coverage | 0% |
| Auth | Mock UUID (not implemented) |
