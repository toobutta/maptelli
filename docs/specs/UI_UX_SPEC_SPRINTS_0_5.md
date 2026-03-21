# Maptelli UI/UX Specification — Sprints 0–5

> **Document Status**: Draft
> **Last Updated**: 2026-03-19
> **Scope**: Sprint 0 (Map Foundation) through Sprint 5 (JWT Authentication)
> **Target**: Map-first geospatial intelligence platform for property analysis

---

## Table of Contents

1. [Design System Extensions](#1-design-system-extensions)
2. [Sprint 0 — Map Tile & Data Foundation](#2-sprint-0--map-tile--data-foundation)
3. [Sprint 1 — Map-First Layout](#3-sprint-1--map-first-layout)
4. [Sprint 2 — Property Visualization + Territory Intelligence](#4-sprint-2--property-visualization--territory-intelligence)
5. [Sprint 3 — Analytics + Alert System](#5-sprint-3--analytics--alert-system)
6. [Sprint 4 — Test Coverage + CI](#6-sprint-4--test-coverage--ci)
7. [Sprint 5 — JWT Authentication](#7-sprint-5--jwt-authentication)
8. [Component Inventory](#8-component-inventory)
9. [Technical Considerations](#9-technical-considerations)

---

## 1. Design System Extensions

### 1.1 New Color Tokens

```css
/* Sprint 2: Property Condition Markers */
--marker-excellent: 34 197 94;    /* green-500 - excellent condition */
--marker-good: 132 204 22;        /* lime-500 - good condition */
--marker-fair: 245 158 11;       /* amber-500 - fair condition */
--marker-poor: 239 68 68;        /* red-500 - poor condition */
--marker-unknown: 115 115 115;   /* neutral-500 - no data */

/* Sprint 3: Analytics Charts */
--chart-primary: 22 163 74;      /* primary-600 */
--chart-secondary: 59 130 246;   /* blue-500 */
--chart-accent: 168 85 247;      /* purple-500 */
--chart-warning: 245 158 11;     /* amber-500 */
--chart-danger: 239 68 68;       /* red-500 */

/* Sprint 1: Floating UI */
--surface-glass: rgba(255 255 255 / 0.85);
--surface-glass-dark: rgba(23 23 23 / 0.85);
--drawer-shadow: 0 25px 50px -12px rgb(0 0 0 / 0.25);

/* Sprint 1: Territory Drawing */
--draw-polygon: 22 163 74;       /* primary */
--draw-radius: 59 130 246;      /* blue */
--draw-active: 168 85 247;       /* purple */
```

### 1.2 New Component Patterns

#### Floating Panels
```css
.floating-panel {
  background: var(--surface-glass);
  backdrop-filter: blur(12px);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--drawer-shadow);
}
```

#### Slide-in Drawers
- **Left Drawer**: 320px width, collapsible, layer controls + filters
- **Right Drawer**: 420px width, collapsible, property detail with tabs
- **Animation**: `transform: translateX()`, 200ms ease-out
- **Backdrop**: Semi-transparent overlay when drawer is open

#### Floating Toolbar
- Position: `top: 64px` (below top nav), horizontally centered
- Background: Glass morphism effect
- Border radius: 9999px (pill shape)
- Shadow: `0 4px 6px -1px rgb(0 0 0 / 0.1)`

### 1.3 Animation Specifications

| Element | Animation | Duration | Easing |
|---------|-----------|----------|--------|
| Drawer slide | translateX | 200ms | ease-out |
| Drawer backdrop | opacity | 150ms | ease-in-out |
| Toolbar appear | scale + opacity | 150ms | ease-out |
| Marker pulse | scale + opacity | 1.5s | ease-in-out (loop) |
| Toast enter | translateY + opacity | 200ms | ease-out |
| Toast exit | translateY + opacity | 150ms | ease-in |
| Tab switch | opacity | 150ms | ease |
| Cluster expand | scale | 200ms | spring |

### 1.4 Spacing Conventions (Map-First)

```
Top Nav: 48px fixed
Map Canvas: 100vh - 48px
Floating Toolbar: 64px from top, centered
Left Drawer: 0px from left, 320px width
Right Drawer: 0px from right, 420px width
Bottom Property Card (mobile): 120px height
```

---

## 2. Sprint 0 — Map Tile & Data Foundation

### 2.1 Mapbox Token Integration

**File**: `frontend/app/map/page.tsx`

**UX Flow**:
1. If `NEXT_PUBLIC_MAPBOX_TOKEN` is missing, show fullscreen overlay
2. Overlay displays "Map Configuration Required" message
3. Link to settings or `.env.local` instructions

```tsx
// Components: MapTokenGate
interface MapTokenGateProps {
  children: React.ReactNode
}
```

**States**:
- `loading`: Checking token availability
- `ready`: Token present, render map
- `unconfigured`: Token missing, show configuration prompt

### 2.2 Basemap Switcher Component

**File**: `frontend/components/map/basemap-switcher.tsx` (new)

```tsx
interface BasemapSwitcherProps {
  currentBasemap: BasemapStyle
  onBasemapChange: (basemap: BasemapStyle) => void
}
```

**Design**:
- Dropdown or segmented control in layer controls
- Options: Streets, Satellite, Outdoors
- Mapbox style URLs:
  - Streets: `mapbox://styles/mapbox/streets-v12`
  - Satellite: `mapbox://styles/mapbox/satellite-streets-v12`
  - Outdoors: `mapbox://styles/mapbox/outdoors-v12`

**Update `LayerControls`**: Rename "terrain" label to "Outdoors"

### 2.3 Address Search Bar

**File**: `frontend/components/map/address-search.tsx` (new)

```tsx
interface AddressSearchProps {
  onResultSelect: (result: GeocodeResult) => void
  placeholder?: string
}

interface GeocodeResult {
  lat: number
  lng: number
  label: string
  bbox?: [number, number, number, number]
}
```

**Design**:
- Floating input in map toolbar area
- Debounced search (300ms)
- Dropdown with autocomplete results
- On select: fly-to location + drop pin marker
- Loading spinner during geocoding

**API Integration**:
- Backend: `POST /api/v1/geocode` wraps HERE API
- Frontend: `useGeocode` React Query hook

### 2.4 Map Filter Navigation Fix (Bug B.2)

**File**: `frontend/app/(dashboard)/searches/page.tsx`

**Issue**: Filter navigation not working correctly

**Fix Requirements**:
- Ensure filter state syncs with URL params
- Map controls should reflect active saved search filters
- Clear visual indication of active filters

### 2.5 Territory Draw Mode Fix (Bug B.4)

**File**: `frontend/components/territory/territory-draw-controls.tsx`

**Issue**: Draw mode has gaps/incorrect behavior

**Fix Requirements**:
- Polygon drawing: click to add points, double-click to close
- Radius drawing: click center, drag for radius
- Visual feedback: dashed line while drawing
- Snap-to-road option for accuracy

---

## 3. Sprint 1 — Map-First Layout

### 3.1 Full-Screen Map Layout

**File**: `frontend/app/(dashboard)/map/page.tsx`

**Structure**:
```
┌─────────────────────────────────────────────────────┐
│ Top Nav (48px fixed)                                │
├─────────────────────────────────────────────────────┤
│ [Floating Toolbar - centered, 64px from top]        │
│                                                      │
│  ┌──────────┐                                        │
│  │ Left     │         Full-Screen Map               │
│  │ Drawer   │                                        │
│  │ (320px)  │    ┌─────────────────────┐             │
│  │          │    │                     │             │
│  │          │    │   Right Drawer      │             │
│  │          │    │   (420px, slides    │             │
│  │          │    │    from right)      │             │
│  │          │    │                     │             │
│  └──────────┘    └─────────────────────┘             │
└─────────────────────────────────────────────────────┘
```

**CSS Layout**:
```css
.map-page {
  position: fixed;
  top: 48px; /* top nav height */
  left: 0;
  right: 0;
  bottom: 0;
}

.map-container {
  width: 100%;
  height: 100%;
}
```

### 3.2 Floating Toolbar

**File**: `frontend/components/map/floating-toolbar.tsx` (new)

```tsx
interface FloatingToolbarProps {
  drawMode: DrawMode | null
  onDrawModeChange: (mode: DrawMode | null) => void
  onFilterClick: () => void
  onRouteClick: () => void
  onStatsClick: () => void
}
```

**Design**:
- Horizontal pill-shaped container
- Position: `top: 64px`, `left: 50%`, `transform: translateX(-50%)`
- Glass morphism background
- Buttons with icons + optional labels

**Button Layout** (left to right):
| Icon | Label | Action |
|------|-------|--------|
| Pencil | Draw | Toggle polygon/radius draw mode |
| Filter | Filter | Open left drawer |
| Route | Route | Show route builder panel |
| BarChart | Stats | Toggle territory stats |

**Draw Mode Submenu**:
When Draw is active, show sub-options:
- Polygon icon: Draw polygon territory
- Circle icon: Draw radius territory

### 3.3 Left Drawer — Layer Controls & Filters

**File**: `frontend/components/map/layer-filter-drawer.tsx` (new)

```tsx
interface LayerFilterDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}
```

**Sections**:

1. **Basemap Selector**
   - Segmented control: Streets | Satellite | Outdoors

2. **Layer Toggles**
   - Parcels layer
   - Roof overlays
   - Solar potential heatmap
   - 3D buildings

3. **Filter Controls**
   - Property type: Residential / Commercial / All
   - Price range slider
   - Roof condition checkboxes
   - Solar score range
   - Driveway condition checkboxes

4. **Active Filters Display**
   - Chips showing active filters
   - "Clear All" button

**Styling**:
- Width: 320px
- Background: var(--background)
- Border-right: 1px solid var(--border)
- Shadow: right-facing shadow

### 3.4 Right Drawer — Property Detail

**File**: `frontend/components/property/property-detail-drawer.tsx` (new)

```tsx
interface PropertyDetailDrawerProps {
  propertyId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
}
```

**Header**:
- Property address (large text)
- Close button (X)
- Favorite/Save button

**Tabbed Content**:
| Tab | Content |
|-----|---------|
| Overview | Address, lat/lng, property type, county, geometry preview |
| RoofIQ | Condition, age, material, area, pitch, cost estimates, imagery |
| SolarFit | Score, annual kWh, panel count, ROI, shading, orientation |
| DrivewayPro | Condition, area, surface type, cracking, sealing rec, cost |
| PermitScope | Recent permits, total count, construction activity score |

**Per-Tab Action Buttons**:
| Tab | Actions |
|-----|---------|
| Overview | Add to Route, Save Lead, Compare |
| RoofIQ | Request Inspection, Export PDF |
| SolarFit | Get Quote, Export PDF |
| DrivewayPro | Get Quote, Schedule Assessment |
| PermitScope | View on Permit Portal |

### 3.5 Draw Mode Controls

**File**: `frontend/components/territory/territory-draw-controls.tsx` (enhancement)

**States**:
- `idle`: No drawing active
- `drawing-polygon`: Polygon points being placed
- `drawing-radius`: Center point placed, radius being set
- `editing`: Existing territory being modified

**Visual Feedback**:
- Active draw line: Dashed stroke, primary color
- Vertices: Circular handles, draggable
- Radius: Circle preview with fill at 20% opacity
- Cancel: ESC key or cancel button
- Complete: Double-click or "Done" button

---

## 4. Sprint 2 — Property Visualization + Territory Intelligence

### 4.1 Property Marker Color System

**File**: `frontend/components/map/property-markers.tsx` (enhancement)

```tsx
interface PropertyMarkerProps {
  property: Property
  isSelected: boolean
  onClick: () => void
}

// Color mapping based on primary condition
const CONDITION_COLORS = {
  excellent: 'var(--marker-excellent)',   // green
  good: 'var(--marker-good)',             // lime
  fair: 'var(--marker-fair)',             // amber
  poor: 'var(--marker-poor)',             // red
  unknown: 'var(--marker-unknown)',       // gray
} as const
```

**Marker Design**:
- Shape: Circle with property-type icon inside
- Size: 24px default, 32px when selected
- Border: 2px white stroke when selected
- Shadow: Drop shadow for depth

**Condition Priority** (for multi-analysis properties):
1. If RoofIQ exists and condition is poor/excellent → use RoofIQ
2. Else if SolarFit score < 30 or > 80 → use SolarFit
3. Else if DrivewayPro condition is poor → use DrivewayPro
4. Else → gray (no significant data)

### 4.2 Supercluster Marker Clustering

**File**: `frontend/components/map/property-clusters.tsx` (new)

```tsx
interface ClusterLayerProps {
  properties: Property[]
  viewport: Viewport
  onClusterClick: (clusterId: number) => void
  onClusterLeave: () => void
}
```

**Cluster Appearance**:
- Circle marker with count number
- Size scales with count: 40px (small), 56px (medium), 72px (large)
- Color: Primary green, intensity varies with density
- Border: 2px white

**Cluster Behavior**:
- Click: Zoom to expand cluster bounds
- Hover: Show tooltip with count breakdown
- Animation: Clusters animate in/out on zoom

**Configuration**:
```tsx
const clusterOptions = {
  radius: 60,
  maxZoom: 16,
  minZoom: 0,
  minPoints: 2,
}
```

### 4.3 Heatmap Layer

**File**: `frontend/components/map/property-heatmap.tsx` (new)

```tsx
interface HeatmapLayerProps {
  properties: Property[]
  scoreType: 'solar' | 'roof' | 'construction'
  intensity: number // 0-1
  visible: boolean
}
```

**Score Mapping**:
| Type | Score Field | Color Range |
|------|-------------|-------------|
| Solar | `solarfit.score` | Yellow → Green → Blue |
| Roof | `roofiqq.condition` mapped to 0-100 | Red → Yellow → Green |
| Construction | `permitscope.construction_activity_score` | Gray → Orange → Red |

**Deck.gl Integration**:
```tsx
new HeatmapLayer({
  data: properties,
  getPosition: d => [d.longitude, d.latitude],
  getWeight: d => getScore(d, scoreType),
  radiusPixels: 30,
  intensity: heatmapIntensity,
  threshold: 0.03,
  colorRange: HEATMAP_COLORS[scoreType],
})
```

### 4.4 Territory Intelligence Card

**File**: `frontend/components/territory/territory-intelligence-card.tsx` (new)

```tsx
interface TerritoryIntelligenceCardProps {
  territoryId: string
  properties: Property[]
  visible: boolean
  onClose: () => void
}
```

**Content Layout**:
```
┌────────────────────────────────────────┐
│ Territory Summary                   [X] │
├────────────────────────────────────────┤
│ 127 Properties                         │
│                                        │
│ ┌─────────────┐ ┌─────────────┐       │
│ │ 34 Excellent│ │ 52 Good     │       │
│ │ Roofs       │ │ Roofs       │       │
│ └─────────────┘ └─────────────┘       │
│ ┌─────────────┐ ┌─────────────┐       │
│ │ 28 Fair     │ │ 13 Poor     │       │
│ │ Roofs       │ │ Roofs       │       │
│ └─────────────┘ └─────────────┘       │
│                                        │
│ Est. Total Value: $45.2M              │
│ Avg. Solar Score: 72                  │
│                                        │
│ ┌──────────────────────────────────┐  │
│ │ [Build Route] [Export] [Alert]   │  │
│ │ [Push to Ads]                    │  │
│ └──────────────────────────────────┘  │
└────────────────────────────────────────┘
```

**Design**:
- Floating card, position below floating toolbar
- Max-width: 360px
- Glass morphism background
- Animated count-up on numbers

### 4.5 Territory Action Buttons

**Actions** (wired to existing endpoints):

| Button | Icon | Action | Endpoint |
|--------|------|--------|----------|
| Build Route | Navigation | Open route builder | Mapbox Matrix API |
| Export | Download | Download territory + properties | `GET /api/v1/territories/{id}/export` |
| Save Alert | Bell | Create saved search for territory | `POST /api/v1/saved-searches` |
| Push to Ads | Google | Open audience builder | `POST /api/v1/google-ads/audiences` |

---

## 5. Sprint 3 — Analytics + Alert System

### 5.1 Analytics Dashboard Layout

**File**: `frontend/app/(dashboard)/analytics/page.tsx` (enhancement)

**Grid Layout**:
```
┌────────────────────────────────────────────────────┐
│ KPI Cards Row (4 columns)                          │
│ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐│
│ │Properties│ │Territories│ │ Saved   │ │ Audiences││
│ │  1,247   │ │    23     │ │ Searches│ │    8     ││
│ │ +12%     │ │  +3       │ │   156   │ │  +2      ││
│ └──────────┘ └──────────┘ └──────────┘ └──────────┘│
├────────────────────────────────────────────────────┤
│ ┌─────────────────────────────┐ ┌────────────────┐│
│ │ Property Count Trend Chart  │ │ Alert Delivery ││
│ │ (Recharts LineChart)        │ │ Rate Metrics    ││
│ │                             │ │                 ││
│ └─────────────────────────────┘ └────────────────┘│
├────────────────────────────────────────────────────┤
│ ┌────────────────────────────────────────────────┐│
│ │ Google Ads Audience Size History (AreaChart)    ││
│ └────────────────────────────────────────────────┘│
└────────────────────────────────────────────────────┘
```

### 5.2 Chart Components

**Property Trend Chart**:
```tsx
interface PropertyTrendChartProps {
  data: TrendDataPoint[]
  timeRange: '7d' | '30d' | '90d'
}
```

**Alert Delivery Metrics**:
```tsx
interface AlertMetricsProps {
  delivered: number
  failed: number
  pending: number
  rate: number // percentage
}
```

**Audience History Chart**:
```tsx
interface AudienceHistoryChartProps {
  data: AudienceSizeDataPoint[]
  audiences: GoogleAdsAudience[]
}
```

### 5.3 Alert History Display

**File**: `frontend/components/alerts/alert-history.tsx` (new)

```tsx
interface AlertHistoryProps {
  alerts: Alert[]
  onAlertClick: (alert: Alert) => void
}

interface Alert {
  id: string
  type: 'instant' | 'daily' | 'weekly' | 'monthly'
  status: 'delivered' | 'failed' | 'pending'
  sentAt: string
  recipient: string
  searchName: string
  matchCount: number
}
```

**Display**:
- Reverse chronological list
- Status badge (green/red/yellow)
- Type icon
- Expandable details

### 5.4 Toast Notification System

**File**: `frontend/components/ui/toast.tsx` (enhancement to shadcn toast)

**Toast Types**:
| Type | Color | Icon | Use Case |
|------|-------|------|----------|
| success | green | Check | Alert triggered, action complete |
| error | red | X | API failure, sync error |
| warning | amber | AlertTriangle | approaching limits |
| info | blue | Info | New properties found |

**Position**: Bottom-right corner
**Duration**: 5 seconds (configurable)
**Stacking**: Max 3 visible, queue others

### 5.5 Email Preference Settings

**File**: `frontend/app/(dashboard)/settings/email-preferences.tsx` (new)

```tsx
interface EmailPreferencesProps {
  userId: string
  preferences: EmailPreferences
  onUpdate: (prefs: EmailPreferences) => void
}

interface EmailPreferences {
  instantAlerts: boolean
  dailyDigest: boolean
  weeklyDigest: boolean
  marketingEmails: boolean
  emailAddress: string
}
```

**Settings**:
- Toggle switches for each alert type
- Email address input with validation
- Test email button
- Save changes button

---

## 6. Sprint 4 — Test Coverage + CI

### 6.1 Component Test Specifications

**Critical UI Components for Testing**:

1. **MapContainer**
   - Renders correctly with valid token
   - Shows error state without token
   - Basemap switching works

2. **PropertyPanel**
   - All tabs render content
   - Tab switching animation
   - Action buttons trigger correct handlers

3. **TerritoryDrawControls**
   - Polygon drawing mode
   - Radius drawing mode
   - Cancel drawing
   - Complete drawing

4. **FloatingToolbar**
   - All buttons render
   - Draw mode toggles correctly
   - Responsive positioning

### 6.2 Jest Testing Patterns

```tsx
// Example: PropertyPanel.test.tsx
import { render, screen, fireEvent } from '@testing-library/react'
import { PropertyPanel } from '../property-panel'

describe('PropertyPanel', () => {
  it('renders overview tab by default', () => {
    render(<PropertyPanel propertyId="123" />)
    expect(screen.getByText('Overview')).toBeInTheDocument()
  })

  it('switches to RoofIQ tab on click', async () => {
    render(<PropertyPanel propertyId="123" />)
    fireEvent.click(screen.getByText('RoofIQ'))
    expect(screen.getByText('Condition')).toBeInTheDocument()
  })
})
```

---

## 7. Sprint 5 — JWT Authentication

### 7.1 Login Page

**File**: `frontend/app/(auth)/login/page.tsx` (new route group)

**Design**:
```
┌────────────────────────────────────────────────────┐
│                    [Logo]                         │
│                   Maptelli                         │
│                                                    │
│              ┌────────────────────┐               │
│              │  Email             │               │
│              └────────────────────┘               │
│              ┌────────────────────┐               │
│              │  Password          │               │
│              └────────────────────┘               │
│                                                    │
│              [     Sign In      ]                 │
│                                                    │
│         Don't have an account? Sign up            │
└────────────────────────────────────────────────────┘
```

**States**:
- Default: Empty form
- Loading: Disabled inputs, spinner on button
- Error: Red border on invalid field, error message
- Success: Redirect to dashboard

**Validation**:
- Email: Required, valid format
- Password: Required, min 8 characters

### 7.2 Signup Page

**File**: `frontend/app/(auth)/signup/page.tsx` (new route group)

**Design**:
```
┌────────────────────────────────────────────────────┐
│                    [Logo]                         │
│                   Maptelli                         │
│                                                    │
│              ┌────────────────────┐               │
│              │  Full Name         │               │
│              └────────────────────┘               │
│              ┌────────────────────┐               │
│              │  Email             │               │
│              └────────────────────┘               │
│              ┌────────────────────┐               │
│              │  Password          │               │
│              └────────────────────┘               │
│              ┌────────────────────┐               │
│              │  Confirm Password  │               │
│              └────────────────────┘               │
│                                                    │
│              [   Create Account   ]                │
│                                                    │
│        Already have an account? Sign in           │
└────────────────────────────────────────────────────┘
```

**Validation**:
- Name: Required, min 2 characters
- Email: Required, valid format, unique check
- Password: Required, min 8 chars, complexity requirements
- Confirm: Must match password

### 7.3 User Profile/Settings Page

**File**: `frontend/app/(dashboard)/settings/profile/page.tsx` (enhancement)

**Sections**:

1. **Profile Information**
   - Avatar upload
   - Full name
   - Email (read-only, requires verification to change)
   - Role/Plan display

2. **Password Management**
   - Change password form
   - Forgot password link

3. **Notification Preferences**
   - Email preferences (from Sprint 3)
   - Push notifications toggle

4. **Connected Accounts**
   - Google Ads connection status
   - Connect/Disconnect buttons

### 7.4 Auth Store (Zustand)

**File**: `frontend/lib/stores/user-store.ts` (new)

```tsx
interface UserStore {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  
  login: (email: string, password: string) => Promise<void>
  logout: () => void
  register: (data: RegisterData) => Promise<void>
  refreshToken: () => Promise<void>
}
```

### 7.5 Axios Auth Interceptors

**File**: `frontend/lib/api/client.ts` (enhancement)

```tsx
// Add request interceptor to inject JWT
apiClient.interceptors.request.use((config) => {
  const token = userStore.getState().token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Add response interceptor for 401 handling
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Attempt token refresh or redirect to login
    }
    return Promise.reject(error)
  }
)
```

### 7.6 Next.js Auth Middleware

**File**: `frontend/middleware.ts` (new)

```tsx
export function middleware(request: NextRequest) {
  // Check for auth token in cookies
  // If missing and path requires auth, redirect to /login
  // If token expired, attempt refresh or redirect
}

export const config = {
  matcher: ['/dashboard/:path*', '/map', '/settings/:path*']
}
```

---

## 8. Component Inventory

### 8.1 New Components Summary

| Component | File | Purpose | Sprint |
|-----------|------|---------|--------|
| MapTokenGate | `components/map/map-token-gate.tsx` | Token validation overlay | 0 |
| BasemapSwitcher | `components/map/basemap-switcher.tsx` | Basemap selection | 0 |
| AddressSearch | `components/map/address-search.tsx` | Geocoding search | 0 |
| FloatingToolbar | `components/map/floating-toolbar.tsx` | Map action buttons | 1 |
| LayerFilterDrawer | `components/map/layer-filter-drawer.tsx` | Left drawer controls | 1 |
| PropertyDetailDrawer | `components/property/property-detail-drawer.tsx` | Right drawer | 1 |
| PropertyClusters | `components/map/property-clusters.tsx` | Marker clustering | 2 |
| PropertyHeatmap | `components/map/property-heatmap.tsx` | Score heatmap | 2 |
| TerritoryIntelligenceCard | `components/territory/territory-intelligence-card.tsx` | Territory summary | 2 |
| AlertHistory | `components/alerts/alert-history.tsx` | Alert list | 3 |
| EmailPreferences | `app/(dashboard)/settings/email-preferences.tsx` | Email settings | 3 |
| UserStore | `lib/stores/user-store.ts` | Auth state | 5 |
| LoginForm | `app/(auth)/login/login-form.tsx` | Login form | 5 |
| SignupForm | `app/(auth)/signup/signup-form.tsx` | Signup form | 5 |
| ProfileSettings | `app/(dashboard)/settings/profile/page.tsx` | Profile page | 5 |

### 8.2 Component Props Reference

#### FloatingToolbar
```tsx
interface FloatingToolbarProps {
  drawMode: DrawMode | null
  onDrawModeChange: (mode: DrawMode | null) => void
  onFilterClick: () => void
  onRouteClick: () => void
  onStatsClick: () => void
  className?: string
}
```

#### PropertyDetailDrawer
```tsx
interface PropertyDetailDrawerProps {
  propertyId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onAction?: (action: PropertyAction) => void
}

type PropertyAction = 
  | { type: 'add-to-route'; propertyId: string }
  | { type: 'save-lead'; propertyId: string }
  | { type: 'compare'; propertyId: string }
  | { type: 'export-pdf'; propertyId: string; tab: TabId }
```

#### TerritoryIntelligenceCard
```tsx
interface TerritoryIntelligenceCardProps {
  territoryId: string
  properties: Property[]
  visible: boolean
  onClose: () => void
  onBuildRoute: () => void
  onExport: () => void
  onSaveAlert: () => void
  onPushToAds: () => void
}
```

#### AlertHistory
```tsx
interface AlertHistoryProps {
  alerts: Alert[]
  onAlertClick?: (alert: Alert) => void
  onRetry?: (alertId: string) => void
  limit?: number
}
```

### 8.3 State Management

| Store | State | Persistence | Sprint |
|-------|-------|-------------|--------|
| map-store | viewport, basemap, layers, filters | localStorage | 0+ |
| user-store | user, token, isAuthenticated | sessionStorage | 5 |
| drawer-store | leftDrawerOpen, rightDrawerOpen, activeDrawerTab | memory | 1 |
| alert-store | notifications, toasts | memory | 3 |

---

## 9. Technical Considerations

### 9.1 Performance Optimizations

| Area | Technique | Expected Impact |
|------|-----------|-----------------|
| Marker Rendering | Virtualize with react-window | 10k+ markers |
| Clustering | Supercluster WebWorker | <16ms frame time |
| Heatmap | Deck.gl GPU acceleration | 60fps |
| Property Detail | Lazy load tab content | Faster drawer open |
| Analytics Charts | React.memo + virtualization | Smooth scrolling |
| Drawer Animation | CSS transforms only | No JS animation |

### 9.2 Accessibility (WCAG 2.1 AA)

- [ ] All interactive elements keyboard accessible
- [ ] Focus visible indicators on all buttons
- [ ] ARIA labels on icon-only buttons
- [ ] Drawer focus trap when open
- [ ] Escape key closes drawers
- [ ] Color contrast 4.5:1 for text
- [ ] Non-color indicators for condition (icons/shapes)
- [ ] Screen reader announcements for map updates
- [ ] Skip link to main content

### 9.3 Mobile Responsiveness

**Breakpoints**:
- `sm`: 640px
- `md`: 768px
- `lg`: 1024px
- `xl`: 1280px

**Map-First Mobile Adaptations**:
- Drawers become bottom sheets (80% height)
- Floating toolbar becomes bottom bar
- Property markers increase tap target to 44px
- Swipe gestures for drawer open/close
- Long-press for marker actions

### 9.4 Dark Mode Compatibility

All new components must support both light and dark themes using CSS variables:

```css
.floating-panel {
  background: var(--surface-glass);
  border: 1px solid var(--border);
}

.dark .floating-panel {
  background: var(--surface-glass-dark);
}
```

**Components to verify**:
- [ ] FloatingToolbar (glass effect)
- [ ] Drawers (left/right)
- [ ] Property markers (color contrast)
- [ ] Heatmap (color blind friendly option)
- [ ] Charts (sufficient contrast)
- [ ] Toast notifications

### 9.5 Cross-Sprint Dependencies

```
Sprint 0 ──────────────────────────────────────────────────────┐
  │                                                               │
  ├─► Mapbox token ──► Sprint 1 full-screen map                  │
  │                                                               │
  └─► HERE geocode ──► Sprint 1 address search + fly-to          │
                                                                │
Sprint 1 ─────────────────────────────────────────────────────►│
  │                                                               │
  ├─► Draw mode ─────────► Sprint 2 territory drawing           │
  ├─► Right drawer ───────► Sprint 2 property detail tabs        │
  └─► Left drawer ───────► Sprint 2 layer controls + filters    │
                                                                │
Sprint 2 ─────────────────────────────────────────────────────►│
  │                                                               │
  ├─► Markers ────────────► Sprint 3 property list updates       │
  ├─► Heatmap ────────────► Sprint 3 analytics visualization    │
  └─► Territory card ─────► Sprint 3 alerts + route builder    │
                                                                │
Sprint 3 ─────────────────────────────────────────────────────►│
  │                                                               │
  └─► Analytics charts ──► Sprint 4 test coverage                │
                                                                │
Sprint 5 ─────────────────────────────────────────────────────►│
  │                                                               │
  ├─► Auth pages ─────────► Sprint 0-4 route protection          │
  └─► User store ─────────► Global auth state management         │
```

---

## Appendix A: File Change Summary

### New Files (by Sprint)

**Sprint 0**:
- `frontend/components/map/basemap-switcher.tsx`
- `frontend/components/map/address-search.tsx`
- `frontend/lib/hooks/use-geocode.ts`

**Sprint 1**:
- `frontend/components/map/floating-toolbar.tsx`
- `frontend/components/map/layer-filter-drawer.tsx`
- `frontend/components/property/property-detail-drawer.tsx`
- `frontend/lib/stores/drawer-store.ts`

**Sprint 2**:
- `frontend/components/map/property-clusters.tsx`
- `frontend/components/map/property-heatmap.tsx`
- `frontend/components/territory/territory-intelligence-card.tsx`

**Sprint 3**:
- `frontend/components/alerts/alert-history.tsx`
- `frontend/app/(dashboard)/settings/email-preferences.tsx`
- `frontend/components/ui/toast.tsx` (enhancement)

**Sprint 5**:
- `frontend/app/(auth)/login/page.tsx`
- `frontend/app/(auth)/login/login-form.tsx`
- `frontend/app/(auth)/signup/page.tsx`
- `frontend/app/(auth)/signup/signup-form.tsx`
- `frontend/app/(dashboard)/settings/profile/page.tsx`
- `frontend/lib/stores/user-store.ts`
- `frontend/middleware.ts`

### Modified Files (by Sprint)

**Sprint 0**:
- `frontend/lib/constants/map-styles.ts` - Replace CARTO with Mapbox
- `frontend/components/map/map-container.tsx` - Add transformRequest
- `frontend/app/(dashboard)/searches/page.tsx` - Bug B.2 fix
- `frontend/components/territory/territory-draw-controls.tsx` - Bug B.4 fix

**Sprint 1**:
- `frontend/app/(dashboard)/map/page.tsx` - Full-screen layout
- `frontend/app/(dashboard)/layout.tsx` - Conditionally hide side nav for map

**Sprint 2**:
- `frontend/components/map/property-markers.tsx` - Color condition markers

**Sprint 3**:
- `frontend/app/(dashboard)/analytics/page.tsx` - Wire to real endpoints
- `frontend/lib/api/client.ts` - Auth interceptors for Sprint 5

**Sprint 5**:
- `frontend/middleware.ts` - Route protection
- `frontend/lib/api/client.ts` - Token injection

---

*End of UI/UX Specification — Sprints 0–5*
