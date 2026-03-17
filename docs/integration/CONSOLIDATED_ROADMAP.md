# Maptelli Consolidated Development Roadmap

> **Date**: 2026-03-16
> **Status**: Active
> **Scope**: Unified path forward from all integration plans

---

## Executive Summary

This document consolidates all existing integration plans into a single, actionable roadmap for Maptelli development.

### Key Decisions Made

| Decision | Choice | Rationale |
|----------|--------|-----------|
| **Map Engine** | MapLibre GL + PMTiles | FREE ($12/yr), unlimited scale, self-hosted |
| **UI Approach** | Map-first, full-screen workspace | Transform from "dashboard with map" to "map-first platform" |
| **Persona System** | Agent mode (not "persona") | Industry-specific views for different user types |

### Source Documents Consolidated

1. `free-scalable-mapping-solution.md` — MapLibre + PMTiles infrastructure
2. `geospatial-map-ux-design-proposal.md` — UX overhaul plan
3. `nextbillion-ai-integration-guide.md` — Reference for UI/UX patterns
4. `ui-ux-preservation-guide.md` — Hybrid approach guidance

---

## Current State Assessment

### Frontend (Already Implemented)

| Component | Status | Location |
|-----------|--------|----------|
| MapLibre GL JS | ✅ Installed | `maplibre-gl@5.11.0` |
| react-map-gl | ✅ Installed | `react-map-gl@8.1.0` |
| Deck.gl | ✅ Installed | `@deck.gl/layers@9.2.2` |
| supercluster | ✅ Installed | `supercluster@8.1.0` |
| Zustand map store | ✅ Exists | `lib/stores/map-store.ts` |
| Map container | ✅ Exists | `components/map/map-container.tsx` |
| Integrated map | ⚠️ Mock data | `components/map/maptelli-integrated-map.tsx` |

### Backend (Already Implemented)

| Endpoint | Status | Location |
|----------|--------|----------|
| `/api/v1/properties` | ✅ Exists | `backend/app/api/v1/properties.py` |
| `/api/v1/territories` | ✅ Exists | `backend/app/api/v1/territories.py` |
| `/api/v1/saved-searches` | ✅ Exists | `backend/app/api/v1/saved_searches.py` |
| `/api/v1/analytics` | ✅ Exists | `backend/app/api/v1/analytics.py` |
| `/api/v1/google-ads` | ✅ Exists | `backend/app/api/v1/google_ads.py` |

### Gaps to Address

| Gap | Priority | Effort |
|-----|----------|--------|
| Full-screen map layout | HIGH | 2-3 days |
| Agent mode switcher | HIGH | 1-2 days |
| Real API data (not mock) | HIGH | 1 day |
| PMTiles tile server | MEDIUM | 2-3 days |
| Territory intelligence card | HIGH | 2 days |
| AI product tabs (RoofIQ, etc.) | MEDIUM | 3-5 days |
| NLP search endpoint | LOW | 2-3 days |
| Route builder | LOW | 3-4 days |

---

## Phase 1: Map Canvas Foundation (Priority)

**Goal**: Transform dashboard-embedded map into full-screen map-first workspace

### 1.1 Layout Restructure

**Current**: Map is a 600px card inside a dashboard page
**Target**: Full-screen map with floating UI panels

```
┌──────────────────────────────────────────────────────────┐
│ [Logo] [Agent Mode ▼]    [AI Search ─────────] [User] │  ← 48px top bar
├───────────────────────────────────────────────────────────┤
│                                                           │
│  [◀ Layer Drawer]           [MAP CANVAS - 100% viewport] │
│                                                           │
│  ┌──Floating Toolbar──┐                                   │
│  │ ✏ Draw  🔍 Filter  │                   [Property       │
│  │ 📍 Route  📊 Stats │                    Detail         │
│  └────────────────────┘                    Drawer ▶]      │
│                                                           │
└──────────────────────────────────────────────────────────┘
```

### 1.2 Agent Mode Switcher

Replace "persona mode" with "Agent" dropdown in top bar:

| Agent Mode | Layers Active | Color Coding | Default Filter |
|------------|---------------|--------------|----------------|
| **Roofer/Solar** | Roof outlines + solar heatmap | Condition gradient | Age > 10 years |
| **Driveway/Landscaping** | DrivewayPro overlay | Cracking severity | Sealing recommended |
| **City/Inspector** | Permit activity + parcels | Construction score | Active permits 90d |
| **Investor** | All AI layers | Combined ROI score | Permit gap + poor condition |
| **HOA/Manager** | LotWatch + DrivewayPro | Composite health | My territories |

### 1.3 Color-Coded Property Markers

Implement condition-based markers:

| Condition | Color | Marker Style |
|-----------|-------|--------------|
| Excellent | Green (#22c55e) | Filled circle |
| Good | Light green (#4ade80) | Filled circle |
| Fair | Yellow (#eab308) | Filled circle |
| Poor | Red (#ef4444) | Filled circle |
| Unknown | Gray (#9ca3af) | Outlined circle |

### 1.4 Deck.gl HeatmapLayer

Add heatmap visualization per AI product score:

```typescript
import { HeatmapLayer } from '@deck.gl/aggregation-layers'

// Roof condition heatmap
new HeatmapLayer({
  id: 'roof-condition-heatmap',
  data: properties,
  getPosition: p => p.coordinates,
  getWeight: p => p.roofConditionScore,
  radiusPixels: 60,
  intensity: 1,
  threshold: 0.05
})
```

### 1.5 Property Clustering

Use `supercluster` for marker clustering:

```typescript
import Supercluster from 'supercluster'

const cluster = new Supercluster({
  radius: 40,
  maxZoom: 16
})
cluster.load(properties)
```

---

## Phase 2: Territory Intelligence

**Goal**: Surface actionable intelligence after drawing territories

### 2.1 Intelligent Layer Drawer (Left Panel)

Replace floating checkbox card with slide-out drawer:

- Grouped by AI Product with icon + description
- Per-layer opacity sliders
- Live count badges: "3,241 properties in view"
- Smart suggestions

### 2.2 Territory Intelligence Card

After drawing, show auto-computed summary:

```
┌─────────────────────────────────────────────┐
│  "Northeast Atlanta" Territory — 847 props  │
│  ─────────────────────────────────────────  │
│  🏠 Poor/Fair Roofs:  312   (37%)           │
│  ☀  High Solar Score:  498   (59%)          │
│  🛣  Driveway repairs:  201   (24%)          │
│  💰 Est. total value: $4.2M                 │
│                                              │
│  [Build Route]  [Export List]               │
│  [Save Alert]   [Push to Google Ads]        │
└─────────────────────────────────────────────┘
```

### 2.3 Save Territory + Alert Flow

Wire up to existing `/api/v1/territories` and `/api/v1/saved-searches` endpoints.

---

## Phase 3: Property Detail Rewrite

**Goal**: Tabbed panel for all AI products

### 3.1 Tab Structure

```
[ Overview ] [ RoofIQ ] [ SolarFit ] [ DrivewayPro ] [ PermitScope ] [ LotWatch ]
```

### 3.2 Tab Content

| Tab | Content |
|-----|---------|
| **Overview** | AI-generated insight headline, quick stats, action buttons |
| **RoofIQ** | Condition gauge, age timeline, material breakdown, cost estimate |
| **SolarFit** | Solar panel layout on map, shading analysis, ROI calculator |
| **DrivewayPro** | Crack severity diagram, surface type, sealing recommendation |
| **PermitScope** | Permit activity timeline, contractor history, open/expired status |
| **LotWatch** | Lawn health score trend, vegetation index, irrigation analysis |

### 3.3 Action Buttons

- `Add to Route`
- `Save Lead`
- `Compare`
- `Export PDF`

---

## Phase 4: AI Search & NLP

**Goal**: Natural language property search

### 4.1 Command Palette

Replace current search with `cmdk` command palette:

> *"Show me Atlanta driveways in poor condition within 8 miles of Buckhead, exclude commercial"*

### 4.2 Backend Endpoint

New endpoint: `POST /api/v1/properties/search/natural`

```python
@router.post("/search/natural")
async def natural_language_search(
    query: str,
    current_user: User = Depends(get_current_user)
) -> PropertySearchResult:
    # Call Claude to parse intent
    filters = await claude_service.parse_search_intent(query)
    # Execute structured search
    return await property_service.search(filters)
```

### 4.3 Filter Chips

Show active constraints as removable chips above map.

---

## Phase 5: Route Builder

**Goal**: Optimize canvassing routes for field crews

### 5.1 Mapbox Matrix API Integration

Use existing Mapbox MCP server for route optimization.

### 5.2 Route Features

- Route polyline overlay with numbered waypoints
- Estimated drive time + stop count
- Export: Google Maps link, Apple Maps, CSV

### 5.3 Field Mode (Mobile)

- Swipe-up property card
- "I'm Here" GPS button
- Route progress tracker

---

## Phase 6: City/Inspector Mode

**Goal**: Permit tracking and inspector route generation

### 6.1 Features

- Permit activity heatmap with date range filter
- Jurisdiction territory with boundary auto-snap
- Inspector route from filtered violations
- Permit status workflow (Open → Inspected → Closed)

---

## Infrastructure Requirements

### PMTiles Setup (MapLibre Backend)

| Step | Action | Effort |
|------|--------|--------|
| 1 | Generate PMTiles for California | 2-4 hours |
| 2 | Upload to Cloudflare R2 (FREE 100GB) | 1 hour |
| 3 | Configure CDN URL in frontend | 30 min |
| 4 | Set up tile refresh pipeline | 2 hours |

### Commands

```bash
# Generate PMTiles (using planetiler or similar)
planetiler --area california --output california.pmtiles

# Upload to Cloudflare R2
aws s3 cp california.pmtiles s3://maptelli-tiles/ \
  --endpoint-url https://[account].r2.cloudflarestorage.com

# Frontend config
TILES_URL=https://cdn.maptelli.com/california.pmtiles
```

---

## Effort Estimates

| Phase | Duration | Dependencies |
|-------|----------|--------------|
| Phase 1: Map Canvas | 2-3 weeks | None |
| Phase 2: Territory Intelligence | 1-2 weeks | Phase 1 |
| Phase 3: Property Detail | 2-3 weeks | Phase 1 |
| Phase 4: AI Search | 1-2 weeks | Phase 1, Claude API |
| Phase 5: Route Builder | 2 weeks | Phase 2, Mapbox MCP |
| Phase 6: City/Inspector | 1-2 weeks | Phase 2, PermitScope |

**Total: 8-14 weeks for full implementation**

---

## Quick Wins (Do First)

If resources are limited, prioritize these for maximum impact:

1. **Full-screen map layout** — Transforms product feel
2. **Agent mode switcher** — Makes tool feel purpose-built
3. **Territory intelligence card** — The "aha moment" for sales teams

These three items alone deliver the core value proposition and can be completed in 1-2 weeks.

---

## Next Steps

1. **Confirm this roadmap** with stakeholders
2. **Set up PMTiles infrastructure** (can be done in parallel)
3. **Begin Phase 1** with full-screen map layout
4. **Wire up real API data** (replace mock data)

---

*Last Updated: 2026-03-16*
*Status: Pending Approval*
