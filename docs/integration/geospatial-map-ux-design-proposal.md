# Maptelli Geospatial Map — End-to-End UX Design Proposal

> **Date**: 2026-03-16
> **Scope**: Full frontend redesign of the interactive geospatial map for professional services audiences
> **Status**: Proposed — awaiting implementation sign-off

---

## Current State Assessment

The frontend has solid bones but the map is not yet the *product* — it's a feature inside a dashboard. Key gaps:

| Area | Current | Gap |
| ---- | -------- | --- |
| Map layout | Embedded card, 600px tall | Needs full-screen immersive workspace |
| Layer controls | Floating checkbox card | Generic, no product context |
| Property panel | Right drawer, 2 AI tabs | Missing DrivewayPro, PermitScope, LotWatch, TradeZone |
| AI Search | Regex keyword matching | No real NLP, no spatial query |
| Navigation | 6 generic links | No persona-based views |
| Territory workflow | Draw exists in store | No post-draw intelligence surfaces |
| Routing | None | Field crews have no way to optimize visits |

---

## Target Audiences & Their Jobs-to-be-Done

### 1. Roofing & Solar Contractors

**Goal**: Find aging/damaged roofs in a service radius, generate a canvassing route, close leads
**Critical workflow**: Draw radius around shop → see all 15+ year roofs color-coded by condition → export optimized drive route → track who answered

### 2. Driveway & Landscaping Services

**Goal**: Identify neighborhoods with deferred maintenance, batch quote jobs efficiently
**Critical workflow**: Street-level satellite view → cracking severity heatmap → segment by neighborhood → bulk export with cost estimates

### 3. Local Cities / Code Enforcement

**Goal**: Track permit activity, flag non-compliant construction, plan inspector routes
**Critical workflow**: Draw jurisdiction boundary → see permit heatmap → filter expired/no-permit builds → assign inspector routes

### 4. Real Estate Investors / Flippers

**Goal**: Identify undervalued properties with high improvement ROI
**Critical workflow**: Filter by construction activity score + permit gap → overlay solar/roof ROI → compare side-by-side → save territory with alerts

### 5. HOA Management / Property Managers

**Goal**: Survey portfolio condition at a glance, schedule maintenance
**Critical workflow**: Multi-territory view → LotWatch lawn scores + DrivewayPro condition → drill to worst performers → generate work orders

---

## Design Architecture Proposal

### Layout: Map-First, Full-Screen Workspace

The map becomes the entire viewport. All UI floats *over* it as contextual panels. No more dashboard-embedded map.

```text
┌──────────────────────────────────────────────────────────┐
│ [Logo] [Persona Mode ▼]    [AI Search ─────────] [User] │  ← Slim top bar (48px)
├───────────────────────────────────────────────────────────┤
│                                                           │
│  [◀ Layer Drawer]           [MAP CANVAS - 100% viewport] │
│                                                           │
│  ┌──Floating Toolbar──┐                                   │
│  │ ✏ Draw  🔍 Filter  │                   [Property       │
│  │ 📍 Route  📊 Stats │                    Detail         │
│  └────────────────────┘                    Drawer ▶]      │
│                                                           │
│  [Territory Stats Card]                                   │
│  ┌──────────────────────┐                                 │
│  │ 847 prospects found   │                                │
│  │ Est. job value: $2.1M │                                │
│  │ [Build Route]         │                                │
│  └──────────────────────┘                                 │
└──────────────────────────────────────────────────────────┘
```

---

## Feature Modules

### Module 1: Persona Mode Switcher

A top-bar dropdown that restructures the *entire* map experience — layers, color coding, default filters, and surfaced AI products all change to match the user's industry.

| Mode | Layers Active | Color Coding | Default Filter |
| ---- | -------------- | -------------- | ---------------- |
| **Roofer/Solar** | Roof outlines + solar heatmap | Condition gradient | Age > 10 years |
| **Driveway/Landscaping** | DrivewayPro overlay | Cracking severity | Sealing recommended |
| **City/Inspector** | Permit activity + parcels | Construction score | Active permits 90d |
| **Investor** | All AI layers | Combined ROI score | Permit gap + poor condition |
| **HOA/Manager** | LotWatch + DrivewayPro | Composite health | My territories |

---

### Module 2: Intelligent Layer Panel (Left Drawer)

Replace the floating checkbox card with a slide-out drawer:

- Grouped by **AI Product** with product icon + description
- Per-layer opacity sliders
- **Live count badges**: "3,241 properties in view"
- Smart suggestions: "Enable Solar Heatmap to find 847 high-ROI properties in this view"

---

### Module 3: Territory Intelligence Card

After drawing a territory, surface an auto-computed intelligence summary **over the map**:

```text
┌─────────────────────────────────────────────┐
│  "Northeast Atlanta" Territory — 847 props  │
│  ─────────────────────────────────────────  │
│  🏠 Poor/Fair Roofs:  312   (37%)           │
│  ☀  High Solar Score:  498   (59%)          │
│  🛣  Driveway repairs:  201   (24%)          │
│  💰 Est. total value: $4.2M                 │
│                                              │
│  [Build Canvass Route]  [Export List]        │
│  [Save as Alert]        [Push to Google Ads] │
└─────────────────────────────────────────────┘
```

---

### Module 4: Property Detail Panel — Tabbed

Completely rewrite the right panel with tabs for every AI product:

```text
[ Overview ] [ RoofIQ ] [ SolarFit ] [ DrivewayPro ] [ PermitScope ] [ LotWatch ]
```

- **Overview tab**: AI-generated insight headline ("This roof is 22 years old — 3.5x more likely to need replacement than neighborhood average"), quick stats, action buttons
- **RoofIQ tab**: Condition gauge, age timeline, material breakdown, cost estimate range
- **SolarFit tab**: Solar panel layout rendered *on the map*, shading analysis by season, ROI calculator
- **DrivewayPro tab**: Crack severity diagram, surface type, sealing recommendation, cost estimate
- **PermitScope tab**: Permit activity timeline, contractor history, open/expired status
- **LotWatch tab**: Lawn health score trend chart, vegetation index, irrigation analysis
- **Actions floating at bottom**: `Add to Route` · `Save Lead` · `Compare` · `Export PDF`

---

### Module 5: AI Command Bar (Real NLP)

Upgrade from regex matching to Claude-powered natural language query parsing:

> *"Show me Atlanta driveways in poor condition within 8 miles of Buckhead, exclude commercial"*

- Renders a structured filter set and animates the map to the result set
- Adds a **filter chip** above the map for each active constraint
- Suggests follow-up actions: *"93 matches — want to build a canvass route?"*
- Backend: new endpoint `POST /api/v1/properties/search/natural` that calls Claude to parse intent → returns structured `PropertyFilters` JSON

---

### Module 6: Route Builder

After filtering properties in a territory:

1. **"Build Route"** button appears in the territory intelligence card
2. Calls Mapbox Matrix API (available via MCP) for optimal waypoint ordering
3. Overlays the route on the map with numbered property pins
4. Shows estimated drive time + stop count + total estimated job value
5. Export options: **Google Maps link** · **Apple Maps** · **CSV with addresses** · **Salesforce push**

---

### Module 7: Field Mode (Mobile-First View)

When accessed on a phone or tablet:

- **Swipe-up property card** replaces right drawer
- **"I'm Here" button** — centers map on GPS location and shows nearby prospects
- **Next Stop card** — persistent bottom bar showing next property in active route
- **Tap to mark visited**: status dots per property (No Answer / Quoted / Sold / Declined)
- Route progress tracker: "Stop 4 of 18 · 2.3 miles remaining"

---

## Design System Upgrades

| Component | Current | Proposed |
| ----------- | --------- | --------- |
| Property markers | Unstyled points | Color-coded circles by AI score; cluster bubbles with count |
| Layer toggles | Raw HTML checkboxes | shadcn/ui `Switch` with product icons and live counts |
| Search bar | Input + button | Full-width command palette (`cmdk`) with NLP chip filters |
| Side nav | Wide text links (256px) | Icon-only collapsible rail (64px) — gains 192px of map canvas |
| Property panel | Static cards | Animated tab panels with micro-charts |
| Heatmap | Not implemented | Deck.gl `HeatmapLayer` per AI product score field |
| Territory draw | Basic polygon only | Polygon + radius + freehand + rectangle with snap-to-parcel |
| Mobile | Not addressed | Swipe-up sheet, GPS centering, route progress bar |

---

## Implementation Phases

### Phase 1 — Map Canvas Foundation

**Skill**: `/map-layers`

- Full-screen map layout (replace dashboard embed)
- Collapsible icon-rail side nav (64px wide)
- Slim 48px top bar with persona mode switcher
- Color-coded property markers by active persona score
- Deck.gl `HeatmapLayer` per AI product
- Property clustering with `supercluster`

### Phase 2 — Territory Intelligence

**Skills**: `/map-layers` + `/property-ui`

- Territory draw → auto-compute intelligence card overlay
- Intelligent layer drawer (replace floating checkbox card)
- Territory stats card floating over map
- "Save Territory + Set Alert" flow end-to-end

### Phase 3 — Property Detail Rewrite

**Skill**: `/property-ui`

- Tabbed property panel for all 5 AI products
- AI insight headline card per property (Claude-generated)
- DrivewayPro, PermitScope, and LotWatch tab implementations
- "Add to Route" + "Save Lead" CTA wiring

### Phase 4 — AI Search & NLP

**Skills**: `/property-ui` + `/ai-pipeline`

- `cmdk` command palette replacing the current input
- `POST /api/v1/properties/search/natural` endpoint with Claude parsing
- Filter chips above the map with remove/edit support
- Follow-up suggestion cards after search

### Phase 5 — Route Builder

**Skill**: `/map-layers` (Mapbox MCP routing)

- Mapbox Matrix API integration for optimal ordering
- Route polyline overlay with numbered waypoints on map
- Field mode mobile view
- Export to Google Maps / CSV / Apple Maps

### Phase 6 — City/Inspector Mode

**Skill**: `/ai-pipeline` (PermitScope + StormShield/ordinance layer)

- Permit activity heatmap with date range filter
- Jurisdiction territory type with boundary auto-snap
- Inspector route generation from filtered violation list
- Permit status workflow (Open → Inspected → Closed)

---

## Technical Stack Additions Required

| Need | Solution | Notes |
| ---- | ---------- | ------- |
| NLP search parsing | Claude API | New FastAPI endpoint, async |
| Route optimization | Mapbox Matrix API | Available via MCP server |
| Heatmap rendering | `@deck.gl/aggregation-layers` | `HeatmapLayer` on top of MapLibre |
| Command palette | `cmdk` | Already used in shadcn ecosystem |
| Mini charts in panel | `recharts` | Already in many Next.js/shadcn setups |
| Mobile swipe cards | shadcn/ui `Sheet` (bottom variant) | No new dependency |
| Property clustering | `supercluster` | Pairs with MapLibre GeoJSON source |
| Field mode GPS | Browser Geolocation API | No dependency needed |

---

## Prioritized Quick Wins

If only one phase ships first, **Phase 1 + 2 delivers the highest perceived value**:

1. **Full-screen map** with icon-rail nav — transforms the product feeling from "dashboard with a map" to "map-first intelligence platform"
2. **Persona mode switcher** — makes the tool feel purpose-built for each vertical rather than generic
3. **Territory intelligence card** — this is the "aha moment" for field sales teams; seeing "847 prospects, $4.2M estimated value" after a single draw gesture is what converts free trials to paid seats

---

## Related Documents

- [`free-scalable-mapping-solution.md`](./free-scalable-mapping-solution.md) — MapLibre + tile server architecture
- [`nextbillion-ai-integration-guide.md`](./nextbillion-ai-integration-guide.md) — NextBillion.ai routing reference
- [`ui-ux-preservation-guide.md`](./ui-ux-preservation-guide.md) — Design system constraints
- [`../planning/DEVELOPMENT_PLAN.md`](../planning/DEVELOPMENT_PLAN.md) — Overall roadmap
