# Maptelli UI/UX Sprint Specification (Sprints 0–5)

> **Created**: 2026-03-19
> **Status**: Draft — awaiting review
> **Goal**: Transform Maptelli from "dashboard with a map card" into a map-first geospatial intelligence platform
> **Timeline**: ~7 weeks (Sprints 0–5)

---

## Executive Summary

Sprints 0–5 take Maptelli from broken basemaps and a dashboard-embedded map to a fully authenticated, map-first product with real data flowing through every view. Each sprint has a clear UI/UX deliverable that builds on the previous.

| Sprint | Theme | Primary Agent | Skills | Duration |
|--------|-------|---------------|--------|----------|
| 0 | Map Tile & Data Foundation | `frontend-ux-executive` + `api-specialist` | `/map-layers` | Week 1 |
| 1 | Map-First Layout | `frontend-ux-executive` | `/property-ui`, `/map-layers` | Week 2–3 |
| 2 | Property Viz + Territory Intel | `frontend-ux-executive` | `/map-layers`, `/property-ui` | Week 3–4 |
| 3 | Analytics + Alerts Completion | `frontend-ux-executive` + `backend-execution-executive` | `/property-ui`, `/feature-ship` | Week 4–5 |
| 4 | Test Coverage + CI | `backend-execution-executive` + `frontend-ux-executive` | `/test-suite`, `/security` | Week 5–6 |
| 5 | JWT Authentication | `backend-execution-executive` + `frontend-ux-executive` | `/auth`, `/feature-ship` | Week 6–7 |

---

## Sprint 0: Map Tile & Data Foundation

### UX Goal
The map is the product but currently shows CARTO street tiles labeled "satellite." Fix the foundation: real basemaps, working geocoding, and squash map bugs.

### Agent Assignment
| Agent | Scope |
|-------|-------|
| `frontend-ux-executive` | 0.1, 0.3, 0.4, 0.6, 0.7, 0.8, 0.9, 0.10 |
| `api-specialist` | 0.2, 0.5 |

### Skill Triggers
- `/map-layers` — basemap rewrite, token wiring, layer control labels

### UI/UX Specifications

#### 0.3 — Rewrite `map-styles.ts`
**Current**: `MAP_STYLES` maps to CartoDB GL URLs (voyager, positron, dark-matter).
**Target**: Replace with Mapbox style URLs requiring token injection.

```typescript
export const MAP_STYLES: Record<BasemapStyle, string> = {
  streets: 'mapbox://styles/mapbox/streets-v12',
  satellite: 'mapbox://styles/mapbox/satellite-streets-v12',
  terrain: 'mapbox://styles/mapbox/outdoors-v12',
};
```

**File**: `frontend/lib/constants/map-styles.ts`

#### 0.4 — Wire Mapbox Token via `transformRequest`
MapLibre doesn't auto-inject Mapbox tokens. Intercept `mapbox://` tile URLs in `map-container.tsx`:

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

**File**: `frontend/components/map/map-container.tsx`

#### 0.7 — Address Search Bar
**Behavior**:
1. Floating input above map (top-center, `z-50`, translucent backdrop)
2. Debounced input (300ms) calls `useGeocode` hook
3. Dropdown shows up to 5 `GeocodeResult[]` items with address + type icon
4. On select: `flyTo({ center: [lng, lat], zoom: 16 })` + drop pin marker
5. Escape or click-away dismisses dropdown
6. Empty state: placeholder "Search address or place..."

**Component tree**:
```
<AddressSearchBar>
  <Input placeholder="Search address..." />
  <SearchResultsDropdown>
    <SearchResultItem icon={MapPin} label={result.label} />
  </SearchResultsDropdown>
</AddressSearchBar>
```

**File**: `frontend/components/map/address-search-bar.tsx`
**Hook**: `frontend/lib/hooks/use-geocode.ts`
**API**: `frontend/lib/api/geocode.ts` → `POST /api/v1/geocode`

#### 0.8 — BasemapStyle & LayerControls Labels
**Current**: `terrain` label exists but shows wrong tiles. "Satellite" shows streets.
**Target**: Rename type values and labels:
- `terrain` → display as "Outdoors"
- Confirm "Satellite" shows `satellite-streets-v12` (real aerial imagery)
- Update `BasemapStyle` type in `frontend/types/map.ts`
- Update `LayerControls` button labels in `frontend/components/map/layer-controls.tsx`

#### 0.9 — Fix Map Filter Navigation (Bug B.2)
**Location**: `frontend/app/(dashboard)/searches/page.tsx`
**Issue**: Clicking "View on Map" in a saved search card doesn't apply filters to the map page.
**Fix**: On click, serialize filters to Zustand store → `router.push('/map')` → map reads filters from store on mount.

#### 0.10 — Fix Territory Draw Mode Gaps (Bug B.4)
**Location**: `frontend/components/territory/territory-draw-controls.tsx`
**Issue**: Draw mode doesn't properly clean up when switching modes or canceling.
**Fix**: Reset `drawMode` in store on cancel, ensure cleanup handler removes incomplete polygons from map.

### Acceptance Criteria
- [ ] Satellite basemap shows real aerial imagery
- [ ] Streets basemap shows labeled road map
- [ ] Outdoors basemap shows topographic/hiking style
- [ ] Address search returns results from HERE API
- [ ] Selecting a result flies the map to that location with a pin
- [ ] Saved search "View on Map" applies filters correctly
- [ ] Territory draw cancel cleanly resets state

---

## Sprint 1: Map-First Layout

### UX Goal
Transform the layout from "dashboard with a map card" to "map IS the app." The map fills the viewport. Everything else floats or slides.

### Agent Assignment
| Agent | Scope |
|-------|-------|
| `frontend-ux-executive` | All tasks (1.1–1.6) |

### Skill Triggers
- `/property-ui` — property detail drawer, tabbed panel
- `/map-layers` — floating toolbar, layer drawer
- `/designer-with-taste` — layout aesthetics, spacing, polish
- `/react-patterns` — component composition, performance

### UI/UX Specifications

#### 1.1 — Full-Screen Map Layout

**Current layout**:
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

**Target layout**:
```
┌─ TopBar (48px) ─────────────────────────────────────┐
│ [Logo]  [Mode ▼]     [🔍 Search ──────────] [Avatar]│
├─────────────────────────────────────────────────────┤
│ [64px    │                                  │ 384px │
│  icon    │         MAP CANVAS               │ prop  │
│  rail]   │         (100vh - 48px)            │ detail│
│          │                                  │ drawer│
│ 🗺 Map    │  ┌─Floating Toolbar─┐            │  ▶    │
│ 📊 Dash   │  │ ✏Draw 🔍Filter   │            │       │
│ 🔔 Alert  │  │ 📍Route 📊Stats  │            │       │
│ ⚙ Set    │  └──────────────────┘            │       │
│          │                                  │       │
│          │  ┌─Layer Drawer (collapsible)─┐  │       │
│          │  │ Basemap: [S] [St] [O]      │  │       │
│          │  │ □ Parcels  □ Roofs         │  │       │
│          │  │ □ Solar    □ 3D Buildings  │  │       │
│          │  └────────────────────────────┘  │       │
└──────────┴──────────────────────────────────┴───────┘
```

**Implementation**:
1. Reduce `TopNav` height from 64px → 48px. Remove breadcrumbs. Keep: Logo, search bar (centered), user avatar (right).
2. Convert `SideNav` from 256px text links → 64px icon rail. Icons only, tooltip on hover, active indicator dot.
3. Map page: remove card wrapper, make `InteractiveMap` fill remaining viewport (`calc(100vh - 48px)`).
4. Non-map pages (dashboard, analytics, settings) keep current content layout within the icon rail + top bar frame.

**Files to modify**:
- `frontend/components/layout/top-nav.tsx` — slim down
- `frontend/components/layout/side-nav.tsx` — icon rail conversion
- `frontend/components/layout/app-shell.tsx` — adjust grid
- `frontend/app/(dashboard)/map/page.tsx` — full-bleed map

#### 1.2 — Floating Toolbar

**Behavior**: Fixed-position toolbar floating over the map (bottom-center or left-center). Contains action buttons that trigger modes.

| Button | Icon | Action |
|--------|------|--------|
| Draw | `Pencil` | Opens territory draw mode (existing) |
| Filter | `Filter` | Opens filter popover (property type, condition, score ranges) |
| Route | `Route` | Opens route builder (Sprint 5+ — disabled with tooltip "Coming soon") |
| Stats | `BarChart3` | Toggles territory stats card visibility |

**Component**: `frontend/components/map/floating-toolbar.tsx`
**Design**: shadcn `Button` variant="outline" in a horizontal `Card` with `backdrop-blur-lg bg-background/80`. Rounded-full pills. Active state uses primary color fill.

#### 1.3 — Left Layer/Filter Drawer

**Behavior**: Collapsible panel that slides out from the left edge of the map (not the nav rail — positioned to the right of the icon rail).

**Sections**:
1. **Basemap Selector** — 3 thumbnail buttons (satellite, streets, outdoors) replacing current dropdown
2. **Data Layers** — Toggle switches with icons and live property count badges
3. **Filters** (when opened via toolbar) — Property type select, condition range, score sliders

**Trigger**: Click layer icon in floating toolbar or dedicated toggle button.
**Animation**: `translateX` slide, 280px width, `transition-transform duration-300`.
**File**: `frontend/components/map/layer-drawer.tsx`

#### 1.4 — Right Property Detail Drawer

**Behavior**: Slides in from right when a property marker is clicked. 384px wide. Dismiss via X button or clicking elsewhere on map.

**Current state**: `PropertyInfoPanel` and `PropertyPanel` both exist as absolute-positioned panels. Consolidate into a single animated drawer.

**Implementation**: Use shadcn `Sheet` component (side="right") or custom animated div. Content is the tabbed property detail (task 1.5).

**File**: Refactor `frontend/components/property/property-panel.tsx` → drawer pattern

#### 1.5 — Tabbed Property Detail

**Tabs**: Overview | RoofIQ | SolarFit | DrivewayPro | PermitScope

**Overview Tab**:
- Property address + image (placeholder/satellite thumbnail)
- Quick stats grid: Year built, sqft, lot size, property type
- Condition badge (Good/Fair/Poor with color)
- Last updated timestamp

**RoofIQ Tab**:
- Condition gauge (circular progress, color-coded)
- Age estimate with confidence bar
- Material type badge
- Estimated replacement cost range
- "Request Full Analysis" CTA (disabled — future AI pipeline)

**SolarFit Tab**:
- Solar score bar (gradient fill)
- Estimated annual kWh production
- System size recommendation
- Panel count + cost estimate
- ROI period

**DrivewayPro / PermitScope Tabs**: Similar pattern — key metrics + "Request Analysis" CTA for unimplemented pipelines.

**File**: `frontend/components/property/property-detail-tabs.tsx`
**Uses**: shadcn `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`

#### 1.6 — Per-Tab Action Buttons

Fixed action bar at bottom of property drawer:

| Action | Icon | Behavior |
|--------|------|----------|
| Add to Route | `MapPin` | Adds property to route list (store update) — disabled until Sprint 5+ |
| Save Lead | `Bookmark` | Saves property to user's saved list (future) — disabled |
| Compare | `GitCompare` | Adds to comparison set, navigates to `/comparison` when 2+ selected |
| Export PDF | `Download` | Generates property report PDF (future) — disabled |

**Design**: Sticky bottom bar within the drawer. Outline buttons, 2x2 grid on narrow, 4-across on wide.

### Acceptance Criteria
- [ ] Map fills full viewport below 48px top bar
- [ ] Navigation is 64px icon rail with tooltips
- [ ] Floating toolbar renders over map with 4 action buttons
- [ ] Layer drawer slides in/out smoothly (280px)
- [ ] Property detail drawer slides from right (384px) on marker click
- [ ] Property detail has 5 tabs with appropriate content
- [ ] Action buttons render at bottom of property drawer
- [ ] Non-map pages still render correctly within new layout

---

## Sprint 2: Property Visualization + Territory Intelligence

### UX Goal
Make the map meaningful. Properties show condition at a glance. Territories produce instant intelligence — the "aha moment."

### Agent Assignment
| Agent | Scope |
|-------|-------|
| `frontend-ux-executive` | All tasks (2.1–2.6) |

### Skill Triggers
- `/map-layers` — markers, clustering, heatmap layers
- `/property-ui` — territory intelligence card
- `/react-patterns` — performance with 1000+ markers

### UI/UX Specifications

#### 2.1 — Condition-Based Color Markers

Replace uniform markers with color-coded circles:

| Condition | Color | Hex | Use Case |
|-----------|-------|-----|----------|
| Good | Green | `#22c55e` | Well-maintained properties |
| Fair | Yellow | `#eab308` | Moderate wear, potential leads |
| Poor | Red | `#ef4444` | High-priority service targets |
| Unknown | Gray | `#9ca3af` | No analysis data yet |

**Marker design**: 12px circle with 2px white border, subtle drop shadow. On hover: 16px with tooltip showing address + condition.

**Data source**: `property.roof_condition` or composite score from available analyses. If no analysis exists → gray.

**File**: `frontend/components/map/property-markers.tsx`

#### 2.2 — Supercluster Marker Clustering

**Behavior**: At zoom levels < 14, cluster nearby markers into aggregate bubbles.

**Cluster bubble design**:
- Circle sized by count (24px–56px)
- Background: blended color from constituent markers (majority color wins)
- Label: count number (white text, bold)
- On click: zoom to expand cluster bounds

**Library**: `supercluster` (already installed)
**Integration point**: `frontend/components/map/property-markers.tsx` — wrap with clustering logic

#### 2.3 — Deck.gl HeatmapLayer

**Behavior**: Toggle-able heatmap overlay showing property density or AI score intensity.

**Configuration**:
- Intensity based on selected metric (roof score, solar score, composite)
- Color ramp: blue → green → yellow → red (low to high)
- Radius: 30px at zoom 12, scale with zoom
- Opacity: 0.6 default, adjustable via layer drawer slider

**Toggle**: New switch in layer drawer: "Score Heatmap" with metric dropdown.
**File**: `frontend/components/map/heatmap-layer.tsx`

#### 2.4 — Territory Intelligence Card

**Trigger**: Appears after territory draw completes (polygon/circle/rectangle closed).

**Design**: Floating card, bottom-left of map (above attribution), `max-w-sm`, shadcn `Card` with backdrop blur.

**Content**:
```
┌──────────────────────────────────────┐
│  📍 [Territory Name]    [Edit] [✕]   │
│  ─────────────────────────────────── │
│  847 properties found                │
│                                      │
│  🟢 Good condition    312  (37%)     │
│  🟡 Fair condition    289  (34%)     │
│  🔴 Poor condition    201  (24%)     │
│  ⚪ Unknown            45   (5%)     │
│                                      │
│  Est. total value: $4.2M             │
│  Avg. roof age: 14.3 years          │
│                                      │
│  [Build Route] [Export] [Save Alert] │
│  [Push to Google Ads]                │
└──────────────────────────────────────┘
```

**Data source**: `POST /api/v1/territories/{id}/properties` → aggregate client-side.
**File**: `frontend/components/territory/territory-intelligence-card.tsx`

#### 2.5 — Territory Action Buttons

| Action | Endpoint | Status |
|--------|----------|--------|
| Build Route | — | Disabled (Sprint 5+) |
| Export | Client-side CSV generation | Implement now |
| Save Alert | `POST /api/v1/saved-searches` with territory geometry | Wire to existing |
| Push to Google Ads | `POST /api/v1/google-ads/audiences` | Wire to existing |

#### 2.6 — Audience Builder Flow (Bug B.3)

**Current issue**: Audience builder dialog has hardcoded "523 properties" and no backend integration.
**Fix**:
1. Step 1 filters → call `POST /api/v1/properties/search` with filters → show real count
2. Step 2 export → for Google Ads: call audience creation endpoint; for CSV: client-side download
3. Wire "Create Audience" button on audiences page to open builder with territory context

### Acceptance Criteria
- [ ] Property markers are color-coded by condition
- [ ] Clusters appear at low zoom levels with count labels
- [ ] Heatmap layer toggles on/off from layer drawer
- [ ] Territory draw produces an intelligence card with real property counts
- [ ] Export button downloads CSV of territory properties
- [ ] Save Alert creates a saved search with territory geometry
- [ ] Audience builder shows real property count from API

---

## Sprint 3: Analytics + Alert System Completion

### UX Goal
Every dashboard view shows real data. No mock data anywhere. Alerts work end-to-end with visible feedback.

### Agent Assignment
| Agent | Scope |
|-------|-------|
| `frontend-ux-executive` | 3.1–3.5, 3.7–3.9, 3.11 |
| `backend-execution-executive` | 3.6, 3.10 |

### Skill Triggers
- `/property-ui` — analytics charts, alert history, settings
- `/feature-ship` — parallel backend + frontend for alert system
- `/google-ads` — audience size history chart

### UI/UX Specifications

#### 3.1 — Replace Analytics Mock Data

**Current**: Analytics page shows hardcoded numbers ("properties analyzed", "exports", "time saved") and a placeholder where a chart should be.
**Target**: Wire to `GET /api/v1/analytics/dashboard` via React Query hook.

**New hook**: `frontend/lib/hooks/use-analytics.ts`
```typescript
export function useAnalyticsDashboard() {
  return useQuery({
    queryKey: ['analytics', 'dashboard'],
    queryFn: () => analyticsApi.getDashboard(),
    staleTime: 5 * 60 * 1000,
  });
}
```

#### 3.2 — Property Count Trend Chart

**Design**: Line chart (Recharts `LineChart`) showing property count over time.
- X-axis: Date (last 30 days)
- Y-axis: Cumulative property count
- Tooltip: Date + count
- Card title: "Property Growth"
- Responsive width, 300px height

**File**: `frontend/components/analytics/property-trend-chart.tsx`

#### 3.3 — Territory Coverage Summary

**Design**: Donut chart (Recharts `PieChart`) showing territory breakdown.
- Segments: Active territories by property count
- Center label: Total properties covered
- Legend: Territory names with colors
- Card title: "Territory Coverage"

**File**: `frontend/components/analytics/territory-coverage-chart.tsx`

#### 3.4 — Alert Delivery Rate Metrics

**Design**: Stat cards row:
- Total alerts sent (count)
- Delivery rate (percentage with progress bar)
- Failed deliveries (count, red if > 0)
- Active alert configs (count)

#### 3.5 — Google Ads Audience Size History

**Design**: Area chart showing audience member count over time.
- X-axis: Sync dates
- Y-axis: Audience size
- Multiple series if multiple audiences
- Card title: "Audience Growth"

**File**: `frontend/components/analytics/audience-history-chart.tsx`

#### 3.7 — Alert History Display

**Design**: Timeline list in the alerts page showing recent alert deliveries.
- Each item: timestamp, search name, match count, delivery status (sent/failed)
- Paginated (20 per page)
- Filter by status and date range

**Hook**: `useAlertHistory(searchId)` already exists — wire to alerts page.

#### 3.8 — Toast Notifications

**Behavior**: When a background alert triggers (detected via polling or WebSocket future), show a toast:
- "🔔 New matches found for [Search Name] — 12 new properties"
- Action button: "View" → navigates to saved search detail

**Implementation**: shadcn `toast` (from sonner). Add a polling hook that checks for new alerts every 60 seconds.

#### 3.9 — Email Preference Settings

**Location**: Settings page → new "Notifications" tab.

**Controls**:
- Email notifications toggle (global on/off)
- Frequency override (instant/daily/weekly digest)
- Quiet hours (start/end time pickers)
- Email address display (read-only, from user profile)

**Hook**: `useEmailPreferences()` and `useUpdateEmailPreferences()` already exist.

#### 3.11 — Saved Search Dialog Wiring (Bug B.5)

**Current issue**: SavedSearchDialog has form fields but doesn't complete the save flow.
**Fix**:
1. Wire form submission to `useCreateSavedSearch()` mutation
2. Add alert frequency selector (instant/daily/weekly/monthly) to dialog
3. On success: close dialog, invalidate queries, show success toast
4. Add validation: name required, at least one filter set

### Acceptance Criteria
- [ ] Analytics page shows real data from API (no hardcoded values)
- [ ] Property trend chart renders with real data
- [ ] Territory coverage chart shows actual territory breakdown
- [ ] Alert history displays in timeline format
- [ ] Toast notifications appear for new alert matches
- [ ] Email preferences save and persist
- [ ] Saved search dialog creates searches with alert config
- [ ] Celery Beat runs all scheduled cycles correctly (backend)
- [ ] Unsubscribe tokens are properly generated (backend)

---

## Sprint 4: Test Coverage + CI

### UX Goal
No visible UI changes — this sprint locks down quality. Every feature built in Sprints 0–3 gets test coverage.

### Agent Assignment
| Agent | Scope |
|-------|-------|
| `backend-execution-executive` | 4.1–4.5 (pytest) |
| `frontend-ux-executive` | 4.6–4.7 (Jest/RTL) |
| `infrastructure-devops-agent` | 4.8 (GitHub Actions) |

### Skill Triggers
- `/test-suite` — parallel test runner, coverage baselines
- `/security` — OWASP audit before auth sprint
- `/infra` — GitHub Actions CI workflow

### Test Specifications

#### Backend Tests (pytest + async fixtures)

**Fixture strategy** (`backend/tests/conftest.py`):
- Async test database session (separate test DB or SQLite in-memory)
- `AsyncClient` for FastAPI test client
- Mock auth dependency (`get_current_user_id` returns fixed UUID)
- Factory functions for Property, Territory, SavedSearch test data

**Test suites**:

| Suite | File | Key Tests |
|-------|------|-----------|
| Properties | `tests/test_properties.py` | Search with filters, search with bounds, detail by ID, RoofIQ/SolarFit endpoints, cache behavior |
| Territories | `tests/test_territories.py` | CRUD lifecycle, spatial query (PostGIS intersection), group management |
| Saved Searches | `tests/test_saved_searches.py` | CRUD, alert config, test alert send, toggle alerts |
| Google Ads | `tests/test_google_ads.py` | OAuth URL generation, callback handling, audience CRUD |
| Geocode | `tests/test_geocode.py` | Proxy endpoint, input validation |

#### Frontend Tests (Jest + React Testing Library)

**Hook tests** (`frontend/__tests__/hooks/`):
- Mock API responses with MSW or manual mocks
- Test query key generation, cache invalidation, error states
- Test optimistic updates for mutations

**Component tests** (`frontend/__tests__/components/`):

| Component | Key Tests |
|-----------|-----------|
| `InteractiveMap` | Renders without crash, responds to viewport changes |
| `PropertyPanel` | Displays property data, tabs switch content |
| `AddressSearchBar` | Debounces input, displays results, handles selection |
| `TerritoryDrawControls` | Mode switching, cancel cleanup |
| `LayerDrawer` | Toggle layers, basemap selection |
| `FloatingToolbar` | Button clicks dispatch correct actions |

#### CI Workflow (GitHub Actions)

```yaml
# .github/workflows/ci.yml
name: CI
on: [pull_request]
jobs:
  backend:
    - ruff check .
    - mypy .
    - pytest --cov
  frontend:
    - npm run lint
    - npm run build
    - npx jest --coverage
```

### Acceptance Criteria
- [ ] All backend route suites pass
- [ ] All frontend hook/component tests pass
- [ ] CI workflow runs on PR and blocks merge on failure
- [ ] Coverage reports generated for both backend and frontend

---

## Sprint 5: JWT Authentication

### UX Goal
Lock down the product. Login/signup flow is clean and fast. Protected routes redirect to login. User identity flows through every API call.

### Agent Assignment
| Agent | Scope |
|-------|-------|
| `backend-execution-executive` | 5.1–5.4, 5.9, 5.10 |
| `frontend-ux-executive` | 5.5–5.8 |

### Skill Triggers
- `/auth` — full auth skill (User model, routes, Zustand store, middleware)
- `/feature-ship` — parallel backend + frontend execution
- `/security` — OAuth state security, token storage

### UI/UX Specifications

#### 5.5 — Login / Signup Pages

**Route group**: `app/(auth)/` — separate layout without AppShell (no nav, no sidebar).

**Login page** (`app/(auth)/login/page.tsx`):
```
┌────────────────────────────────────────┐
│                                        │
│         [Maptelli Logo]                │
│         Sign in to your account        │
│                                        │
│  ┌──────────────────────────────────┐  │
│  │ Email                            │  │
│  │ [________________________]       │  │
│  │                                  │  │
│  │ Password                         │  │
│  │ [________________________] [👁]  │  │
│  │                                  │  │
│  │ [     Sign In (primary)     ]    │  │
│  │                                  │  │
│  │ Don't have an account? Sign up   │  │
│  └──────────────────────────────────┘  │
│                                        │
└────────────────────────────────────────┘
```

**Design**:
- Centered card on muted background
- Green primary button
- Form validation with react-hook-form + zod
- Error toast on failed login
- Redirect to `/map` on success

**Signup page** (`app/(auth)/signup/page.tsx`):
- Same layout, adds: Full name field, Confirm password field
- Password requirements shown inline (8+ chars, 1 uppercase, 1 number)
- Auto-login after successful registration

#### 5.6 — Zustand User Store

```typescript
// frontend/lib/stores/user-store.ts
interface UserState {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshToken: () => Promise<void>;
}
```

**Token storage**: `localStorage` for access token (short-lived, 15min). Refresh token in httpOnly cookie (handled server-side) or localStorage with rotation.

**Axios interceptor update** (`lib/api/client.ts`):
- Request: attach `Authorization: Bearer {accessToken}` from store
- Response 401: attempt silent token refresh → retry original request → if refresh fails → logout + redirect to `/login`

#### 5.7 — Next.js Middleware Route Guard

**File**: `frontend/middleware.ts`

**Logic**:
1. Check for auth token in cookies/headers
2. Public routes: `/login`, `/signup`, `/` — allow through
3. All other routes: if no token → redirect to `/login`
4. `/login` and `/signup` with valid token → redirect to `/map`

#### 5.8 — User Profile Settings

**Location**: Settings page → "Profile" tab (replace current stub).

**Fields**:
- Full name (editable)
- Email (read-only)
- Company (optional, editable)
- Change password (current + new + confirm)
- Avatar upload (future — show initials for now)
- Account created date
- "Delete Account" danger button (confirmation dialog)

**Hook**: `useCurrentUser()` + `useUpdateProfile()` mutations

### Acceptance Criteria
- [ ] Login page renders, validates, authenticates against backend
- [ ] Signup creates user and auto-logs in
- [ ] Protected routes redirect unauthenticated users to `/login`
- [ ] Token refresh works silently on 401
- [ ] All API calls include auth header
- [ ] User profile displays and saves correctly
- [ ] OAuth state stored in Redis (not in-memory dict)
- [ ] Test fixtures updated for real JWT auth
- [ ] **MVP is feature-complete**

---

## Cross-Sprint UI/UX Standards

### Design Tokens
| Token | Value | Usage |
|-------|-------|-------|
| Primary | HSL 142.1 (emerald green) | Buttons, active states, links |
| Radius | 0.5rem | All cards, inputs, buttons |
| Font | System sans-serif | Body text |
| Mono | SF Mono / system mono | Code, data values |
| Spacing | 4px base unit | Consistent padding/margins |
| Shadow | `shadow-sm` to `shadow-lg` | Cards, floating elements |
| Backdrop | `bg-background/80 backdrop-blur-lg` | Floating map UI |

### Interaction Patterns
- **Drawers**: 300ms slide transition, dismiss on outside click
- **Tooltips**: 200ms delay, appear on hover for icon-only controls
- **Loading**: Skeleton loaders for cards, spinner for actions
- **Errors**: Toast notifications (sonner) for user-facing errors
- **Empty states**: Illustration + message + primary action CTA

### Responsive Strategy
- **Desktop (1280px+)**: Full layout — icon rail + map + right drawer
- **Tablet (768-1279px)**: Icon rail collapses to bottom bar, drawers become sheets
- **Mobile (< 768px)**: Bottom sheet for property detail, no left drawer, full-screen map

### Accessibility
- All interactive elements keyboard-navigable
- ARIA labels on icon-only buttons
- Color is never the sole indicator (pair with icons/text)
- Focus rings on all focusable elements (shadcn default)
- Minimum contrast ratio 4.5:1

---

## Agent Orchestration Summary

```
Sprint 0 ──┬── frontend-ux-executive ─── /map-layers
            └── api-specialist ────────── geocode endpoint

Sprint 1 ──── frontend-ux-executive ───── /property-ui + /map-layers + /designer-with-taste

Sprint 2 ──── frontend-ux-executive ───── /map-layers + /property-ui

Sprint 3 ──┬── frontend-ux-executive ───── /property-ui + /google-ads
            └── backend-execution-executive ── /feature-ship (alerts)

Sprint 4 ──┬── backend-execution-executive ── /test-suite
            ├── frontend-ux-executive ──────── /test-suite
            └── infrastructure-devops-agent ── /infra (CI)

Sprint 5 ──┬── backend-execution-executive ── /auth
            └── frontend-ux-executive ──────── /auth + /feature-ship
```

### Parallel Execution Opportunities

| Sprint | Parallelizable Tasks |
|--------|---------------------|
| 0 | Backend geocode (api-specialist) ‖ Frontend map rewrite (frontend-ux-executive) |
| 1 | Layout restructure (1.1–1.3) then sequential drawer work (1.4–1.6) |
| 2 | Markers + clustering (2.1–2.2) ‖ Territory intelligence (2.4–2.5) |
| 3 | Backend alert fixes (3.6, 3.10) ‖ Frontend analytics wiring (3.1–3.5) |
| 4 | Backend tests (4.1–4.5) ‖ Frontend tests (4.6–4.7) ‖ CI setup (4.8) |
| 5 | Backend auth (5.1–5.4) ‖ Frontend auth UI (5.5–5.6), then sequential integration (5.7–5.8) |

---

*This spec should be reviewed and approved before Sprint 0 begins. Update `Dev_Workstream.md` task statuses as work progresses.*
