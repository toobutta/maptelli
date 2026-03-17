# Maptelli — Active Development Workstream

> **Last Updated**: 2026-03-17
> **Status**: Active
> **Build Phase**: ~35-40% complete

This is the single source of truth for all active development. Tasks move here from `ROADMAP.md` when work begins and to `Completed_Task.md` when implemented end-to-end (code written, tested, functional — not just files created).

---

## Phase 1: Foundation & MVP Completion

**Goal**: Close critical gaps that block all downstream features
**Timeline**: Weeks 1–4
**Status**: NOT STARTED

---

### 1.1 JWT Authentication

**Priority**: CRITICAL — blocks all multi-user features
**Agent**: `backend-execution-executive` + `frontend-ux-executive`

| # | Subtask | Status | Notes |
|---|---------|--------|-------|
| 1.1.1 | Create `User` model with password hashing (bcrypt) | ⬜ TODO | SQLAlchemy model in `app/models/` |
| 1.1.2 | Auth routes: `POST /register`, `POST /login`, `POST /refresh` | ⬜ TODO | FastAPI router in `app/api/v1/auth.py` |
| 1.1.3 | JWT token issuance + refresh token rotation | ⬜ TODO | `app/core/security.py` |
| 1.1.4 | Replace all `get_current_user_id()` mock UUIDs with real auth | ⬜ TODO | Affects saved_searches, google_ads, territories |
| 1.1.5 | Next.js login/signup pages | ⬜ TODO | `app/(auth)/login/page.tsx`, `signup/page.tsx` |
| 1.1.6 | Zustand user store + Axios token interceptors | ⬜ TODO | `lib/stores/user-store.ts`, `lib/api/client.ts` |
| 1.1.7 | Next.js middleware route guard | ⬜ TODO | `middleware.ts` at frontend root |
| 1.1.8 | User profile/settings page | ⬜ TODO | Replace current settings stub |

---

### 1.2 Test Coverage Bootstrap

**Priority**: HIGH — 0% coverage is a risk multiplier
**Agent**: `testing-automation`

| # | Subtask | Status | Notes |
|---|---------|--------|-------|
| 1.2.1 | pytest fixtures: async DB session, test client, auth headers | ⬜ TODO | `backend/tests/conftest.py` |
| 1.2.2 | Property routes test suite | ⬜ TODO | Search, detail, RoofIQ/SolarFit endpoints |
| 1.2.3 | Territory routes test suite | ⬜ TODO | CRUD + spatial query |
| 1.2.4 | Saved search + alert routes test suite | ⬜ TODO | CRUD + alert config + test alert |
| 1.2.5 | Google Ads routes test suite | ⬜ TODO | OAuth flow, audience CRUD |
| 1.2.6 | Jest tests for React Query hooks | ⬜ TODO | `useProperties`, `useTerritories`, etc. |
| 1.2.7 | Component tests for critical UI (map, property panel) | ⬜ TODO | React Testing Library |
| 1.2.8 | GitHub Actions CI workflow | ⬜ TODO | pytest + Jest + mypy + ESLint on PR |

---

### 1.3 Analytics Dashboard (Wire to Real Data)

**Priority**: HIGH — most visible placeholder to demo audiences
**Agent**: `frontend-ux-executive`

| # | Subtask | Status | Notes |
|---|---------|--------|-------|
| 1.3.1 | Replace hardcoded mock data with React Query hooks | ⬜ TODO | Wire to existing `/api/v1/analytics` |
| 1.3.2 | Property count trend chart (recharts) | ⬜ TODO | `recharts` already installed |
| 1.3.3 | Territory coverage summary | ⬜ TODO | |
| 1.3.4 | Alert delivery rate metrics | ⬜ TODO | |
| 1.3.5 | Google Ads audience size history chart | ⬜ TODO | |

---

### 1.4 Alert System Completion

**Priority**: HIGH — backend exists, frontend not wired
**Agent**: `backend-execution-executive` + `frontend-ux-executive`

| # | Subtask | Status | Notes |
|---|---------|--------|-------|
| 1.4.1 | Fix unsubscribe token (currently `None`) | ⬜ TODO | `alert_tasks.py` — derive from user prefs |
| 1.4.2 | Wire alert history display in frontend | ⬜ TODO | |
| 1.4.3 | Toast notifications on alert triggers | ⬜ TODO | |
| 1.4.4 | Email preference settings in settings page | ⬜ TODO | |
| 1.4.5 | Verify Celery Beat schedule runs correctly | ⬜ TODO | instant/daily/weekly/monthly cycles |

---

### 1.5 Terraform Infrastructure

**Priority**: MEDIUM — needed before any deployment
**Agent**: `infrastructure-devops-agent`

| # | Subtask | Status | Notes |
|---|---------|--------|-------|
| 1.5.1 | VPC module (public/private subnets, NAT) | ⬜ TODO | `infrastructure/terraform/` |
| 1.5.2 | RDS module (PostgreSQL + PostGIS) | ⬜ TODO | |
| 1.5.3 | ElastiCache module (Redis) | ⬜ TODO | |
| 1.5.4 | EKS cluster module | ⬜ TODO | |
| 1.5.5 | S3 bucket for tile storage | ⬜ TODO | |
| 1.5.6 | Environment configs (dev/staging/prod) | ⬜ TODO | |

---

## Phase 2: Map-First UX Overhaul

**Goal**: Transform from "dashboard with map" to "map-first platform"
**Timeline**: Weeks 3–6 (overlaps Phase 1 after auth lands)
**Status**: NOT STARTED
**Source**: `docs/integration/CONSOLIDATED_ROADMAP.md`

---

### 2.1 Full-Screen Map Layout

**Priority**: HIGH — transforms product feel
**Agent**: `frontend-ux-executive`

| # | Subtask | Status | Notes |
|---|---------|--------|-------|
| 2.1.1 | Restructure layout: 48px top bar + 100% viewport map | ⬜ TODO | Replace dashboard-embedded 600px card |
| 2.1.2 | Floating toolbar (Draw, Filter, Route, Stats) | ⬜ TODO | |
| 2.1.3 | Collapsible left layer drawer | ⬜ TODO | |
| 2.1.4 | Collapsible right property detail drawer | ⬜ TODO | |

---

### 2.2 Agent Mode Switcher

**Priority**: HIGH — makes tool feel purpose-built per industry
**Agent**: `frontend-ux-executive`

| # | Subtask | Status | Notes |
|---|---------|--------|-------|
| 2.2.1 | Agent mode dropdown in top bar | ⬜ TODO | Roofer/Solar, Driveway, City/Inspector, Investor, HOA |
| 2.2.2 | Mode-specific layer presets and color coding | ⬜ TODO | |
| 2.2.3 | Mode-specific default filters | ⬜ TODO | |
| 2.2.4 | Persist selected mode in Zustand store | ⬜ TODO | |

---

### 2.3 Property Visualization Upgrades

**Priority**: MEDIUM
**Agent**: `frontend-ux-executive`

| # | Subtask | Status | Notes |
|---|---------|--------|-------|
| 2.3.1 | Condition-based color markers (green/yellow/red/gray) | ⬜ TODO | |
| 2.3.2 | Supercluster marker clustering | ⬜ TODO | `supercluster` already installed |
| 2.3.3 | Deck.gl HeatmapLayer per AI product score | ⬜ TODO | |

---

### 2.4 Territory Intelligence Card

**Priority**: HIGH — the "aha moment" for sales teams
**Agent**: `frontend-ux-executive`

| # | Subtask | Status | Notes |
|---|---------|--------|-------|
| 2.4.1 | Auto-computed territory summary after drawing | ⬜ TODO | Property count, condition breakdown, est. value |
| 2.4.2 | Action buttons: Build Route, Export, Save Alert, Push to Ads | ⬜ TODO | Wire to existing endpoints |

---

### 2.5 Property Detail Panel Rewrite

**Priority**: MEDIUM
**Agent**: `frontend-ux-executive`

| # | Subtask | Status | Notes |
|---|---------|--------|-------|
| 2.5.1 | Tabbed interface: Overview, RoofIQ, SolarFit, DrivewayPro, PermitScope | ⬜ TODO | |
| 2.5.2 | Action buttons per tab (Add to Route, Save Lead, Compare, Export PDF) | ⬜ TODO | |

---

## Active Bug Fixes & Polish

| # | Issue | Status | File |
|---|-------|--------|------|
| B.1 | OAuth state stored in-memory dict (should use Redis) | ⬜ TODO | `google_ads.py` |
| B.2 | Map filter navigation not wired in searches page | ⬜ TODO | `searches/page.tsx` |
| B.3 | Audience builder flow incomplete | ⬜ TODO | `audience-builder.tsx` |
| B.4 | Territory draw mode gaps | ⬜ TODO | `territory-draw-controls.tsx` |
| B.5 | Saved search dialog form wiring incomplete | ⬜ TODO | `saved-search-dialog.tsx` |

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
