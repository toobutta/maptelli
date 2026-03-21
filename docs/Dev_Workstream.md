# Maptelli — Active Development Workstream

> **Last Updated**: 2026-03-21
> **Status**: Active
> **Build Phase**: ~35-40% complete
> **Strategy**: Map-first — ship a fully functional product before adding auth. Auth is intentionally last; all routes use a mock user ID until Sprint 6. Agent Modes are a future product offering, not part of this workstream.

This is the single source of truth for all active development. Tasks move here from `ROADMAP.md` when work begins and to `Completed_Task.md` when implemented end-to-end (code written, tested, functional — not just files created).

---

## Sprint 0: Map Tile & Data Foundation

**Goal**: Fix broken basemaps and add geocoding — the map is the product but currently shows street tiles labeled "satellite"
**Timeline**: Week 1
**Status**: ✅ COMPLETE
**Agent**: `frontend-ux-executive` + `api-specialist`
**Skill**: `/geocoding`
**Providers**: Mapbox (tiles + satellite) · Geocodio primary (geocoding) · HERE (fallback)

| # | Subtask | Status | Notes |
|---|---------|--------|-------|
| 0.1 | Add `NEXT_PUBLIC_MAPBOX_TOKEN` to frontend env | ✅ DONE | `MapTokenGate` guards map page; add to `frontend/.env.local` |
| 0.2 | Add `HERE_API_KEY` + `GEOCODIO_API_KEY` to backend env | ✅ DONE | Both fields in `app/core/config.py`; add to `backend/.env` |
| 0.3 | Rewrite `map-styles.ts` — replace CARTO URLs with Mapbox styles | ✅ DONE | `streets-v12`, `satellite-streets-v12`, `outdoors-v12` already correct |
| 0.4 | Wire Mapbox token via `transformRequest` in `map-container.tsx` | ✅ DONE | Resolves `mapbox://styles/...` → Mapbox API URL with token |
| 0.5 | Backend geocode proxy `GET /api/v1/geocoding/geocode` | ✅ DONE | Geocodio primary + HERE fallback; `geocoding_service.py` + routes |
| 0.6 | Frontend `useGeocode` React Query hook | ✅ DONE | Fixed URL path to `/geocoding/geocode`; debounced; 10min stale |
| 0.7 | Address search bar in map page | ✅ DONE | `AddressSearch` component wired into `map/page.tsx` — top-left float, fly-to on select |
| 0.8 | `BasemapStyle` type and `LayerControls` labels | ✅ DONE | "Satellite" / "Streets" / "Outdoors" labels and types already correct |
| 0.9 | Fix map filter navigation from searches page | ✅ DONE | Bug B.2 — `map/page.tsx` now reads URL params (`property_type`, `city`, etc.) and hydrates store |
| 0.10 | Fix territory draw bounds | ✅ DONE | Bug B.4 — `drawnBounds` state saves real bounds; `onDrawComplete` passes them correctly |

**Deliverable**: Real satellite imagery, working address search, map bugs fixed.

---

## Sprint 1: Map-First Layout

**Goal**: Transform from "dashboard with a map card" to "map IS the app"
**Timeline**: Week 2–3
**Status**: READY TO START
**Agent**: `frontend-ux-executive`
**Skills**: `/map-layers`, `/property-ui`

> **Sprint 0 context for Sprint 1**: `map/page.tsx` already has the full-screen layout (`fixed inset-0`, top: 48px), floating toolbar, left drawer (`LayerFilterDrawer`), and right drawer (`PropertyDetailDrawer`) scaffolded. Sprint 1 work is **completion and polish** of these existing components — not greenfield.

### Pre-sprint inventory (what exists vs. what's needed)

| Component | File | State |
|-----------|------|-------|
| Full-screen map layout | `app/(dashboard)/map/page.tsx` | ✅ Exists — `fixed inset-0` + `top: 48px` |
| Floating toolbar | `components/map/floating-toolbar.tsx` | ✅ Exists — Draw/Filter/Route/Stats buttons |
| Left filter drawer | `components/map/layer-filter-drawer.tsx` | ⚠️ Exists — needs filter controls wired |
| Right property detail drawer | `components/property/property-detail-drawer.tsx` | ⚠️ Exists — needs tab content filled in |
| Tabbed property detail | `property-detail-drawer.tsx` | ⚠️ Tab shell exists, tab content is stub |
| Per-tab action buttons | `property-detail-drawer.tsx` | ⚠️ Defined but not fully wired to handlers |

| # | Subtask | Status | Notes |
|---|---------|--------|-------|
| 1.1 | Full-screen map layout (48px top bar + 100vh map) | ✅ DONE | Already in `map/page.tsx` |
| 1.2 | Floating toolbar (Draw, Filter, Route, Stats) | ✅ DONE | `floating-toolbar.tsx` complete; address search added in Sprint 0 |
| 1.3 | Collapsible left layer/filter drawer | ⬜ TODO | `LayerFilterDrawer` exists — wire filter controls (property type, roof, solar, bounds) |
| 1.4 | Collapsible right property detail drawer | ⬜ TODO | `PropertyDetailDrawer` exists — fill in real content per tab |
| 1.5 | Tabbed property detail (Overview, RoofIQ, SolarFit, DrivewayPro, PermitScope) | ⬜ TODO | Wire real data from React Query hooks (use mock data → real API) |
| 1.6 | Per-tab action buttons (Add to Route, Save Lead, Compare, Export PDF) | ⬜ TODO | Wire action handlers in `map/page.tsx` switch statement |

**Deliverable**: Map-first layout. Product looks and feels like a real geospatial tool.

---

## Sprint 2: Property Visualization + Territory Intelligence

**Goal**: Make the data on the map meaningful — visual density, health indicators, and territory insights
**Timeline**: Week 3–4
**Status**: NOT STARTED
**Agent**: `frontend-ux-executive`
**Skills**: `/map-layers`, `/property-ui`

| # | Subtask | Status | Notes |
|---|---------|--------|-------|
| 2.1 | Condition-based color markers (green/yellow/red/gray) | ⬜ TODO | Visual property health at a glance |
| 2.2 | Supercluster marker clustering | ⬜ TODO | `supercluster` already installed; handles density at zoom-out |
| 2.3 | Deck.gl HeatmapLayer per AI product score | ⬜ TODO | Score-based heat visualization |
| 2.4 | Territory intelligence card (auto-computed summary) | ⬜ TODO | Property count, condition breakdown, est. value |
| 2.5 | Territory action buttons (Build Route, Export, Save Alert, Push to Ads) | ⬜ TODO | Wire to existing endpoints |
| 2.6 | Audience builder flow completion | ⬜ TODO | Bug B.3 — needed for "Push to Ads" action |

**Deliverable**: Map shows meaningful data density. Territory drawing produces instant insights — the "aha moment."

---

## Sprint 3: Analytics + Alert System Completion

**Goal**: Wire remaining data displays to real endpoints and close the alert loop
**Timeline**: Week 4–5
**Status**: NOT STARTED
**Agent**: `frontend-ux-executive` + `backend-execution-executive`
**Skills**: `/google-ads`, `/feature-ship`

| # | Subtask | Status | Notes |
|---|---------|--------|-------|
| 3.1 | Add missing analytics endpoints (`/property-trends`, `/alert-metrics`, `/audience-history`) | ⬜ TODO | Frontend calls these; backend only has `/dashboard` — **sync audit finding** |
| 3.2 | Fix `AnalyticsDashboardResponse` shape mismatch | ⬜ TODO | Frontend wraps in `{metrics,…}` object; backend returns flat — **sync audit finding** |
| 3.3 | Replace analytics mock data with React Query hooks | ⬜ TODO | Wire to real `/api/v1/analytics` endpoints |
| 3.4 | Property count trend chart (recharts) | ⬜ TODO | `recharts` already installed |
| 3.5 | Territory coverage summary | ⬜ TODO | |
| 3.6 | Alert delivery rate metrics | ⬜ TODO | |
| 3.7 | Google Ads audience size history chart | ⬜ TODO | |
| 3.8 | Fix unsubscribe token (currently `None`) | ⬜ TODO | `alert_tasks.py` — security fix |
| 3.9 | Wire alert history display in frontend | ⬜ TODO | |
| 3.10 | Toast notifications on alert triggers | ⬜ TODO | |
| 3.11 | Email preference settings | ⬜ TODO | Integrated into settings page |
| 3.12 | Verify Celery Beat schedule runs correctly | ⬜ TODO | instant/daily/weekly/monthly cycles |
| 3.13 | Saved search dialog form wiring | ⬜ TODO | Bug B.5 — complete the saved search flow |

**Deliverable**: All dashboards show real data. Alerts work end-to-end. No mock data anywhere.

---

## Sprint 4: Test Coverage + CI

**Goal**: Lock down all built features with tests and enforce quality going forward
**Timeline**: Week 5–6
**Status**: NOT STARTED
**Agent**: `backend-execution-executive` + `frontend-ux-executive`
**Skill**: `/test-suite`, `/infra`

| # | Subtask | Status | Notes |
|---|---------|--------|-------|
| 4.1 | pytest fixtures: async DB session, test client, mock user UUID | ⬜ TODO | `backend/tests/conftest.py`; use hardcoded mock UUID — auth is Sprint 6 |
| 4.2 | Property routes test suite | ⬜ TODO | Search, detail, RoofIQ/SolarFit/DrivewayPro/PermitScope endpoints |
| 4.3 | Territory routes test suite | ⬜ TODO | CRUD + spatial query |
| 4.4 | Saved search + alert routes test suite | ⬜ TODO | CRUD + alert config + test alert |
| 4.5 | Google Ads routes test suite | ⬜ TODO | OAuth flow, audience CRUD |
| 4.6 | Jest tests for React Query hooks | ⬜ TODO | `useProperties`, `useTerritories`, etc. |
| 4.7 | Component tests for critical UI (map, property panel) | ⬜ TODO | React Testing Library |
| 4.8 | GitHub Actions CI workflow | ⬜ TODO | pytest + Jest + mypy + ESLint on PR |

**Deliverable**: Backend and frontend have test coverage. CI enforces quality on every PR.

---

## Sprint 5: Platform Hardening (Audit Fixes)

**Goal**: Close structural gaps, fix performance bottlenecks, and harden security surface — all non-auth items from the audit
**Timeline**: Week 6–7
**Status**: NOT STARTED
**Agent**: `backend-execution-executive` + `frontend-ux-executive`
**Skills**: `/performance`, `/security`, `/sync-audit`

### 5a — Sync Fixes (from sync audit)

| # | Subtask | Status | Notes |
|---|---------|--------|-------|
| 5.1 | Add `GET /properties/{id}/drivewaypro` route to `properties.py` | ⬜ TODO | Model + schema exist; route is missing — frontend 404s |
| 5.2 | Add `GET /properties/{id}/permitscope` route to `properties.py` | ⬜ TODO | Model + schema exist; route is missing — frontend 404s |
| 5.3 | Add `useDrivewayPro()` + `usePermitScope()` hooks to `use-properties.ts` | ⬜ TODO | No hooks exist for these API functions |
| 5.4 | Add `useCompareProperties()` mutation hook → `use-comparison.ts` | ⬜ TODO | `compareProperties()` called directly with no hook |
| 5.5 | Create `frontend/lib/api/geocoding.ts` client | ⬜ TODO | 3 geocoding routes have no frontend API functions |
| 5.6 | Create `frontend/lib/api/bulk-import.ts` client | ⬜ TODO | `/bulk-import/properties` has no frontend caller |
| 5.7 | Migrate `territories.ts`, `google-ads.ts`, `comparison.ts`, `analytics.ts` from raw `fetch` → `apiClient` | ⬜ TODO | These bypass auth interceptors — will break silently when auth ships |
| 5.8 | Add `GEOCODIO_API_KEY`, `SENDGRID_FROM_EMAIL`, `SENDGRID_UNSUBSCRIBE_GROUP_ID`, `GOOGLE_ADS_REDIRECT_URI` to CLAUDE.md env table | ⬜ TODO | Env vars present in config.py but undocumented |

### 5b — Performance Fixes (from performance audit)

| # | Subtask | Status | Notes |
|---|---------|--------|-------|
| 5.9 | Add GiST spatial index on `Property.geometry` | ⬜ TODO | All viewport + spatial queries are full table scans without it |
| 5.10 | Add GiST spatial index on `Territory.geometry` | ⬜ TODO | `ST_Contains` queries scan every property row |
| 5.11 | Replace bounds filter with `ST_Intersects + ST_MakeEnvelope` | ⬜ TODO | Current lat/lng arithmetic ignores spatial index entirely |
| 5.12 | Fix N+1 `ST_AsGeoJSON` loop in `list_territories` | ⬜ TODO | 51+ DB round-trips per list call; combine into single projection |
| 5.13 | Add `Index("ix_properties_updated_at", "updated_at")` | ⬜ TODO | Default sort column has no index |
| 5.14 | Remove `echo=True` from SQLAlchemy engine | ⬜ TODO | Logs all SQL + PII to stdout in all environments |
| 5.15 | Replace `KEYS` with `SCAN` in `cache.clear_pattern` | ⬜ TODO | Blocking Redis O(N) call; will degrade under load |
| 5.16 | Add `useMemo` to `mappedProperties` + `mappedTerritories` in `MaptelliIntegratedMap` | ⬜ TODO | O(N) re-map on every keystroke |
| 5.17 | Wrap `PropertyMarker` in `React.memo` + stabilize `onClick` | ⬜ TODO | 500 re-renders on every marker selection |
| 5.18 | Remove unused `permitscope` joinedload from alert task | ⬜ TODO | Loaded but never read in email template |

### 5c — Security Fixes (non-auth, from security audit)

| # | Subtask | Status | Notes |
|---|---------|--------|-------|
| 5.19 | Strip `str(e)` from all HTTP 500 response bodies | ⬜ TODO | Leaks stack details, table names, SQL fragments to clients |
| 5.20 | Move OAuth state from in-memory dict → Redis with TTL | ⬜ TODO | In-memory breaks across workers; keys never expire |
| 5.21 | Disable Swagger/ReDoc in production (`docs_url=None` etc.) | ⬜ TODO | Full API schema visible to any attacker |
| 5.22 | Remove default value from `DATABASE_URL` in `config.py` | ⬜ TODO | Falls back to `postgres:postgres` if env not set; should fail loudly |
| 5.23 | Hardcode `ALGORITHM = "HS256"` as a Python constant (not env var) | ⬜ TODO | Env-configurable algorithm enables `alg=none` JWT attack |
| 5.24 | Replace MD5 with SHA-256 in `cache.generate_cache_key` | ⬜ TODO | MD5 is broken; trivial swap |
| 5.25 | Restrict CORS `allow_methods` + `allow_headers` to explicit lists | ⬜ TODO | `["*"]` is overly permissive |
| 5.26 | Add file size + MIME validation to `/bulk-import/properties` | ⬜ TODO | No cap on upload size; reads entire file into memory |

**Deliverable**: All sync gaps closed. No known performance bottlenecks. Security surface hardened for everything except auth.

---

## Sprint 6: JWT Authentication (Last)

**Goal**: Lock down the product for real multi-user access
**Timeline**: Week 7–8
**Status**: NOT STARTED
**Agent**: `backend-execution-executive` + `frontend-ux-executive`
**Skill**: `/auth`

| # | Subtask | Status | Notes |
|---|---------|--------|-------|
| 6.1 | Create `User` model with bcrypt password hashing | ⬜ TODO | SQLAlchemy model in `app/models/` |
| 6.2 | Auth routes: `POST /register`, `POST /login`, `POST /refresh` | ⬜ TODO | FastAPI router in `app/api/v1/auth.py` |
| 6.3 | JWT token issuance + refresh token rotation | ⬜ TODO | `app/core/security.py` |
| 6.4 | Replace all `get_current_user_id()` mock UUIDs with real auth dependency | ⬜ TODO | Affects `saved_searches`, `google_ads`, `territories`, `analytics` |
| 6.5 | Add auth dependency to `/properties`, `/bulk-import`, `/geocoding` routers | ⬜ TODO | Currently fully public — no auth at all on these |
| 6.6 | Next.js login/signup pages | ⬜ TODO | `app/(auth)/login/page.tsx`, `signup/page.tsx` |
| 6.7 | Zustand user store + Axios token interceptors | ⬜ TODO | `lib/stores/user-store.ts`; `apiClient` already has interceptor shell |
| 6.8 | Harden Next.js middleware: expand protected routes + JWT signature verification | ⬜ TODO | Current middleware only checks cookie presence, not validity |
| 6.9 | User profile/settings page | ⬜ TODO | Replace current settings stub |
| 6.10 | Update test fixtures for real JWT auth | ⬜ TODO | Swap mock UUID → real token generation in conftest |

**Deliverable**: Multi-user ready. Every route authenticated. MVP complete.

---

## Deferred (Post-MVP)

| Item | Reason |
|------|--------|
| Terraform infrastructure (VPC, RDS, EKS, etc.) | No deployment target yet — activate when ready to go live |
| Docker Compose local stack | Nice-to-have for onboarding; activate alongside infra |
| Agent Modes (mode switcher, presets, filters) | **Future product offering** — map features must exist first |
| AI Pipelines (Phase 3+) | Backlog — after MVP proven (RoofIQ, SolarFit, DrivewayPro, PermitScope pipelines) |

---

## Legend

| Symbol | Meaning |
|--------|---------|
| ⬜ TODO | Not started |
| 🔄 IN PROGRESS | Actively being worked on |
| ✅ DONE | Implemented end-to-end, moved to `Completed_Task.md` |
| ❌ BLOCKED | Waiting on dependency |

---

*Source plans: `docs/strategy/AI_DEVELOPMENT_STRATEGY.md`, `docs/integration/CONSOLIDATED_ROADMAP.md`, `docs/planning/DEVELOPMENT_PLAN.md`*
