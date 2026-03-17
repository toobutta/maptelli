# Maptelli — Claude Code Ecosystem Research
*Researched: 2026-03-13*

> **Purpose**: Curated list of MCP servers, slash command suites, skills, hooks, and orchestration tools identified through live GitHub research. Organized by priority for the Maptelli stack (FastAPI, Next.js 16, PostgreSQL/PostGIS, Redis, Celery, Terraform, MapLibre GL JS, Deck.gl, Vercel AI SDK, Anthropic Claude).

---

## 1. MCP Servers

### Tier 1 — Critical Path (enable these first)

| MCP Server | GitHub | What It Does | Maptelli Use Case |
|---|---|---|---|
| **postgres-mcp** | [neverinfamous/postgres-mcp](https://github.com/neverinfamous/postgres-mcp) | 232 tools; **16 native PostGIS tools**; Code Mode (90% token savings); OAuth 2.1; SQL injection protection | PostGIS spatial queries, schema inspection, migration verification, performance monitoring |
| **Mapbox MCP** | [mapbox/mcp-server](https://github.com/mapbox/mcp-server) | Geocoding, reverse geocoding, routing, isochrones, POI search, polygon area/buffer, distance calc, bounding box — all offline-capable | Powers AI-assisted territory drawing, drive-time polygons, address lookup, POI proximity |
| **Terraform MCP** | [hashicorp/terraform-mcp-server](https://github.com/hashicorp/terraform-mcp-server) | Official HashiCorp server; registry search, provider details, workspace management, HCP Terraform integration | Complete `infrastructure/terraform/` — VPC, RDS, EKS, ElastiCache modules |
| **ATTOM MCP** | [nkbud/mcp-server-attom](https://github.com/nkbud/mcp-server-attom) | 55+ endpoints: property details, assessments, sales history, valuations, area data, POI | Real property data layer replacing mock constants in `lib/constants/mock-properties.ts` |
| **Census Bureau MCP** | [uscensusbureau/us-census-bureau-data-api-mcp](https://github.com/uscensusbureau/us-census-bureau-data-api-mcp) | Official US Census Bureau Data API — demographics, income, housing stats | Demographic data for TradeZone AI, territory intelligence, property context |

### Tier 2 — AI Product Suite Enablers

| MCP Server | GitHub | What It Does | Maptelli Use Case |
|---|---|---|---|
| **GIS MCP** | [mahdin75/gis-mcp](https://github.com/mahdin75/gis-mcp) | LLM-to-GIS bridge using GIS libraries; spatial operations and transformations | Geospatial analysis pipeline for RoofIQ, SolarFit territory modeling |
| **BatchData Real Estate MCP** | [zellerhaus/batchdata-mcp-real-estate](https://github.com/zellerhaus/batchdata-mcp-real-estate) | BatchData.io property and address APIs — MCP integration | Alternative/complement to ATTOM for property enrichment |
| **Supabase MCP** | [supabase-community/supabase-mcp](https://github.com/supabase-community/supabase-mcp) | Full Supabase integration: Auth, Realtime, Storage, Edge Functions, DB | Consider migrating auth to Supabase Auth — eliminates JWT implementation (Agent 1 scope) |
| **Linear MCP** | [jerhadf/linear-mcp-server](https://github.com/jerhadf/linear-mcp-server) | Create/update/search Linear issues and projects from Claude | Track the 4-phase roadmap as structured issues; link PRs to issues automatically |

### Tier 3 — Developer Experience

| MCP Server | GitHub | What It Does | Maptelli Use Case |
|---|---|---|---|
| **Vercel MCP** | [nganiet/mcp-vercel](https://github.com/nganiet/mcp-vercel) | Programmatic Vercel deployment management via REST API | Frontend deploy previews, environment variable management, rollback |
| **Next.js DevTools MCP** | [vercel/next-devtools-mcp](https://github.com/vercel/next-devtools-mcp) | Connects coding agents to running Next.js dev server MCP endpoint | Agent-assisted Next.js development — route inspection, build analysis |
| **Fetch MCP** | [modelcontextprotocol/servers](https://github.com/modelcontextprotocol/servers) | Web content retrieval and HTML→markdown conversion | Scrape permit databases, NOAA data, real estate listings |
| **Memory MCP** | [modelcontextprotocol/servers](https://github.com/modelcontextprotocol/servers) | Knowledge graph-based persistent memory | Preserve property analysis context across long agent sessions |
| **Git MCP** | [modelcontextprotocol/servers](https://github.com/modelcontextprotocol/servers) | Read, search, and manipulate git repositories | Agent-driven PR creation, commit inspection, diff analysis |

### How to Add MCP Servers

```bash
# Using Docker MCP toolkit (already enabled)
mcp-add postgres-mcp
mcp-config-set POSTGRES_URL "postgresql://user:pass@localhost:5432/maptelli"

# Or manually in .claude/settings.json → mcpServers object
```

---

## 2. Slash Command Suites

### A. Claude Command Suite — 216+ Commands
**Repo**: [qdhenry/Claude-Command-Suite](https://github.com/qdhenry/Claude-Command-Suite)
**Install**: Copy `.claude/commands/` folder into your project

Highest-value commands for Maptelli:

```
/security:security-audit          → OWASP scan (replaces /maptelli-audit stub)
/security:dependency-audit         → Check requirements.txt + package.json CVEs
/security:security-hardening       → Harden FastAPI endpoints, CORS, auth

/test:generate-test-cases          → Generate pytest + Jest tests from function signatures
/test:setup-comprehensive-testing  → Bootstrap test infrastructure (0% → coverage)
/test:e2e-setup                    → Playwright E2E for map interactions

/deploy:ci-setup                   → GitHub Actions CI for frontend + backend
/deploy:containerize-application   → Docker multi-stage builds
/deploy:setup-kubernetes-deployment → K8s manifests for EKS

/performance:optimize-database-performance → PostGIS query optimization
/dev:architecture-scenario-explorer       → Evaluate auth strategies, AI pipeline design
```

### B. Production Commands by wshobson — 57 Commands
**Repo**: [wshobson/commands](https://github.com/wshobson/commands)

Key commands:

```
/full-stack-feature     → End-to-end feature across DB → API → UI layers
/tdd-cycle              → TDD orchestration (red → green → refactor)
/data-pipeline          → Build Celery/async data processing pipelines
/db-migrate             → Alembic migration + schema verification
/security-scan          → Security vulnerability scanning
/docker-optimize        → Optimize Dockerfile and compose configs
/api-scaffold           → Scaffold FastAPI routes from schema
/monitor-setup          → Observability/logging setup
/incident-response      → Production hotfix workflow
/data-driven-feature    → ML-powered feature development (AI product suite)
```

---

## 3. Skills (Claude Code Plugins)

### Security & Code Quality

| Skill | Source | Install |
|---|---|---|
| **Trail of Bits Security Skills** | [trailofbits/skills](https://github.com/trailofbits/skills) | Clone and add to `.claude/skills/` |
| ↳ `static-analysis` | CodeQL + Semgrep scanning | |
| ↳ `semgrep-rule-creator` | Custom vulnerability detection rules | |
| ↳ `variant-analysis` | Find similar bugs across codebase | |
| ↳ `differential-review` | Security-focused diff review | |
| ↳ `sharp-edges` | Identify dangerous APIs and footguns | |

### Full-Stack Development

| Skill | Source | What It Provides |
|---|---|---|
| **obra/superpowers** | [obra/superpowers](https://github.com/obra/superpowers) | 20+ battle-tested skills: TDD, systematic debugging, code review, git worktree management. *Accepted into official Claude Code marketplace Jan 2026.* |
| **Fullstack Dev Skills** | [jeffallan/claude-skills](https://github.com/jeffallan/claude-skills) | 65 skills across frameworks; includes `/common-ground` for context engineering |
| **cc-devops-skills** | [akin-ozer/cc-devops-skills](https://github.com/akin-ozer/cc-devops-skills) | IaC-focused DevOps skills for deployment platforms |
| **read-only-postgres** | [jawwadfirdousi/agent-skills](https://github.com/jawwadfirdousi/agent-skills) | Safe PostgreSQL SELECT/EXPLAIN with row limits and timeout management |
| **webapp-testing** | [Official Anthropic Skill](https://github.com/travisvn/awesome-claude-skills) | Local web app testing via Playwright — useful for map interaction tests |
| **mcp-builder** | Official Anthropic Skill | High-quality MCP server scaffolding — use for building custom NREL/NOAA MCP servers |

### AI & Data Science

| Skill | Source | Relevance |
|---|---|---|
| **claude-d3js-skill** | Community | D3.js data visualization for analytics dashboard |
| **claude-scientific-skills** | [K-Dense-AI/claude-scientific-skills](https://github.com/K-Dense-AI/claude-scientific-skills) | Scientific libraries + specialized databases — useful for NREL/NOAA data analysis |
| **frontend-design** | Official | React + Tailwind guidance — shadcn/ui patterns for property panels |

---

## 4. Hooks

### Security Hooks (install globally)

| Hook | Source | Purpose | Type |
|---|---|---|---|
| **parry** | [vaporif/parry](https://github.com/vaporif/parry) | Prompt injection scanner — scans tool inputs/outputs for injection attacks and secrets | PreToolUse |
| **lasso-security/claude-hooks** | [lasso-security/claude-hooks](https://github.com/lasso-security/claude-hooks) | Scan tool outputs (files, web pages, command results) for injection attempts | PostToolUse |
| **Dippy** | [ldayton/Dippy](https://github.com/ldayton/Dippy) | Auto-approve safe bash via AST parsing; prompts for destructive operations | PreToolUse |

### Workflow Automation Hooks

| Hook | Source | Purpose |
|---|---|---|
| **CCNotify** | [dazuiba/CCNotify](https://github.com/dazuiba/CCNotify) | Desktop notifications when Claude Code tasks complete (long Celery/test runs) |
| **claude-code-tools** | [pchalasani/claude-code-tools](https://github.com/pchalasani/claude-code-tools) | Safety hooks blocking dangerous commands; tmux-cli skill |
| **cchooks SDK** | [GowayLee/cchooks](https://github.com/GowayLee/cchooks) | Python SDK for building custom hooks — use for Maptelli-specific pre-commit checks |

### Hook Configuration (`.claude/settings.json`)

```json
{
  "hooks": {
    "PreToolUse": [
      { "command": "~/.local/bin/parry scan --tool $TOOL_NAME" },
      { "command": "~/.local/bin/dippy check --command $COMMAND" }
    ],
    "PostToolUse": [
      { "command": "~/.local/bin/lasso-scan --output $TOOL_OUTPUT" }
    ]
  }
}
```

---

## 5. Multi-Agent Orchestration Tools

| Tool | Source | What It Does |
|---|---|---|
| **Claude Squad** | [smtg-ai/claude-squad](https://github.com/smtg-ai/claude-squad) | Terminal app managing multiple Claude Code instances in isolated workspaces — run auth agent + analytics agent simultaneously |
| **TSK** | [dtormoen/tsk](https://github.com/dtormoen/tsk) | Rust CLI that delegates tasks to agents in sandboxed Docker containers, returning results as git branches — ideal for AI pipeline agents |
| **AB Method** | [ayoubben18/ab-method](https://github.com/ayoubben18/ab-method) | Spec-driven workflow transforming problems into focused, incremental agent missions |
| **Claude Code PM (ccpm)** | [automazeio/ccpm](https://github.com/automazeio/ccpm) | Project-management workflow with agents and slash-commands — maps well to 4-phase roadmap |
| **AgentSys** | [avifenesh/agentsys](https://github.com/avifenesh/agentsys) | Multi-agent code review, drift detection, production workflow automation |

---

## 6. Community Resource Hubs

These are the master indices to bookmark:

| Resource | URL | What It Indexes |
|---|---|---|
| **awesome-claude-code** ⭐ 21.6k | [hesreallyhim/awesome-claude-code](https://github.com/hesreallyhim/awesome-claude-code) | Skills, hooks, slash-commands, agent orchestrators, applications, plugins |
| **awesome-claude-skills** | [travisvn/awesome-claude-skills](https://github.com/travisvn/awesome-claude-skills) | Skills directory with install instructions |
| **awesome-agent-skills** | [VoltAgent/awesome-agent-skills](https://github.com/VoltAgent/awesome-agent-skills) | 500+ agent skills from official dev teams |
| **awesome-mcp-servers** ⭐ top | [punkpeye/awesome-mcp-servers](https://github.com/punkpeye/awesome-mcp-servers) | Curated production-ready MCP servers |
| **TensorBlock/awesome-mcp-servers** | [TensorBlock/awesome-mcp-servers](https://github.com/TensorBlock/awesome-mcp-servers) | 7,260+ MCP servers indexed |
| **best-of-mcp-servers** | [tolkonepiu/best-of-mcp-servers](https://github.com/tolkonepiu/best-of-mcp-servers) | Ranked MCP servers, updated weekly |
| **awesomeclaude.ai** | [awesomeclaude.ai](https://awesomeclaude.ai) | Visual directory of all Claude resources |

---

## 7. Project-Specific Custom Slash Commands to Build

These are Maptelli-specific commands to create in `.claude/commands/`:

```
.claude/commands/
├── maptelli-test.md          → Run pytest + Jest + mypy + type-check in parallel
├── maptelli-migrate.md       → Alembic upgrade head + verify PostGIS schema
├── maptelli-seed.md          → Seed dev DB with realistic PostGIS property geometries
├── maptelli-docker.md        → Bring up full stack (postgres, redis, backend, frontend)
├── maptelli-audit.md         → Security audit: OWASP, hardcoded secrets, exposed endpoints
├── maptelli-analytics.md     → Query PostGIS for analytics and generate recharts config
└── maptelli-ai-test.md       → Test Anthropic structured output against PropertyFilters schema
```

---

## 8. Implementation Priority

### Week 1 — Enable Now (no code changes required)

1. **Install postgres-mcp** → enables AI-assisted PostGIS query writing for all AI products
2. **Install Mapbox MCP** → enables territory intelligence, drive-time polygons, isochrones
3. **Install ATTOM MCP** → starts replacing mock property data
4. **Add Trail of Bits security skills** → security baseline before auth implementation
5. **Add parry + lasso hooks** → prompt injection protection
6. **Install obra/superpowers** → TDD + debugging skills for test-coverage-bootstrap sprint

### Week 2 — After Auth Implementation

7. **Install Supabase MCP** — evaluate auth migration vs. custom JWT
8. **Install Linear MCP** — structured issue tracking for 4-phase roadmap
9. **Install wshobson/commands** — `/tdd-cycle`, `/db-migrate`, `/api-scaffold`
10. **Build custom Maptelli slash commands** (listed above)

### Week 3+ — AI Product Suite

11. **Build custom NREL MCP** (use `mcp-builder` skill) — SolarFit pipeline
12. **Build custom NOAA MCP** (use `mcp-builder` skill) — StormShield pipeline
13. **Install Census Bureau MCP** — TradeZone AI demographics
14. **Install Claude Squad** — parallel agents for AI product pipelines
15. **GIS MCP** — spatial analysis for RoofIQ/SolarFit

---

---

## 9. CLAUDE.md Gaps — Recommended Additions

The current `CLAUDE.md` is well-structured but missing context that agents need for autonomous work. Add these sections:

### Testing & Verification Section (add to CLAUDE.md)

```markdown
## Testing

### Backend
- Tests live in `backend/tests/` (mirror structure of `app/`)
- Naming: `test_<module>.py`, functions `test_<behavior>()`
- Run all: `pytest` from `backend/`
- Run single: `pytest tests/test_properties.py::test_search_cached`
- Use `pytest-asyncio` for async route tests; fixtures in `conftest.py`

### Frontend
- Tests live alongside components in `__tests__/` or `*.test.tsx`
- Run: `npm run test` from `frontend/`
- Use React Testing Library; avoid testing implementation details

### Before marking any task done
- Run `pytest` + `npm run test` + `npm run lint` + `mypy .`
```

### Common Development Workflows Section (add to CLAUDE.md)

```markdown
## Common Agent Workflows

### Adding a new API endpoint
1. Add SQLAlchemy model to `backend/app/models/`
2. Add Pydantic schemas to `backend/app/schemas/`
3. Add route to `backend/app/api/v1/`
4. Register router in `backend/app/main.py`
5. Add React Query hook to `frontend/lib/hooks/`
6. Add API client function to `frontend/lib/api/`

### Adding a new Alembic migration
```bash
cd backend
alembic revision --autogenerate -m "describe change"
# Review generated file in alembic/versions/
alembic upgrade head
```

### Adding a Celery task
- Add task to `backend/app/tasks/`
- Register in beat schedule in `celery_app.py` if recurring
- Test with: `celery -A app.tasks.celery_app call task.name`
```

### Database Schema Changes Section (add to CLAUDE.md)

```markdown
## Database Schema Changes

- Always use Alembic for migrations — never modify schema manually
- PostGIS geometry columns use `Geometry` from GeoAlchemy2
- After migration, run `alembic history` to verify chain integrity
- Rollback with: `alembic downgrade -1`
- Never run `alembic upgrade head` against production without review
```

---

*Sources: GitHub research conducted 2026-03-13 via live web searches and repository fetches.*
