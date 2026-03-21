# Maptelli UI/UX Specification — Sprints 0–5

> **Status**: Consolidated Specification
> **Created**: 2026-03-19
> **Supersedes**: `docs/UI_UX_SPEC_SPRINTS_0_5.md`, `docs/specs/UI_UX_SPRINT_SPEC.md`
> **Goal**: Transform Maptelli into a cutting-edge, map-first geospatial intelligence platform

---

## Table of Contents

1. [Vision & Design Principles](#1-vision--design-principles)
2. [Design System](#2-design-system)
3. [Sprint 0 — Map Tile & Data Foundation](#3-sprint-0--map-tile--data-foundation)
4. [Sprint 1 — Map-First Layout](#4-sprint-1--map-first-layout)
5. [Sprint 2 — Property Visualization + Territory Intelligence](#5-sprint-2--property-visualization--territory-intelligence)
6. [Sprint 3 — Analytics + Alert System](#6-sprint-3--analytics--alert-system)
7. [Sprint 4 — Test Coverage + CI](#7-sprint-4--test-coverage--ci)
8. [Sprint 5 — JWT Authentication](#8-sprint-5--jwt-authentication)
9. [Component Inventory](#9-component-inventory)
10. [State Architecture](#10-state-architecture)
11. [Technical Standards](#11-technical-standards)

---

## 1. Vision & Design Principles

### 1.1 Design Philosophy

Maptelli's UI embodies **Spatial Intelligence Design** — interfaces that feel like natural extensions of geographic space. The map is not just a feature; it's the canvas on which all other interactions are layered.

**Core Principles**:
1. **Map as Foundation** — The map fills the viewport. All UI floats above it like instruments in a cockpit.
2. **Glass & Depth** — Use frosted glass effects to create layered depth without obscuring the map.
3. **Spring Physics** — All animations feel natural with subtle bounce and overshoot.
4. **Dark Mode First** — Design dark interfaces that feel premium, with light mode as an alternative.
5. **Spatial Affordances** — UI elements positioned where they make geographic sense (left for layers, right for property details).

### 1.2 Cutting-Edge Design Elements

| Element | Implementation |
|---------|----------------|
| **Glass Morphism 2.0** | Frosted glass panels with subtle inner shadows, layered at 3 depth levels |
| **Spring Physics** | Natural spring animations (stiffness: 300, damping: 30) for drawers/modals |
| **Spatial UI** | Z-axis layering with shadows that communicate depth (0-8px elevation) |
| **Micro-interactions** | Hover: scale 1.02 + shadow lift; Click: scale 0.98; Loading: skeleton pulse |
| **Variable Typography** | Font weight 300-700 for hierarchy; optical sizing enabled |
| **Neumorphism Accents** | Subtle raised edges on floating panels in light mode |

### 1.3 Agent Assignment Overview

| Sprint | Primary Agent | Secondary Agent | Key Skills |
|--------|---------------|----------------|------------|
| 0 | `frontend-ux-executive` | `api-specialist` | `/map-layers` |
| 1 | `frontend-ux-executive` | — | `/property-ui`, `/map-layers` |
| 2 | `frontend-ux-executive` | — | `/map-layers`, `/property-ui` |
| 3 | `frontend-ux-executive` | `backend-execution-executive` | `/property-ui`, `/feature-ship` |
| 4 | `backend-execution-executive` | `frontend-ux-executive` | `/test-suite`, `/security` |
| 5 | `backend-execution-executive` | `frontend-ux-executive` | `/auth`, `/feature-ship` |

---

## 2. Design System

### 2.1 Color System

#### Primary Palette (HSL 142.1 — Emerald Green)

```css
--primary-50: 240 253 244;
--primary-100: 220 252 231;
--primary-200: 187 247 208;
--primary-300: 134 239 172;
--primary-400: 74 222 128;
--primary-500: 34 197 94;   /* Default */
--primary-600: 22 163 74;   /* Hover */
--primary-700: 21 128 61;   /* Active */
--primary-800: 22 101 52;
--primary-900: 20 83 45;
--primary-950: 5 46 22;
```

#### Property Condition Markers (5-Tier System)

| Tier | Color | Hex | HSL | Use Case |
|------|-------|-----|-----|----------|
| Excellent | Emerald | `#10b981` | 160 84% 30% | Premium properties |
| Good | Lime | `#84cc16` | 84 81% 49% | Well-maintained |
| Fair | Amber | `#f59e0b` | 38 92% 50% | Moderate wear |
| Poor | Rose | `#f43f5e` | 350 89% 60% | High-priority targets |
| Unknown | Slate | `#64748b` | 215 16% 47% | No data |

#### Analytics Chart Palette

```css
--chart-primary: 22 163 74;    /* Primary green */
--chart-secondary: 59 130 246;  /* Blue */
--chart-tertiary: 168 85 247;  /* Purple */
--chart-accent: 245 158 11;    /* Amber */
--chart-danger: 239 68 68;     /* Red */
```

#### Glass Effect Tokens

```css
/* Light mode glass */
--glass-bg: rgba(255 255 255 / 0.75);
--glass-border: rgba(255 255 255 / 0.20);
--glass-shadow: rgba(0 0 0 / 0.08);

/* Dark mode glass */
--glass-bg-dark: rgba(15 23 42 / 0.80);
--glass-border-dark: rgba(255 255 255 / 0.08);
--glass-shadow-dark: rgba(0 0 0 / 0.32);
```

### 2.2 Typography

```css
/* Font Stack */
--font-sans: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
--font-mono: 'JetBrains Mono', 'SF Mono', Monaco, monospace;

/* Variable Font Settings */
font-variation-settings: 'wght' 300 700, 'opsz' 9 24;

/* Scale */
--text-xs: 0.75rem;     /* 12px - Labels */
--text-sm: 0.875rem;    /* 14px - Secondary */
--text-base: 1rem;      /* 16px - Body */
--text-lg: 1.125rem;    /* 18px - Subheadings */
--text-xl: 1.25rem;     /* 20px - Headings */
--text-2xl: 1.5rem;     /* 24px - Page titles */
--text-3xl: 1.875rem;   /* 30px - Display */

/* Weights */
--font-light: 300;
--font-normal: 400;
--font-medium: 500;
--font-semibold: 600;
--font-bold: 700;
```

### 2.3 Spacing & Layout

```css
/* Base unit: 4px */
--space-1: 0.25rem;   /* 4px */
--space-2: 0.5rem;    /* 8px */
--space-3: 0.75rem;   /* 12px */
--space-4: 1rem;       /* 16px */
--space-6: 1.5rem;     /* 24px */
--space-8: 2rem;       /* 32px */
--space-12: 3rem;      /* 48px */
--space-16: 4rem;      /* 64px */

/* Map-First Layout Dimensions */
--top-bar-height: 48px;
--icon-rail-width: 64px;
--left-drawer-width: 300px;
--right-drawer-width: 400px;
--floating-toolbar-height: 56px;
--property-card-height: 120px; /* Mobile only */
```

### 2.4 Motion & Animation

#### Spring Configurations

```typescript
const springConfig = {
  // Snappy — for small UI elements (buttons, toggles)
  snappy: { stiffness: 400, damping: 30, mass: 0.5 },
  
  // Standard — for drawers, modals
  standard: { stiffness: 300, damping: 30, mass: 1 },
  
  // Bouncy — for celebratory moments
  bouncy: { stiffness: 200, damping: 20, mass: 1 },
  
  // Gentle — for subtle transitions
  gentle: { stiffness: 120, damping: 20, mass: 1 },
};
```

#### Animation Timings

| Element | Duration | Easing | Spring Config |
|---------|----------|--------|--------------|
| Drawer slide | 250ms | ease-out | `standard` |
| Drawer backdrop | 200ms | ease-in-out | — |
| Toolbar appear | 200ms | ease-out | `snappy` |
| Marker hover | 150ms | ease-out | `snappy` |
| Toast enter | 250ms | spring | `bouncy` |
| Toast exit | 200ms | ease-in | — |
| Tab switch | 150ms | ease | — |
| Cluster expand | 200ms | spring | `standard` |
| Button press | 100ms | ease-out | — |
| Skeleton pulse | 1.5s | ease-in-out | (loop) |

### 2.5 Shadows & Elevation

```css
/* Elevation levels */
--shadow-xs: 0 1px 2px rgba(0 0 0 / 0.04);
--shadow-sm: 0 2px 4px rgba(0 0 0 / 0.06);
--shadow-md: 0 4px 8px rgba(0 0 0 / 0.08);
--shadow-lg: 0 8px 16px rgba(0 0 0 / 0.10);
--shadow-xl: 0 16px 32px rgba(0 0 0 / 0.12);
--shadow-glow: 0 0 20px rgba(34 197 94 / 0.25);
```

### 2.6 Border Radius

```css
--radius-sm: 0.375rem;   /* 6px - Small elements */
--radius-md: 0.5rem;     /* 8px - Cards, inputs */
--radius-lg: 0.75rem;    /* 12px - Modals */
--radius-xl: 1rem;        /* 16px - Large panels */
--radius-2xl: 1.5rem;    /* 24px - Special cards */
--radius-full: 9999px;    /* Pills, avatars */
```

---

## 3. Sprint 0 — Map Tile & Data Foundation

### Agent Assignment

| Agent | Scope |
|-------|-------|
| `frontend-ux-executive` | 0.1, 0.3, 0.4, 0.6, 0.7, 0.8, 0.9, 0.10 |
| `api-specialist` | 0.2, 0.5 |

### Skill Triggers
- `/map-layers` — basemap rewrite, token wiring, layer control labels

### 3.1 Mapbox Token Integration

**Component**: `frontend/components/map/map-token-gate.tsx`

```tsx
interface MapTokenGateProps {
  children: React.ReactNode
}
```

**States**:
| State | UI |
|-------|-----|
| `loading` | Skeleton with pulsing map outline |
| `ready` | Full map render |
| `unconfigured` | Fullscreen overlay with setup instructions |

### 3.2 Map Styles Rewrite

**File**: `frontend/lib/constants/map-styles.ts`

```typescript
export const MAP_STYLES: Record<BasemapStyle, string> = {
  streets: 'mapbox://styles/mapbox/streets-v12',
  satellite: 'mapbox://styles/mapbox/satellite-streets-v12',
  terrain: 'mapbox://styles/mapbox/outdoors-v12',
};
```

**Token Injection** (in `map-container.tsx`):
```typescript
transformRequest={(url) => {
  if (url.startsWith('mapbox://')) {
    const transformed = url
      .replace('mapbox://styles/', 'https://api.mapbox.com/styles/v1/')
      .replace('mapbox://tiles/', 'https://api.mapbox.com/v4/');
    return { url: `${transformed}?access_token=${process.env.NEXT_PUBLIC_MAPBOX_TOKEN}` };
  }
  return { url };
}}
```

### 3.3 Basemap Switcher

**File**: `frontend/components/map/basemap-switcher.tsx`

**Design**: Segmented control with thumbnail previews (64x40px)

| Option | Label | Mapbox Style |
|--------|-------|-------------|
| S | Satellite | `satellite-streets-v12` |
| St | Streets | `streets-v12` |
| O | Outdoors | `outdoors-v12` |

### 3.4 Address Search Bar

**File**: `frontend/components/map/address-search-bar.tsx`

**Design**:
- Floating input, top-center of map, `z-50`
- Glass morphism background with backdrop blur
- 48px height, 360px width
- Placeholder: "Search address or place..."

**Behavior**:
1. Debounced input (300ms)
2. Dropdown shows up to 5 `GeocodeResult[]` items
3. On select: `flyTo({ center: [lng, lat], zoom: 16 })` + drop pin
4. Escape or click-away dismisses
5. Loading spinner during geocoding

**Component Tree**:
```
<AddressSearchBar>
  <InputGlass> <!-- glass morphism wrapper -->
    <SearchIcon />
    <Input placeholder="Search..." />
    <LoadingSpinner />
  </InputGlass>
  <SearchResultsDropdown glass>
    <SearchResultItem icon={MapPin} label={result.label} />
    <SearchResultItem icon={Building} label={result.label} />
  </SearchResultsDropdown>
</AddressSearchBar>
```

### 3.5 HERE Geocoding Integration

**Backend Endpoint**: `POST /api/v1/geocode`
- Wraps HERE API
- Returns: `{ lat, lng, label, bbox }`
- Key stays server-side

**Frontend Hook**: `frontend/lib/hooks/use-geocode.ts`

```typescript
interface GeocodeResult {
  lat: number;
  lng: number;
  label: string;
  bbox?: [number, number, number, number];
}

export function useGeocode(query: string) {
  return useQuery({
    queryKey: ['geocode', query],
    queryFn: () => geocodeApi.search(query),
    enabled: query.length >= 3,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
```

### 3.6 Type Updates

**File**: `frontend/types/map.ts`

```typescript
export type BasemapStyle = 'satellite' | 'streets' | 'terrain';
```

**Update `LayerControls` labels**: Rename "terrain" → "Outdoors"

### 3.7 Bug Fixes

**Bug B.2** — `frontend/app/(dashboard)/searches/page.tsx`:
- On "View on Map" click: serialize filters to Zustand store → `router.push('/map')` → map reads filters on mount

**Bug B.4** — `frontend/components/territory/territory-draw-controls.tsx`:
- Reset `drawMode` in store on cancel
- Cleanup handler removes incomplete polygons

### Acceptance Criteria

- [ ] Satellite basemap shows real aerial imagery
- [ ] Streets basemap shows labeled road map
- [ ] Outdoors basemap shows topographic/hiking style
- [ ] Address search returns HERE API results
- [ ] Selecting result flies map + drops pin
- [ ] Saved search "View on Map" applies filters correctly
- [ ] Territory draw cancel cleanly resets state

---

## 4. Sprint 1 — Map-First Layout

### Agent Assignment

| Agent | Scope |
|-------|-------|
| `frontend-ux-executive` | All tasks (1.1–1.6) |

### Skill Triggers
- `/property-ui` — property detail drawer, tabbed panel
- `/map-layers` — floating toolbar, layer drawer
- `/react-patterns` — component composition, performance

### 4.1 Layout Transformation

**Current Layout**:
```
┌─ TopNav (64px) ──────────────────────────┐
├─ SideNav (256px) ─┬─ Content ────────────┤
│  Dashboard        │  ┌─ Map Card (600px) │
│  Map              │  │                   │
│  Audiences        │  └───────────────────│
│  Alerts           │  Other dashboard...  │
│  Analytics        │                      │
│  Settings         │                      │
└───────────────────┴──────────────────────┘
```

**Target Layout**:
```
┌─ TopBar (48px) ─────────────────────────────────────┐
│ [Logo]  [Mode ▼]     [🔍 Search ──────────] [Avatar]│
├─────────────────────────────────────────────────────┤
│ [64px    │                                  │ 400px │
│  icon    │         MAP CANVAS               │ prop  │
│  rail]   │         (calc(100vh - 48px))     │ detail│
│          │                                  │ drawer│
│ 🗺 Map    │  ┌─Floating Toolbar─┐            │  ▶    │
│ 📊 Dash   │  │ ✏Draw 🔍Filter   │            │       │
│ 🔔 Alert  │  │ 📍Route 📊Stats  │            │       │
│ ⚙ Set    │  └──────────────────┘            │       │
│          │                                  │       │
│          │  ┌─Layer Drawer (300px)──┐      │       │
│          │  │ Basemap: [S] [St] [O] │      │       │
│          │  │ □ Parcels  □ Roofs    │      │       │
│          │  │ □ Solar    □ 3D Bldgs │      │       │
│          │  └───────────────────────┘      │       │
└──────────┴──────────────────────────────────┴───────┘
```

### 4.2 Top Bar (48px)

**File**: `frontend/components/layout/top-nav.tsx`

**Changes from current**:
- Reduce from 64px → 48px
- Remove breadcrumbs
- Center: Search bar (floating, from Sprint 0)
- Right: User avatar dropdown

### 4.3 Icon Rail Navigation (64px)

**File**: `frontend/components/layout/side-nav.tsx`

**Design**:
- Width: 64px (icon-only)
- Icons: 24px, centered
- Active indicator: 3px left border + dot below icon
- Hover: Background highlight + tooltip with label
- Tooltip: Appears after 500ms hover, positioned to right

| Icon | Label | Route |
|------|-------|-------|
| Map | Map | `/map` |
| LayoutDashboard | Dashboard | `/dashboard` |
| Bell | Alerts | `/alerts` |
| BarChart3 | Analytics | `/analytics` |
| Settings | Settings | `/settings` |

### 4.4 Floating Toolbar

**File**: `frontend/components/map/floating-toolbar.tsx`

**Design**:
- Position: `top: 64px`, horizontally centered
- Shape: Pill/rounded-full
- Background: Glass morphism (`backdrop-blur-xl bg-background/80`)
- Border: 1px `border-border/50`
- Shadow: `shadow-lg`
- Padding: `p-1.5`

**Button Layout**:

| Icon | Label | Action | State |
|------|-------|--------|-------|
| Pencil | Draw | Toggle polygon/radius draw mode | Active when drawing |
| Filter | Filter | Opens left layer drawer | Badge count for active filters |
| Route | Route | Opens route builder panel | Disabled (Sprint 5+), tooltip |
| BarChart3 | Stats | Toggle territory stats card | Active when stats visible |

**Draw Mode Submenu**:
When Draw is active, show dropdown with:
- `Pencil` + "Polygon" — Draw polygon territory
- `Circle` + "Radius" — Draw radius territory

### 4.5 Left Layer/Filter Drawer (300px)

**File**: `frontend/components/map/layer-drawer.tsx`

**Design**:
- Width: 300px
- Position: Right edge of icon rail
- Background: `var(--background)` with subtle border-right
- Shadow: Right-facing `shadow-xl`

**Sections**:

1. **Basemap Selector** (task 3.3)
   - 3 thumbnail buttons with hover preview
   
2. **Data Layers**
   - Toggle switches with icons
   - Live property count badges
   ```
   ☑ Parcels        (1,247)
   ☑ Roofs          (892)
   ☐ Solar Potential
   ☐ 3D Buildings
   ```

3. **Quick Filters** (when opened via Filter button)
   - Property type: All / Residential / Commercial
   - Condition: Visual checkboxes with color dots
   - Score range: Dual-handle slider

4. **Active Filters**
   - Chip display of active filters
   - "Clear All" button

**Animation**: `translateX(-100%)` → `translateX(0)`, 250ms spring

### 4.6 Right Property Detail Drawer (400px)

**File**: `frontend/components/property/property-detail-drawer.tsx`

**Design**:
- Width: 400px
- Position: Right edge of viewport
- Background: `var(--background)`
- Shadow: Left-facing `shadow-xl`

**Header**:
- Property address (text-xl, font-semibold)
- Close button (X) top-right
- Favorite/bookmark button

**Animation**: `translateX(100%)` → `translateX(0)`, 250ms spring

### 4.7 Tabbed Property Detail

**File**: `frontend/components/property/property-detail-tabs.tsx`

**Tabs**: Overview | RoofIQ | SolarFit | DrivewayPro | PermitScope

**Overview Tab**:
```
┌─────────────────────────────────────┐
│ [Satellite Thumbnail]               │
│                                     │
│ 123 Main Street                     │
│ Atlanta, GA 30301                   │
│                                     │
│ ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐  │
│ │ 1989│ │2,450│ │0.32 │ │ Res │  │
│ │Year │ │ sqft│ │ acre│ │type │  │
│ └─────┘ └─────┘ └─────┘ └─────┘  │
│                                     │
│ ● Excellent                         │
│ Last updated: 2 days ago           │
└─────────────────────────────────────┘
```

**RoofIQ Tab**:
```
┌─────────────────────────────────────┐
│ ┌─────────────┐  Condition: Excellent│
│ │  [Gauge]    │  Confidence: 94%    │
│ │   87%       │                      │
│ └─────────────┘  Age: 12 years (±3) │
│                                     │
│ Material: Asphalt Shingle           │
│ Area: 2,100 sq ft                  │
│ Pitch: 5/12                        │
│ Complexity: Simple                  │
│                                     │
│ Est. Replacement: $12,000 - $16,000│
│                                     │
│ [Request Full Analysis]            │
└─────────────────────────────────────┘
```

**SolarFit Tab**:
```
┌─────────────────────────────────────┐
│ Score          ████████░░  78      │
│                                     │
│ Annual Production: 14,200 kWh       │
│ System Size: 10 kW                  │
│ Panel Count: 28 panels             │
│ Orientation: South-facing           │
│                                     │
│ Est. Cost: $24,000                 │
│ ROI: 8.5 years                     │
│ Annual Savings: $2,820              │
│                                     │
│ [Get Quote] [Export PDF]          │
└─────────────────────────────────────┘
```

**DrivewayPro / PermitScope Tabs**: Similar pattern — key metrics + action CTA

### 4.8 Per-Tab Action Bar

**Fixed at bottom of property drawer**:

| Action | Icon | Behavior |
|--------|------|----------|
| Add to Route | `MapPin` | Adds to route list (Sprint 5+) |
| Save Lead | `Bookmark` | Save to user's leads (Sprint 5+) |
| Compare | `GitCompare` | Adds to comparison set |
| Export PDF | `Download` | Generate property report (future) |

**Design**: Sticky bottom bar, 4 outline buttons in row, `gap-2`

### 4.9 Non-Map Pages

**Behavior**: Dashboard, Analytics, Settings pages continue to render within icon rail + top bar frame.

**Layout adjustment**:
- Content area: `calc(100% - 64px)` margin-left
- Max content width: 1400px, centered
- Standard card-based layouts

### Acceptance Criteria

- [ ] Map fills viewport below 48px top bar
- [ ] Navigation is 64px icon rail with tooltips
- [ ] Floating toolbar renders over map with 4 action buttons
- [ ] Layer drawer slides in/out (300px, spring animation)
- [ ] Property drawer slides from right (400px, spring animation)
- [ ] Property detail has 5 tabs with appropriate content
- [ ] Action buttons render at bottom of property drawer
- [ ] Non-map pages render correctly in new layout

---

## 5. Sprint 2 — Property Visualization + Territory Intelligence

### Agent Assignment

| Agent | Scope |
|-------|-------|
| `frontend-ux-executive` | All tasks (2.1–2.6) |

### Skill Triggers
- `/map-layers` — markers, clustering, heatmap layers
- `/property-ui` — territory intelligence card

### 5.1 Condition-Based Color Markers

**File**: `frontend/components/map/property-markers.tsx`

**Color Mapping** (5-tier):

| Condition | Color | Hex | HSL |
|-----------|-------|-----|-----|
| Excellent | Emerald | `#10b981` | 160 84% 30% |
| Good | Lime | `#84cc16` | 84 81% 49% |
| Fair | Amber | `#f59e0b` | 38 92% 50% |
| Poor | Rose | `#f43f5e` | 350 89% 60% |
| Unknown | Slate | `#64748b` | 215 16% 47% |

**Marker Design**:
- Shape: 12px circle with 2px white border
- Shadow: `shadow-sm`
- Hover: 16px + tooltip with address + condition badge
- Selected: 20px + pulsing ring animation

**Condition Priority**:
1. If `roofiqq.condition` exists → use it
2. Else if `solarfit.score` < 30 or > 80 → map to poor/excellent
3. Else if `drivewaypro.condition` is poor → use poor
4. Else → Unknown (gray)

### 5.2 Supercluster Marker Clustering

**Integration**: `frontend/components/map/property-markers.tsx`

**Cluster Design**:
- Circle sized by count:
  - Small (2-10): 32px
  - Medium (11-50): 44px
  - Large (51+): 56px
- Background: Blended color from constituent markers
- Border: 2px white
- Label: Count number (white, font-bold)

**Cluster Configuration**:
```typescript
const clusterOptions = {
  radius: 60,
  maxZoom: 16,
  minZoom: 0,
  minPoints: 2,
  map: (props) => ({ condition: getConditionColor(props) }),
  reduce: (accumulated, props) => { /* majority color wins */ },
};
```

**Behavior**:
- Click: Zoom to expand cluster bounds
- Hover: Tooltip with count breakdown by condition
- Animation: Scale in/out on zoom

### 5.3 Deck.gl HeatmapLayer

**File**: `frontend/components/map/heatmap-layer.tsx`

**Configuration**:
```typescript
new HeatmapLayer({
  data: properties,
  getPosition: d => [d.longitude, d.latitude],
  getWeight: d => getScore(d, scoreType),
  radiusPixels: 30,
  intensity: heatmapIntensity,
  threshold: 0.03,
  colorRange: [
    [59, 130, 246, 0],    // Blue (low)
    [16, 185, 129, 128],  // Green
    [245, 158, 11, 200],  // Amber
    [239, 68, 68, 255],   // Red (high)
  ],
});
```

**Score Types**:
| Type | Field | Color Ramp |
|------|-------|------------|
| Solar | `solarfit.score` | Blue → Green → Yellow → Red |
| Roof | `roofiqq.condition` (0-100) | Red → Yellow → Green |
| Construction | `permitscope.construction_activity_score` | Gray → Orange → Red |

**Toggle**: New switch in layer drawer: "Score Heatmap" with metric dropdown

### 5.4 Territory Intelligence Card

**File**: `frontend/components/territory/territory-intelligence-card.tsx`

**Design**:
- Position: Bottom-left of map, above attribution
- Max-width: 380px
- Background: Glass morphism with backdrop blur
- Border: 1px `border-border/50`
- Shadow: `shadow-xl`

**Content**:
```
┌────────────────────────────────────────┐
│ 📍 [Territory Name]          [Edit] [X] │
│ ─────────────────────────────────────── │
│ 847 properties found                    │
│                                         │
│ ████████████████░░░░░░░░░░░░░░  100%   │
│                                         │
│ ● Excellent    312  (37%)  ████████    │
│ ● Good         289  (34%)  ███████     │
│ ● Fair         201  (24%)  █████       │
│ ● Unknown       45   (5%)  █           │
│                                         │
│ Est. Total Value: $4.2M                │
│ Avg. Roof Age: 14.3 years             │
│ Avg. Solar Score: 68                   │
│                                         │
│ ┌────────────────────────────────────┐ │
│ │ [Build Route] [Export] [Save Alert] │ │
│ │         [Push to Google Ads]        │ │
│ └────────────────────────────────────┘ │
└────────────────────────────────────────┘
```

**Data**: `POST /api/v1/territories/{id}/properties` → aggregate client-side

### 5.5 Territory Action Buttons

| Action | Icon | Endpoint | Status |
|--------|------|----------|--------|
| Build Route | `Navigation` | — | Disabled (Sprint 5+) |
| Export | `Download` | Client-side CSV | Implement now |
| Save Alert | `Bell` | `POST /api/v1/saved-searches` | Wire to existing |
| Push to Ads | `Google` | `POST /api/v1/google-ads/audiences` | Wire to existing |

### 5.6 Audience Builder Flow (Bug B.3)

**Current issue**: Hardcoded "523 properties" and no backend
**Fix**:
1. Step 1 filters → `POST /api/v1/properties/search` → real count
2. Step 2 export → Google Ads: audience creation endpoint; CSV: client-side download
3. Wire "Create Audience" on audiences page to open builder with territory context

### Acceptance Criteria

- [ ] Property markers color-coded by condition
- [ ] Clusters appear at low zoom with count labels
- [ ] Heatmap toggles on/off from layer drawer
- [ ] Territory draw produces intelligence card with real counts
- [ ] Export downloads CSV
- [ ] Save Alert creates saved search with territory geometry
- [ ] Audience builder shows real property count

---

## 6. Sprint 3 — Analytics + Alert System

### Agent Assignment

| Agent | Scope |
|-------|-------|
| `frontend-ux-executive` | 3.1–3.5, 3.7–3.9, 3.11 |
| `backend-execution-executive` | 3.6, 3.10 |

### Skill Triggers
- `/property-ui` — analytics charts, alert history, settings
- `/google-ads` — audience size history chart

### 6.1 Analytics Dashboard Layout

**File**: `frontend/app/(dashboard)/analytics/page.tsx`

**Grid Layout**:
```
┌────────────────────────────────────────────────────┐
│ KPI Cards Row (4 columns)                          │
│ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────┐│
│ │ Properties│ │Territories│ │ Searches │ │Audiences││
│ │  1,247   │ │    23     │ │   156    │ │   8    ││
│ │ +12%     │ │  +3       │ │  +24     │ │  +2    ││
│ └──────────┘ └──────────┘ └──────────┘ └────────┘│
├────────────────────────────────────────────────────┤
│ ┌─────────────────────────┐ ┌────────────────────┐│
│ │ Property Growth         │ │ Alert Delivery     ││
│ │ [Line Chart]            │ │ [Rate: 94%]       ││
│ │                         │ │ [Failed: 3]      ││
│ └─────────────────────────┘ └────────────────────┘│
├────────────────────────────────────────────────────┤
│ ┌────────────────────────────────────────────────┐│
│ │ Audience Growth Over Time                       ││
│ │ [Area Chart - Multiple series]                  ││
│ └────────────────────────────────────────────────┘│
└────────────────────────────────────────────────────┘
```

### 6.2 Chart Components

**Property Trend Chart** (`frontend/components/analytics/property-trend-chart.tsx`):
- Recharts `LineChart`
- X: Date (last 30 days), Y: Cumulative count
- Tooltip: Date + count
- Responsive, 300px height

**Territory Coverage** (`frontend/components/analytics/territory-coverage-chart.tsx`):
- Recharts `PieChart` (donut)
- Segments by territory
- Center: Total properties
- Legend with territory names

**Alert Delivery Metrics**:
- Stat cards: Total sent, Delivery rate, Failed, Active configs
- Progress bar for rate

**Audience History** (`frontend/components/analytics/audience-history-chart.tsx`):
- Recharts `AreaChart`
- Multiple series (one per audience)
- Sync dates on X-axis

### 6.3 Alert History

**File**: `frontend/components/alerts/alert-history.tsx`

**Design**: Timeline list with:
- Each item: timestamp, search name, match count, status badge
- Status badges: Sent (green), Failed (red), Pending (amber)
- Pagination: 20 per page
- Filters: Status dropdown, date range

### 6.4 Toast Notifications

**Implementation**: shadcn `sonner` toast

**Alert Toast**:
```
┌────────────────────────────────────────┐
│ 🔔 New matches for "Atlanta Roofs"    │
│    12 new properties match your alert  │
│                            [View] [X] │
└────────────────────────────────────────┘
```

**Behavior**:
- Position: Bottom-right
- Duration: 6 seconds
- Max visible: 3 (queue others)
- Action: "View" → navigates to saved search

**Polling**: Check for new alerts every 60 seconds via `useAlertPolling` hook

### 6.5 Email Preferences

**File**: `frontend/app/(dashboard)/settings/email-preferences.tsx`

**Controls**:
- Global email toggle
- Frequency: Instant / Daily digest / Weekly digest
- Quiet hours: Start/end time pickers
- Email address display (read-only from profile)
- "Send Test Email" button

### 6.6 Bug B.5 — Saved Search Dialog

**Current**: Form exists but doesn't complete save
**Fix**:
1. Wire to `useCreateSavedSearch()` mutation
2. Add alert frequency selector
3. On success: close, invalidate queries, show toast
4. Validate: name required, at least one filter

### Acceptance Criteria

- [ ] Analytics shows real data (no hardcoded values)
- [ ] Property trend chart renders with data
- [ ] Territory coverage chart shows actual breakdown
- [ ] Alert history displays in timeline
- [ ] Toast notifications for new matches
- [ ] Email preferences save and persist
- [ ] Saved search dialog creates searches
- [ ] Celery Beat runs all cycles (backend)
- [ ] Unsubscribe tokens properly generated (backend)

---

## 7. Sprint 4 — Test Coverage + CI

### Agent Assignment

| Agent | Scope |
|-------|-------|
| `backend-execution-executive` | 4.1–4.5 |
| `frontend-ux-executive` | 4.6–4.7 |
| `infrastructure-devops-agent` | 4.8 |

### 7.1 Backend Tests (pytest + async fixtures)

**Files to create**:
- `backend/tests/conftest.py` — Fixtures for async DB, test client, mock auth
- `backend/tests/test_properties.py`
- `backend/tests/test_territories.py`
- `backend/tests/test_saved_searches.py`
- `backend/tests/test_google_ads.py`
- `backend/tests/test_geocode.py`

### 7.2 Frontend Tests (Jest + RTL)

**Hook tests** (`frontend/__tests__/hooks/`):
- `use-properties.test.ts`
- `use-territories.test.ts`
- `use-saved-searches.test.ts`
- `use-analytics.test.ts`
- `use-geocode.test.ts`

**Component tests** (`frontend/__tests__/components/`):
- `interactive-map.test.tsx`
- `property-panel.test.tsx`
- `address-search-bar.test.tsx`
- `territory-draw-controls.test.tsx`
- `layer-drawer.test.tsx`
- `floating-toolbar.test.tsx`

### 7.3 CI Workflow

**File**: `.github/workflows/ci.yml`

```yaml
name: CI
on: [pull_request]
jobs:
  backend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Run ruff
        run: cd backend && ruff check .
      - name: Run mypy
        run: cd backend && mypy .
      - name: Run pytest
        run: cd backend && pytest --cov
  frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Run ESLint
        run: cd frontend && npm run lint
      - name: Run TypeScript check
        run: cd frontend && npx tsc --noEmit
      - name: Run build
        run: cd frontend && npm run build
      - name: Run Jest
        run: cd frontend && npx jest --coverage
```

### Acceptance Criteria

- [ ] All backend route suites pass
- [ ] All frontend hook/component tests pass
- [ ] CI workflow runs on PR
- [ ] Coverage reports generated

---

## 8. Sprint 5 — JWT Authentication

### Agent Assignment

| Agent | Scope |
|-------|-------|
| `backend-execution-executive` | 5.1–5.4, 5.9, 5.10 |
| `frontend-ux-executive` | 5.5–5.8 |

### Skill Triggers
- `/auth` — User model, routes, Zustand store, middleware

### 8.1 Auth Route Group

**Layout**: `frontend/app/(auth)/layout.tsx`
- No AppShell (no nav, no sidebar)
- Centered content on muted background

### 8.2 Login Page

**File**: `frontend/app/(auth)/login/page.tsx`

**Design**:
```
┌────────────────────────────────────────┐
│                                        │
│           [Maptelli Logo]               │
│           Welcome back                 │
│                                        │
│  ┌──────────────────────────────────┐  │
│  │ Email                            │  │
│  │ [________________________]       │  │
│  │                                  │  │
│  │ Password                         │  │
│  │ [________________________] [👁]  │  │
│  │                                  │  │
│  │ [       Sign In (primary)    ]   │  │
│  │                                  │  │
│  │ Don't have an account? Sign up   │  │
│  └──────────────────────────────────┘  │
│                                        │
└────────────────────────────────────────┘
```

**Validation** (react-hook-form + zod):
- Email: required, valid format
- Password: required, min 8 chars

**States**:
- Loading: Disabled inputs, spinner
- Error: Toast notification
- Success: Redirect to `/map`

### 8.3 Signup Page

**File**: `frontend/app/(auth)/signup/page.tsx`

**Design**: Same layout, adds:
- Full name field
- Confirm password field
- Password requirements inline

**Password Requirements**:
- 8+ characters
- 1 uppercase letter
- 1 number

### 8.4 User Store (Zustand)

**File**: `frontend/lib/stores/user-store.ts`

```typescript
interface UserStore {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshToken: () => Promise<void>;
}
```

**Token Storage**:
- Access token: `localStorage` (short-lived, 15min)
- Refresh token: `httpOnly` cookie (server-side)

### 8.5 Axios Auth Interceptors

**File**: `frontend/lib/api/client.ts`

```typescript
// Request: attach token
apiClient.interceptors.request.use((config) => {
  const token = userStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response: handle 401
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      try {
        await userStore.getState().refreshToken();
        return apiClient(error.config);
      } catch {
        userStore.getState().logout();
        router.push('/login');
      }
    }
    return Promise.reject(error);
  }
);
```

### 8.6 Next.js Middleware

**File**: `frontend/middleware.ts`

**Logic**:
1. Public routes: `/login`, `/signup`, `/` → allow
2. Protected routes: redirect to `/login` if no token
3. Auth pages with valid token → redirect to `/map`

```typescript
export const config = {
  matcher: ['/dashboard/:path*', '/map', '/settings/:path*', '/alerts', '/analytics'],
};
```

### 8.7 Profile Settings

**File**: `frontend/app/(dashboard)/settings/profile/page.tsx`

**Sections**:
- Full name (editable)
- Email (read-only)
- Company (optional)
- Change password
- Avatar (initials for now)
- Account created date
- Delete account (danger)

### Acceptance Criteria

- [ ] Login validates and authenticates
- [ ] Signup creates user + auto-logs in
- [ ] Protected routes redirect unauthenticated
- [ ] Token refresh works on 401
- [ ] All API calls include auth header
- [ ] Profile displays and saves correctly
- [ ] OAuth state in Redis (not in-memory)
- [ ] Test fixtures updated for JWT

---

## 9. Component Inventory

### 9.1 New Components

| Component | File | Sprint | Purpose |
|-----------|------|--------|---------|
| MapTokenGate | `components/map/map-token-gate.tsx` | 0 | Token validation overlay |
| BasemapSwitcher | `components/map/basemap-switcher.tsx` | 0 | Basemap selection thumbnails |
| AddressSearchBar | `components/map/address-search-bar.tsx` | 0 | Geocoding search with glass UI |
| FloatingToolbar | `components/map/floating-toolbar.tsx` | 1 | Map action buttons |
| LayerDrawer | `components/map/layer-drawer.tsx` | 1 | Left drawer with layers/filters |
| PropertyDetailDrawer | `components/property/property-detail-drawer.tsx` | 1 | Right drawer shell |
| PropertyDetailTabs | `components/property/property-detail-tabs.tsx` | 1 | Tabbed content |
| PropertyClusters | `components/map/property-clusters.tsx` | 2 | Supercluster integration |
| HeatmapLayer | `components/map/heatmap-layer.tsx` | 2 | Deck.gl heatmap |
| TerritoryIntelligenceCard | `components/territory/territory-intelligence-card.tsx` | 2 | Territory summary |
| AlertHistory | `components/alerts/alert-history.tsx` | 3 | Alert timeline |
| EmailPreferences | `app/(dashboard)/settings/email-preferences.tsx` | 3 | Email settings |
| UserStore | `lib/stores/user-store.ts` | 5 | Auth state |
| LoginForm | `app/(auth)/login/login-form.tsx` | 5 | Login form |
| SignupForm | `app/(auth)/signup/signup-form.tsx` | 5 | Signup form |
| ProfileSettings | `app/(dashboard)/settings/profile/page.tsx` | 5 | Profile page |

### 9.2 Modified Components

| Component | File | Sprint | Changes |
|-----------|------|--------|---------|
| map-styles.ts | `lib/constants/map-styles.ts` | 0 | Replace CARTO with Mapbox |
| MapContainer | `components/map/map-container.tsx` | 0 | Add transformRequest |
| LayerControls | `components/map/layer-controls.tsx` | 0 | Rename terrain → outdoors |
| SearchesPage | `app/(dashboard)/searches/page.tsx` | 0 | Fix filter navigation (B.2) |
| TerritoryDrawControls | `components/territory/territory-draw-controls.tsx` | 0 | Fix cleanup (B.4) |
| MapPage | `app/(dashboard)/map/page.tsx` | 1 | Full-bleed layout |
| TopNav | `components/layout/top-nav.tsx` | 1 | Reduce to 48px |
| SideNav | `components/layout/side-nav.tsx` | 1 | Icon rail conversion |
| AppShell | `components/layout/app-shell.tsx` | 1 | Adjust grid |
| PropertyMarkers | `components/map/property-markers.tsx` | 2 | Color condition markers |
| AnalyticsPage | `app/(dashboard)/analytics/page.tsx` | 3 | Wire to real endpoints |
| ApiClient | `lib/api/client.ts` | 5 | Auth interceptors |
| Middleware | `frontend/middleware.ts` | 5 | Route protection |

### 9.3 Props Specifications

#### FloatingToolbar
```typescript
interface FloatingToolbarProps {
  drawMode: DrawMode | null;
  onDrawModeChange: (mode: DrawMode | null) => void;
  onFilterClick: () => void;
  onRouteClick: () => void;
  onStatsClick: () => void;
  className?: string;
}
```

#### PropertyDetailDrawer
```typescript
interface PropertyDetailDrawerProps {
  propertyId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}
```

#### TerritoryIntelligenceCard
```typescript
interface TerritoryIntelligenceCardProps {
  territoryId: string;
  properties: Property[];
  visible: boolean;
  onClose: () => void;
  onBuildRoute?: () => void;
  onExport: () => void;
  onSaveAlert: () => void;
  onPushToAds: () => void;
}
```

---

## 10. State Architecture

### 10.1 Stores

| Store | File | Persistence | Sprint |
|-------|------|-------------|--------|
| map-store | `lib/stores/map-store.ts` | localStorage (`maptelli-map-state`) | 0+ |
| drawer-store | `lib/stores/drawer-store.ts` | memory | 1 |
| user-store | `lib/stores/user-store.ts` | localStorage (token only) | 5 |
| alert-store | `lib/stores/alert-store.ts` | memory | 3 |

### 10.2 Map Store Schema

```typescript
interface MapStore {
  viewport: Viewport;
  basemap: BasemapStyle;
  activeLayers: Set<LayerType>;
  heatmapIntensity: number;
  show3DBuildings: boolean;
  drawnTerritory: GeoJSON.Polygon | null;
  drawMode: DrawMode;
  filters: PropertyFilters;
  
  // Actions
  setViewport: (viewport: Viewport) => void;
  setBasemap: (basemap: BasemapStyle) => void;
  toggleLayer: (layer: LayerType) => void;
  setHeatmapIntensity: (intensity: number) => void;
  toggle3DBuildings: () => void;
  setDrawnTerritory: (territory: GeoJSON.Polygon | null) => void;
  setDrawMode: (mode: DrawMode) => void;
  clearDrawnTerritory: () => void;
  setFilters: (filters: PropertyFilters) => void;
  resetFilters: () => void;
}
```

### 10.3 Drawer Store Schema

```typescript
interface DrawerStore {
  leftDrawerOpen: boolean;
  rightDrawerOpen: boolean;
  activeTab: 'overview' | 'rooftop' | 'solar' | 'driveway' | 'permit';
  selectedPropertyId: string | null;
  
  openLeftDrawer: () => void;
  closeLeftDrawer: () => void;
  openRightDrawer: (propertyId: string) => void;
  closeRightDrawer: () => void;
  setActiveTab: (tab: DrawerStore['activeTab']) => void;
}
```

### 10.4 User Store Schema

```typescript
interface UserStore {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshToken: () => Promise<void>;
  initialize: () => Promise<void>; // Check token on app load
}
```

---

## 11. Technical Standards

### 11.1 Performance

| Element | Target | Technique |
|---------|--------|-----------|
| Map render | < 100ms | WebGL rendering, tile caching |
| Marker clustering | < 16ms frame | Supercluster WebWorker |
| Drawer animation | 60fps | CSS transforms only (no layout thrash) |
| Property search | < 500ms | Redis caching (5min TTL) |
| Heatmap | 60fps | Deck.gl GPU acceleration |
| Chart render | < 200ms | React.memo, virtualized data |

### 11.2 Accessibility (WCAG 2.1 AA)

- [ ] All interactive elements keyboard navigable
- [ ] ARIA labels on icon-only buttons
- [ ] Focus rings on all focusable elements
- [ ] Color never sole indicator (pair with icons/text)
- [ ] Minimum 4.5:1 contrast ratio
- [ ] Drawer focus trap when open
- [ ] Escape key closes drawers
- [ ] Screen reader announcements for map updates

### 11.3 Responsive Breakpoints

```css
--breakpoint-sm: 640px;   /* Mobile landscape */
--breakpoint-md: 768px;   /* Tablet */
--breakpoint-lg: 1024px;  /* Desktop */
--breakpoint-xl: 1280px;  /* Large desktop */
```

**Mobile Adaptations**:
| Element | Desktop | Mobile |
|---------|---------|--------|
| Left drawer | 300px slide | Bottom sheet (80% height) |
| Right drawer | 400px slide | Bottom sheet (80% height) |
| Toolbar | Top center | Bottom bar |
| Marker tap target | 12px | 44px |
| Navigation | Icon rail | Bottom tab bar |

### 11.4 Dark Mode

All components must use CSS variables for theming:

```css
.floating-panel {
  background: var(--glass-bg);
  border: 1px solid var(--glass-border);
}

.dark .floating-panel {
  background: var(--glass-bg-dark);
  border: 1px solid var(--glass-border-dark);
}
```

### 11.5 Parallel Execution

| Sprint | Parallel Tasks |
|--------|----------------|
| 0 | Backend geocode ‖ Frontend map rewrite |
| 1 | Layout (1.1-1.3) then sequential (1.4-1.6) |
| 2 | Markers+clustering ‖ Territory card |
| 3 | Backend alert fixes ‖ Frontend analytics |
| 4 | Backend tests ‖ Frontend tests ‖ CI |
| 5 | Backend auth ‖ Frontend auth UI, then integrate |

---

## Appendix: File Change Summary

### Create (New Files)

```
frontend/components/map/map-token-gate.tsx
frontend/components/map/basemap-switcher.tsx
frontend/components/map/address-search-bar.tsx
frontend/components/map/floating-toolbar.tsx
frontend/components/map/layer-drawer.tsx
frontend/components/property/property-detail-drawer.tsx
frontend/components/property/property-detail-tabs.tsx
frontend/components/map/property-clusters.tsx
frontend/components/map/heatmap-layer.tsx
frontend/components/territory/territory-intelligence-card.tsx
frontend/components/alerts/alert-history.tsx
frontend/components/analytics/property-trend-chart.tsx
frontend/components/analytics/territory-coverage-chart.tsx
frontend/components/analytics/audience-history-chart.tsx
frontend/lib/hooks/use-geocode.ts
frontend/lib/hooks/use-analytics.ts
frontend/lib/stores/drawer-store.ts
frontend/lib/stores/user-store.ts
frontend/lib/stores/alert-store.ts
frontend/app/(auth)/layout.tsx
frontend/app/(auth)/login/page.tsx
frontend/app/(auth)/login/login-form.tsx
frontend/app/(auth)/signup/page.tsx
frontend/app/(auth)/signup/signup-form.tsx
frontend/app/(dashboard)/settings/email-preferences.tsx
frontend/app/(dashboard)/settings/profile/page.tsx
frontend/middleware.ts
backend/tests/conftest.py
backend/tests/test_properties.py
backend/tests/test_territories.py
backend/tests/test_saved_searches.py
backend/tests/test_google_ads.py
backend/tests/test_geocode.py
.github/workflows/ci.yml
```

### Modify (Existing Files)

```
frontend/lib/constants/map-styles.ts
frontend/components/map/map-container.tsx
frontend/components/map/layer-controls.tsx
frontend/components/territory/territory-draw-controls.tsx
frontend/app/(dashboard)/searches/page.tsx
frontend/app/(dashboard)/map/page.tsx
frontend/components/layout/top-nav.tsx
frontend/components/layout/side-nav.tsx
frontend/components/layout/app-shell.tsx
frontend/components/map/property-markers.tsx
frontend/app/(dashboard)/analytics/page.tsx
frontend/lib/api/client.ts
```

---

*End of Consolidated UI/UX Specification — Sprints 0–5*
