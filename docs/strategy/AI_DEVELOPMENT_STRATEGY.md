# Maptelli — AI Development Strategy
*Assessed: 2026-03-13*

---

## Executive Summary

Maptelli is a **mid-stage geospatial intelligence platform (~40% complete)** with a solid architectural foundation but significant gaps in authentication, real-data integrations, and the AI-powered product suite (RoofIQ, SolarFit, etc.). The project already bundles `openai` and `@vercel/ai` — the AI infrastructure is imported but largely unused. The strategic opportunity is to close the MVP gaps fast with targeted agents, then systematically build the AI product layer that differentiates the platform.

---

## 1. Current State Inventory

| Layer | Complete | Scaffolded | Missing |
|---|---|---|---|
| Frontend shell + navigation | ✅ | — | — |
| Map + territory drawing | ✅ | — | — |
| Property search + caching | ✅ | — | — |
| Saved searches + alerts | ✅ | partial UI | — |
| Google Ads OAuth + sync | ✅ | — | — |
| Bulk CSV/Excel import | ✅ | — | error hardening |
| Analytics charts | — | placeholder | ✅ needs build |
| Settings / preferences | — | stub | ✅ needs build |
| **Authentication (JWT)** | — | mock UUID | ✅ **critical gap** |
| Real property data | — | mock constants | ✅ needs integration |
| RoofIQ / SolarFit / DrivewayPro | — | DB models only | ✅ AI core products |
| StormShield / LotWatch / TradeZone AI | — | docs only | ✅ phase 2–3 |
| Terraform infra | — | providers.tf only | ✅ needs build |
| Test coverage | — | — | ✅ 0% coverage |

### TODO/FIXME Markers by File

| File | Gap |
|---|---|
| `backend/app/api/v1/saved_searches.py` | Mock auth UUID — `get_current_user_id()` returns a fake UUID |
| `backend/app/tasks/alert_tasks.py` | Unsubscribe token is `None` — should come from user preferences |
| `frontend/app/(dashboard)/searches/page.tsx` | Map filter navigation not wired |
| `frontend/app/(dashboard)/settings/page.tsx` | Entire settings page stubbed |
| `frontend/components/audience/audience-builder.tsx` | Incomplete audience flow |
| `frontend/components/google-ads/audience-dialog.tsx` | Dialog logic gaps |
| `frontend/components/google-ads/google-ads-connect.tsx` | OAuth edge cases |
| `frontend/components/map/maptelli-integrated-map.tsx` | Integration TODOs |
| `frontend/components/map/territory-manager.tsx` | Territory logic gaps |
| `frontend/components/saved-search/saved-search-dialog.tsx` | Form wiring incomplete |
| `frontend/components/search/ai-search-bar.tsx` | AI backend not connected |
| `frontend/components/territory/territory-draw-controls.tsx` | Draw mode gaps |

---

## 2. Recommended Agents by Development Phase

### Phase 1 — Close the MVP Gaps (Weeks 1–4)

#### Agent 1: `auth-implementation`
**Scope**: Full JWT authentication stack — login/signup pages, token issuance, refresh token rotation, real `get_current_user_id()` implementation, protected route middleware in Next.js, user profile management.

**Why strategic**: Every other feature (alerts, saved searches, Google Ads) is mocked to a fake UUID. Auth unblocks the entire multi-user architecture.

**Subagent types**: `backend-execution-executive` + `frontend-ux-executive` in parallel

---

#### Agent 2: `analytics-dashboard`
**Scope**: Replace placeholder text in `analytics/page.tsx` with recharts components — property count trends, territory coverage maps, alert delivery rates, Google Ads audience size history.

**Why strategic**: Most visible stub to any investor or demo audience. `recharts` is already installed.

**Subagent type**: `frontend-ux-executive`

---

#### Agent 3: `alert-system-completion`
**Scope**: Wire up the working Celery alert backend to real frontend state — unsubscribe tokens, alert history display, toast notifications on alert triggers, email preference settings page.

**Subagent types**: `backend-execution-executive` + `frontend-ux-executive`

---

#### Agent 4: `test-coverage-bootstrap`
**Scope**: Generate pytest test suite for all backend routes (properties, territories, saved searches, google-ads), Jest/React Testing Library tests for core hooks and components, CI workflow via GitHub Actions.

**Why strategic**: 0% test coverage is a risk multiplier on every future change.

**Subagent type**: `testing-automation`

---

#### Agent 5: `terraform-infra`
**Scope**: Complete `infrastructure/terraform/` — VPC, RDS (PostgreSQL/PostGIS), ElastiCache (Redis), EKS cluster, S3 for tile storage, environment configs (dev/staging/prod) as outlined in `providers.tf`.

**Subagent type**: `infrastructure-devops-agent`

---

### Phase 2 — AI Product Suite (Weeks 5–12)

This is where Maptelli becomes defensible. Each product needs an AI analysis pipeline.

#### Agent 6: `roofiq-ai-pipeline`
**Scope**: Computer vision pipeline for roof condition scoring. Integrate satellite imagery (Google Maps Static API or Nearmap), run inference via AWS Rekognition Custom Labels or a fine-tuned CLIP model, store scores in `RoofIQAnalysis`, expose via existing `/api/v1/properties/roofiq/{id}`.

**Recommended stack**: AWS Rekognition + S3 presigned URLs + Celery async task

**External APIs**: Nearmap, Google Static Maps, or Mapbox Satellite

---

#### Agent 7: `solarfit-ai-pipeline`
**Scope**: Solar potential scoring using NREL PVWatts API (free) + roof area from RoofIQ analysis + local electricity rates. ROI/payback calculator stored in `SolarFitAnalysis`.

**Recommended APIs**: NREL PVWatts v8 (free, government), OpenEI Utility Rate API

---

#### Agent 8: `stormshield-data-pipeline`
**Scope**: Historical storm/weather risk scoring using NOAA storm event data, FEMA flood zone data, and hail track history. PostGIS spatial join against property location.

**Recommended APIs**: NOAA Storm Events Database (free), FEMA National Flood Hazard Layer, CoreLogic HazardHub (commercial)

---

#### Agent 9: `permitscope-integration`
**Scope**: Building permit history lookup. Integrate with OpenPermit.org or local government APIs, normalize data into `PermitScopeAnalysis`, surface permit age and open/expired status.

**Recommended APIs**: OpenPermit.org (aggregated, free tier), Accela Civic Platform API

---

#### Agent 10: `ai-natural-language-search`
**Scope**: Activate the dormant `ai-search-bar.tsx` component. Parse natural language queries ("3-bed homes under $400k with good solar potential near Denver") into `PropertyFilters` objects using structured output. Add streaming responses.

**Implementation**: Vercel AI SDK `streamText` + structured output with Zod schema validation

**Model**: Claude claude-sonnet-4-6 via Anthropic SDK (replace OpenAI dependency)

---

### Phase 3 — Platform Intelligence (Weeks 13–20)

#### Agent 11: `territory-intelligence`
**Scope**: AI-suggested territory boundaries based on user's existing searches, drive-time polygons (OSRM/NextBillion), and demographic clustering (Census API). Example: "Suggest optimal territory for roofing contractor in Phoenix metro."

**Recommended APIs**: OSRM (self-hosted), Census API (free), NextBillion.ai (routing)

---

#### Agent 12: `tradezone-ai-engine`
**Scope**: Commercial market intelligence for TradeZone AI product — permit volume trend analysis, contractor concentration heatmaps, lead scoring based on property age/condition signals.

**Stack**: ClickHouse analytics (already in Terraform plan), Celery aggregation tasks, recharts visualization

---

#### Agent 13: `signal-api-sdk`
**Scope**: Phase 4 public API layer. OpenAPI spec generation, SDK generation (TypeScript + Python), developer documentation via Mintlify, API key management, rate limiting middleware.

**Subagent types**: `sdk-specialist` + `api-specialist`

---

## 3. Custom Skills to Add

Create these as custom Claude Code slash commands in `.claude/commands/`:

| Skill | Description |
|---|---|
| `/maptelli-test` | Run pytest + Jest + type-check in parallel, report summary |
| `/maptelli-migrate` | Run Alembic migrations + verify schema |
| `/maptelli-seed` | Populate dev DB with realistic mock properties (PostGIS geometries) |
| `/maptelli-docker` | Bring up full stack (postgres, redis, backend, frontend) via docker compose |
| `/maptelli-audit` | Security audit: check for hardcoded secrets, exposed endpoints, OWASP checks |

---

## 4. External Integrations — Priority Ranking

| Integration | Product(s) | Cost | Priority |
|---|---|---|---|
| NREL PVWatts API | SolarFit | Free | P1 |
| NOAA Storm Events | StormShield | Free | P1 |
| Census Bureau API | All products | Free | P1 |
| FEMA NFHL | StormShield | Free | P1 |
| **Anthropic Claude API** | AI Search + summaries | Pay-per-use | P1 |
| Nearmap / Vexcel | RoofIQ + SolarFit | Commercial | P2 |
| ATTOM Data | Property enrichment | Commercial | P2 |
| OpenPermit.org | PermitScope | Free tier | P2 |
| CoreLogic HazardHub | StormShield | Commercial | P3 |
| Regrid Parcel API | Parcel boundaries | Commercial | P3 |

---

## 5. MCP Servers to Enable

| MCP Server | Use Case |
|---|---|
| GitHub MCP (active via Docker) | PR automation, issue tracking, CI status |
| Supabase MCP | Consider migrating auth to Supabase Auth (eliminates Agent 1 scope) |
| Vercel MCP | Deploy previews from Claude Code for frontend |
| Linear MCP | Track the 4-phase roadmap as structured issues |

---

## 6. AI Model Strategy

The codebase imports `openai` but should shift to Claude for all core intelligence features:

```typescript
// Replace in ai-search-bar.tsx and future AI features
// FROM:
import OpenAI from 'openai'

// TO:
import Anthropic from '@anthropic-ai/sdk'
const client = new Anthropic()

// Use claude-sonnet-4-6 for:
// - Natural language → PropertyFilters (structured output + Zod)
// - Property analysis summaries
// - Territory naming suggestions
// - Alert digest smart summarization
```

**Why Claude over GPT-4 for this domain:**
- Superior structured output for complex geospatial filter schemas
- Better reasoning over real estate and construction terminology
- Native tool use for multi-step property queries
- Larger context window for bulk property dataset analysis

---

## 7. Recommended Development Queue

```
Week 1–2:   auth-implementation         → unblocks all multi-user features
Week 2–3:   analytics-dashboard         → demo-ready, investor visibility
Week 3–4:   alert-system-completion     → closes biggest user-facing gap
Week 3–4:   test-coverage-bootstrap     → run in parallel, prevents regression
Week 4–5:   terraform-infra             → production readiness
Week 5–6:   ai-natural-language-search  → differentiator, uses dormant AI deps
Week 6–8:   solarfit-ai-pipeline        → cheapest AI product (NREL free API)
Week 6–8:   stormshield-data-pipeline   → second cheapest (NOAA free data)
Week 8–10:  roofiq-ai-pipeline          → requires imagery API budget approval
Week 10–12: permitscope-integration     → OpenPermit.org free tier available
Week 12+:   territory-intelligence      → advanced, high differentiation
Week 15+:   signal-api-sdk              → Phase 4 monetization layer
```

---

## 8. Quick Wins (Can Start Now)

1. **Swap mock UUID for real auth** — `backend/app/api/v1/saved_searches.py:36` — single function, unlocks all user isolation
2. **Activate recharts** — `analytics/page.tsx` has the library installed, just needs component instantiation
3. **Wire AI search bar** — `ai-search-bar.tsx` exists but isn't connected to the Zustand map-store filters
4. **Real analytics queries** — `/api/v1/analytics` currently returns mock structure; PostGIS aggregations are straightforward
5. **Complete Terraform** — `providers.tf` is in place; a full `main.tf` with modules is a few hours of focused work

---

## Summary

Maptelli has the right architectural DNA — async FastAPI, PostGIS, Celery, React Query, MapLibre. The foundation is production-grade. The critical path forward:

1. **Close the auth gap** — everything else is blocked by the fake UUID
2. **Activate AI dependencies already installed** — swap OpenAI for Claude (claude-sonnet-4-6) for better structured output and domain reasoning
3. **Ship free AI products first** — SolarFit (NREL) and StormShield (NOAA) before committing budget to imagery APIs
4. **Use dedicated agents per AI product pipeline** — each product is sufficiently isolated to be built in parallel by separate subagents
5. **Signal API is the monetization endgame** — design toward it from Phase 1 with a clean, versioned API surface
