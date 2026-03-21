---
name: property-ui
description: Build and enhance Maptelli frontend features — property panel with AI tabs, comparison view, saved searches, settings page, analytics dashboard, and AI search bar
allowed-tools: Read, Write, Edit, Bash, Glob, Grep, WebSearch, WebFetch
model: inherit
---

# Property UI Skill

Consolidated skill for building and enhancing Maptelli frontend features. Covers six feature areas: property panel AI tabs, comparison view, saved searches, settings page, analytics dashboard, and AI search bar.

## Scope

$ARGUMENTS

If a section number is provided (e.g., `/property-ui 2`), execute only Section 2 (Comparison View). If no scope is given, read the user's request and execute the relevant section(s).

## Prerequisite Check

Before starting any section, verify backend property routes exist:

```bash
ls backend/app/api/v1/properties.py
```

If the file does not exist, stop and report: "Backend property routes not found. Run the backend scaffold or `/feature-ship` to create them first."

---

## Shared Conventions

Follow CLAUDE.md conventions. Additional Maptelli-specific conventions:

- **Component library**: shadcn/ui components in `frontend/components/ui/`, configured via `components.json`. Use existing components before adding new ones.
- **Imports**: Always use `@/` absolute imports (mapped to project root in `tsconfig.json`).
- **TypeScript strict**: No `any` types. All props and return types must be explicitly typed or correctly inferred.
- **Theme**: Green primary — HSL `142.1 76.2% 36.3%` defined as CSS variables in `frontend/app/globals.css`.
- **State management**: Zustand for map UI state (`frontend/lib/stores/map-store.ts`, persisted as `maptelli-map-state`). TanStack React Query for server state (5min stale, 15min GC for general data; 30min stale for analysis data).
- **API layer**: Axios client in `frontend/lib/api/client.ts` with auth interceptors. Each domain has its own API module in `frontend/lib/api/` and React Query hook in `frontend/lib/hooks/`.
- **Loading states**: Use `Skeleton` from `frontend/components/ui/skeleton.tsx` for all data-dependent UI while loading.
- **Toast pattern**: Use `useToast` hook — see `frontend/components/territory/territory-draw-controls.tsx` for the import pattern.
- **Form pattern**: `react-hook-form` + Zod schemas — see `frontend/components/saved-search/saved-search-dialog.tsx` for the established pattern.
- **Frontend types**: One file per domain in `frontend/types/` — `property.ts`, `saved-search.ts`, `territory.ts`, `google-ads.ts`, `audience.ts`, `map.ts`, `user.ts`.
- **Backend separation**: `models/` (ORM), `schemas/` (Pydantic), `api/v1/` (routes), `services/` (external integrations).
- **All pages are `'use client'` components** inside the `(dashboard)` route group sharing the `AppShell` layout.

---

## Section 1: Property Panel — Tabbed AI Product Display

### Purpose

Transform `frontend/components/map/property-info-panel.tsx` from a basic property info display into a full AI product dashboard with tabs for RoofIQ, SolarFit, DrivewayPro, PermitScope, and StormShield.

### Files to Read First

- `frontend/components/map/property-info-panel.tsx` — current markup, props, data fetching
- `frontend/components/ui/tabs.tsx` — confirm Tabs API
- `frontend/components/ui/skeleton.tsx` — confirm Skeleton API
- `frontend/components/ui/badge.tsx` — Badge component
- `frontend/components/ui/button.tsx` — Button component
- `frontend/lib/hooks/use-properties.ts` — existing hook patterns
- `frontend/types/property.ts` — `Property`, `RoofIQAnalysis`, `SolarFitAnalysis` shapes
- `frontend/lib/api/client.ts` — Axios client

### React Query Hooks for Analysis Endpoints

Add to `frontend/lib/hooks/use-properties.ts` (or create `frontend/lib/hooks/use-analysis.ts` if the file is already long):

```ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import type { RoofIQAnalysis, SolarFitAnalysis } from '@/types/property';

export function useRoofIQAnalysis(propertyId: string | null) {
  return useQuery<RoofIQAnalysis>({
    queryKey: ['roofiq', propertyId],
    queryFn: () =>
      apiClient.get(`/properties/roofiq/${propertyId}`).then(r => r.data),
    enabled: !!propertyId,
    staleTime: 30 * 60 * 1000,   // 30min — matches backend cache TTL
    retry: 1
  });
}

export function useSolarFitAnalysis(propertyId: string | null) {
  return useQuery<SolarFitAnalysis>({
    queryKey: ['solarfit', propertyId],
    queryFn: () =>
      apiClient.get(`/properties/solarfit/${propertyId}`).then(r => r.data),
    enabled: !!propertyId,
    staleTime: 30 * 60 * 1000,
    retry: 1
  });
}

// Generic trigger mutation — POST /api/v1/properties/{id}/analyze/{product}
export function useRunAnalysis(product: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (propertyId: string) =>
      apiClient.post(`/properties/${propertyId}/analyze/${product}`).then(r => r.data),
    onSuccess: (_, propertyId) => {
      qc.invalidateQueries({ queryKey: [product, propertyId] });
    }
  });
}
```

### AnalysisSkeleton Component

Reusable skeleton loader for every analysis tab:

```tsx
function AnalysisSkeleton() {
  return (
    <div className="space-y-3 p-4">
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-20 w-full rounded-lg" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  );
}
```

### RunAnalysisCTA Component

Shown when a query returns 404 / null data for a product:

```tsx
interface RunAnalysisCTAProps {
  product: string;
  propertyId: string;
  label: string;
}

function RunAnalysisCTA({ product, propertyId, label }: RunAnalysisCTAProps) {
  const { mutate, isPending } = useRunAnalysis(product);
  return (
    <div className="flex flex-col items-center gap-3 p-6 text-center">
      <p className="text-sm text-muted-foreground">No {label} data available.</p>
      <Button
        size="sm"
        onClick={() => mutate(propertyId)}
        disabled={isPending}
      >
        {isPending ? 'Running...' : `Run ${label}`}
      </Button>
    </div>
  );
}
```

### RoofIQ Tab Content

Condition badge color map (matches map marker colors):

- `excellent` -> `bg-green-100 text-green-800`
- `good` -> `bg-yellow-100 text-yellow-800`
- `fair` -> `bg-orange-100 text-orange-800`
- `poor` -> `bg-red-100 text-red-800`

Cost range formatting:

```ts
function formatCostRange(low: number, high: number) {
  const fmt = (n: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD',
      maximumFractionDigits: 0 }).format(n);
  return `${fmt(low)} – ${fmt(high)}`;
}
```

RoofIQ tab displays: Condition (badge), Age (`estimated_age_years`), Repair Cost (`repair_cost_low`/`repair_cost_high`), Replacement Cost (`replacement_cost_low`/`replacement_cost_high`).

### SolarFit Tab Content — Circular Progress for Score

SVG ring component for 0-100 score display (no heavy chart library needed):

```tsx
function ScoreRing({ score }: { score: number }) {
  const r = 28;
  const circumference = 2 * Math.PI * r;
  const dash = (score / 100) * circumference;

  return (
    <svg width="72" height="72" viewBox="0 0 72 72" className="rotate-[-90deg]">
      <circle cx="36" cy="36" r={r} fill="none" stroke="#e5e7eb" strokeWidth="6" />
      <circle
        cx="36" cy="36" r={r}
        fill="none"
        stroke="#22c55e"
        strokeWidth="6"
        strokeDasharray={`${dash} ${circumference - dash}`}
        strokeLinecap="round"
      />
      <text
        x="36" y="40"
        textAnchor="middle"
        className="fill-foreground text-sm font-bold"
        style={{ transform: 'rotate(90deg)', transformOrigin: '36px 36px' }}
      >
        {score}
      </text>
    </svg>
  );
}
```

### Tab Assembly

Replace `property-info-panel.tsx` body with a 5-tab layout. Keep existing property header (address, price, type) above tabs:

```tsx
<Tabs defaultValue="overview" className="w-full">
  <TabsList className="grid w-full grid-cols-5 text-xs">
    <TabsTrigger value="overview">Info</TabsTrigger>
    <TabsTrigger value="roofiq">RoofIQ</TabsTrigger>
    <TabsTrigger value="solarfit">Solar</TabsTrigger>
    <TabsTrigger value="driveway">Drive</TabsTrigger>
    <TabsTrigger value="permits">Permits</TabsTrigger>
  </TabsList>
  <TabsContent value="overview">{/* existing overview content */}</TabsContent>
  <TabsContent value="roofiq"><RoofIQTab propertyId={property.id} /></TabsContent>
  <TabsContent value="solarfit"><SolarFitTab propertyId={property.id} /></TabsContent>
  <TabsContent value="driveway"><DrivewayProTab propertyId={property.id} /></TabsContent>
  <TabsContent value="permits"><PermitScopeTab propertyId={property.id} /></TabsContent>
</Tabs>
```

### Files Modified

- `frontend/components/map/property-info-panel.tsx` — add tabbed layout, sub-components
- `frontend/lib/hooks/use-properties.ts` — add `useRoofIQAnalysis`, `useSolarFitAnalysis`, `useRunAnalysis`
- (Optional create) `frontend/lib/hooks/use-analysis.ts` — dedicated analysis query hooks if the hook file is too long

### Common Issues

- **useQuery returns isError=true immediately**: Backend returns 404 when no analysis exists. Configure `retry: 1` and treat 404 as "no data" — check `error?.response?.status === 404` and render `RunAnalysisCTA` instead of an error message.
- **Tabs component not found**: Confirm `frontend/components/ui/tabs.tsx` exists. If missing, add via `npx shadcn@latest add tabs`. Check `components.json` for configured output path.
- **ScoreRing text at wrong angle**: The SVG `rotate(-90deg)` on the container starts the ring at 12 o'clock. The inner `<text>` needs counter-rotation `rotate(90deg)` with `transformOrigin: '36px 36px'`.
- **staleTime mismatch**: React Query `staleTime` for analysis data must be `30 * 60 * 1000` (30 min) to match backend 30min Redis TTL. Shorter staleTime causes redundant API calls returning the same cached response.
- **"Run Analysis" mutation has no endpoint**: If backend does not yet expose `POST /api/v1/properties/{id}/analyze/{product}`, stub as a no-op returning 202 Accepted and log a TODO.

### Expected Output

- Property panel renders a 5-tab layout (Info, RoofIQ, Solar, Drive, Permits)
- Each tab shows skeleton while loading, then formatted data or "Run Analysis" CTA
- RoofIQ condition badge colors match map marker colors exactly
- SolarFit score shows as a filled SVG ring with numeric score centered
- Cost ranges formatted as `$12,000 – $18,000` (USD, no cents)
- "Run Analysis" triggers correct backend endpoint and invalidates query cache on success
- No TypeScript errors; no React Query warnings in browser console

---

## Section 2: Comparison View — Side-by-Side AI Data

### Purpose

Build a fully usable property comparison page: property selector (up to 5 by ID or address search), side-by-side Card grid with all four AI analysis products (RoofIQ, SolarFit, DrivewayPro, PermitScope), green/red highlighting for best/worst numeric values, and a "Compare selected" button on the map property info panel.

### Files to Read First

- `frontend/app/(dashboard)/comparison/page.tsx` — current page with field reference bugs (`property.roofiq.score` does not exist)
- `backend/app/api/v1/comparison.py` — response shape, current analysis data included
- `backend/app/schemas/comparison.py` — `ComparisonResponse` schema definition
- `backend/app/models/property.py` — ORM relationships for roofiq/solarfit/drivewaypro/permitscope
- `frontend/types/property.ts` — correct field names on all four analysis types (lines 32-96)
- `frontend/lib/api/comparison.ts` — `compareProperties` function signature
- `frontend/components/map/property-info-panel.tsx` — where to add the "Compare" CTA

### Backend Changes

1. **Ensure AI analysis data is included** — the comparison endpoint should eager-load `roofiq`, `solarfit`, `drivewaypro`, and `permitscope` relationships on each `Property`. If the current query uses `select(Property)` without joins, add `selectinload` or `joinedload` for each analysis relationship.

2. **Update `ComparisonResponse` schema** to include full analysis sub-objects, not just scalar scores.

3. **Add `comparison_matrix` fields**: `driveway_conditions`, `permitscope_scores`, alongside existing `roof_scores` and `solar_scores`. Each entry: `{ property_id: str, value: number | str | None }`.

### Frontend — Fix Field Reference Bug

`property.roofiq.score` does not exist. Replace with correct fields from the types:

- **RoofIQ**: display `condition` (string), `age_years`, `cost_low`/`cost_high` range
- **SolarFit**: display `score` (exists on `SolarFitData`), `roi_years`, `annual_savings`
- **DrivewayPro**: display `condition`, `cracking_severity`
- **PermitScope**: display `construction_activity_score`, `total_permits`, `last_permit_date`

### Property Selector

Above the comparison grid, render a search/add interface:

- Input field for property address or ID search
- Call `GET /api/v1/properties/search` with `{ limit: 5 }` and typed query (debounced 300ms) for candidates
- Dropdown list of results; clicking adds `property.id` to `propertyIds` state
- Selected properties show as dismissal badges in horizontal strip with "x" to remove
- Cap at 5 properties; disable input and show "Maximum 5 properties" at cap
- Persist `propertyIds` in URL search params (`?ids=id1,id2,id3`) for page refresh survival and linking — use `useSearchParams` and `useRouter` from `next/navigation`

### Color-Coded Best/Worst Highlighting

For each numeric metric across compared properties, compute min and max:

- **Best value** (highest for scores, lowest for cost/years): `className="bg-green-50 dark:bg-green-950"` with `text-green-700 dark:text-green-300`
- **Worst value** (lowest for scores, highest for cost/years): `className="bg-red-50 dark:bg-red-950"` with `text-red-700 dark:text-red-300`
- **Middle values**: default background

Helper function:

```ts
function getRank(
  values: (number | null)[],
  value: number | null,
  higherIsBetter: boolean
): 'best' | 'worst' | 'middle' | 'na'
```

Handles null/undefined gracefully. Apply to: SolarFit `score`, SolarFit `roi_years` (lower is better), SolarFit `annual_savings`, RoofIQ `age_years` (lower is better), PermitScope `construction_activity_score`.

### "Compare" Action on Property Info Panel

In `frontend/components/map/property-info-panel.tsx`, add a "Compare" Button:

- Read current `propertyIds` from URL params via `useSearchParams`
- Append current property ID if not already present
- Call `router.push('/comparison?ids=' + updatedIds.join(','))`
- If property already in comparison, show "Remove from comparison" instead

### Layout

Update grid from `md:grid-cols-2 lg:grid-cols-3` to `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4` (max 4 visible per row, 5th wraps). Each card: `min-w-[240px]` with horizontal scroll on small screens.

### Acceptance Criteria

- `POST /api/v1/comparison/` returns full `roofiq`, `solarfit`, `drivewaypro`, `permitscope` sub-objects — verified with curl
- Property search input returns suggestions from API (not hardcoded)
- Adding/removing properties updates URL params
- Page refresh with `?ids=...` restores same comparison
- Best numeric value highlighted green; worst highlighted red
- No TypeScript errors around `roofiq.score` — all references use correct `RoofIQData` field names
- Property info panel has "Compare" / "Remove from comparison" button routing to `/comparison`
- 5 properties disables selector input
- `npm run build` passes with no TypeScript errors

---

## Section 3: Saved Searches — View on Map, Alert History, Unsubscribe

### Purpose

Wire the "View on map" navigation action, add alert history display to search cards, add filter summary to the dialog, and add delete functionality.

### Files to Read First

- `frontend/app/(dashboard)/searches/page.tsx` — `handleView` stub at lines 36-39
- `frontend/components/saved-search/saved-search-card.tsx` — card to extend
- `frontend/components/saved-search/saved-search-dialog.tsx` — dialog to add filter summary
- `frontend/lib/hooks/use-saved-searches.ts` — `useAlertHistory` (lines 126-136), `useDeleteSavedSearch` (lines 96-106)
- `frontend/types/saved-search.ts` — `SearchAlert` (lines 28-36): `{ id, sent_at, property_count, email_sent, email_opened, email_clicked, error_message? }`, `AlertFrequency` (line 7): `'instant' | 'daily' | 'weekly' | 'monthly'`
- `frontend/types/property.ts` — `PropertyFilters` shape (lines 98-137)
- `frontend/lib/stores/map-store.ts` — `setFilters` action (line 82)

### Fix handleView in searches/page.tsx

- Import `useRouter` from `'next/navigation'` (not currently imported)
- Call `const router = useRouter()` inside the component
- Replace `handleView` body:
  ```ts
  useMapStore.getState().setFilters(search.filters)
  router.push('/map')
  ```

### Alert History on SavedSearchCard

Add collapsible section at bottom of card, toggled by "Alert History" button with chevron:

- When expanded, call `useAlertHistory(search.id, { limit: 5 })` — only fetch when expanded (`enabled: isExpanded`)
- Loading: three `Skeleton` rows
- Loaded: compact list of alert rows with columns:
  - **Date**: format `sent_at` as relative time ("3 days ago")
  - **Properties**: `property_count`
  - **Status**: `email_opened` -> green "Opened" Badge; `email_sent` -> slate "Sent" Badge; `error_message` -> red "Failed" Badge with tooltip showing `error_message`
- Empty: "No alerts sent yet" in muted text
- Use simple local `useState<boolean>` for collapse state — no shadcn Accordion needed

### Filter Summary on SavedSearchDialog

In `saved-search-dialog.tsx`, before the "Search Name" FormField, add conditional block:

```ts
if (Object.keys(currentFilters).length > 0)
```

Write a pure function `formatFilters(filters: PropertyFilters): string[]` returning readable strings:

- `solar_score_min: 70` -> `"Solar score >= 70"`
- `roof_condition: ['fair', 'poor']` -> `"Roof: fair, poor"`
- `property_type: 'residential'` -> `"Residential properties"`
- `city: 'Atlanta'` -> `"City: Atlanta"`

Render each as `Badge variant="secondary"` in a flex-wrap container labeled "Active Filters". Display-only, no API calls.

### Delete Action

`SavedSearchCard` should have a Delete button calling `useDeleteSavedSearch`. Single confirmation click pattern: button text changes to "Confirm Delete" on first click, executes on second click. No modal needed.

### Acceptance Criteria

- "View on map" navigates to `/map` without full page reload
- Map active filters match saved search `filters` field after navigation
- Expanding "Alert History" renders rows with date, property count, status badge
- Empty alert history shows "No alerts sent yet"
- Alert history not fetched until section expanded (verify in network tab)
- SavedSearchDialog shows "Active Filters" badges when `currentFilters` has keys
- Delete action removes card from list without page reload
- `npm run build` passes with no TypeScript errors

---

## Section 4: Settings Page — Profile, Email, API Keys, Notifications

### Purpose

Build a fully functional settings page replacing the current stub. Sections: Profile, Email Preferences, Alert Defaults, API Keys, and Notifications.

### Files to Read First

- `frontend/app/(dashboard)/settings/page.tsx` — 98-line stub with non-functional inputs
- `frontend/types/saved-search.ts` — `UserEmailPreference` and `UserEmailPreferenceUpdate` (lines 70-95)
- `frontend/lib/hooks/use-saved-searches.ts` — `useEmailPreferences` and `useUpdateEmailPreferences` (lines 141-176)
- `frontend/lib/api/saved-searches.ts` — `getEmailPreferences`/`updateEmailPreferences` endpoint paths
- `frontend/components/saved-search/saved-search-dialog.tsx` — react-hook-form + Zod + shadcn Select pattern to replicate
- `backend/app/api/v1/saved_searches.py` — existing email preference endpoints

### Backend — User Profile Endpoints

Create `backend/app/api/v1/users.py`:

- `GET /api/v1/users/me` — return mock user data (name, email, created_at). Use `get_current_user_id` pattern from `analytics.py`.
- `PATCH /api/v1/users/me` — accept `{ name?: string, email?: string }`, return updated user.
- Register router in `backend/app/main.py` under `/api/v1/users`.

### Frontend — New API and Hook Files

Create `frontend/lib/api/users.ts` with `getMe()` and `updateMe(data)` using the Axios client.

Create `frontend/lib/hooks/use-user.ts`:

```ts
useMe()       // useQuery({ queryKey: ['user-me'], queryFn: getMe })
useUpdateMe() // useMutation with onSuccess: invalidateQueries(['user-me'])
```

### Settings Page Sections

Rewrite `frontend/app/(dashboard)/settings/page.tsx` as `'use client'` component.

**Layout**: `max-w-2xl mx-auto space-y-6`. Each section is one shadcn `Card` with `CardHeader` + `CardContent`. Use `Separator` between logically distinct groups within a card.

**Section 1 — Profile**

- `useMe()` to load current name/email
- `react-hook-form` with Zod: `{ name: z.string().min(1), email: z.string().email() }`
- Submit: `useUpdateMe().mutateAsync(values)` then success toast
- `Skeleton` while loading

**Section 2 — Email Preferences**

- `useEmailPreferences()` to load current settings
- Fields from `UserEmailPreference`:
  - `all_alerts_enabled` — master Switch toggle. When off, grey out sub-options.
  - `daily_digest_enabled` — Switch with conditional `daily_digest_time` Select (hours 0-23, labeled "HH:00 UTC")
  - `weekly_digest_enabled` — Switch with conditional `weekly_digest_day` Select (Mon-Sun) and `weekly_digest_time` Select
- Single `useUpdateEmailPreferences().mutate(patch)` on each Switch/Select `onChange` (optimistic updates acceptable — no submit button for toggles)
- Unsubscribe: destructive-variant Button "Unsubscribe from all emails" sets `all_alerts_enabled: false` with confirmation before mutating

**Section 3 — Alert Defaults**

- Select for default `alert_frequency` (instant/daily/weekly/monthly)
- Maps to `UserEmailPreference.daily_digest_enabled` / `weekly_digest_enabled` as canonical source of truth

**Section 4 — API Keys**

- Display masked key: `maptelli_sk_***...***`
- Copy button: `navigator.clipboard.writeText(fullKey)` with toast confirmation
- "Regenerate Key" button: confirmation Dialog before calling `POST /api/v1/users/api-key/regenerate` (stub to return random key)

**Section 5 — Notifications** (presentational)

- Switch for browser push notifications. On enable: `Notification.requestPermission()`. Show current permission status.

### Available shadcn Components

Already in `frontend/components/ui/`: `Card`, `Button`, `Input`, `Separator`, `Switch`, `Select`, `Label`, `Dialog`, `Tabs`, `Skeleton`, `Badge`, `Avatar`. Also `Textarea`, `Progress`, `dropdown-menu` available as untracked files.

### Acceptance Criteria

- Page renders all five sections with no console errors
- Profile form pre-populated from `GET /api/v1/users/me`, submits successfully, shows toast
- Email preference toggles call PATCH and persist on page reload
- Daily/weekly time selectors only visible when parent digest Switch is on
- "Unsubscribe from all emails" requires confirmation
- API key copy writes to clipboard and shows toast
- Skeleton shown for all data-dependent sections while loading
- `npm run build` passes with no TypeScript errors
- No hardcoded user data — profile fields come from API

---

## Section 5: Analytics Dashboard — 5 Recharts Charts from PostGIS Aggregation

### Purpose

Replace the analytics page placeholder with five live recharts charts backed by real SQL aggregations. `recharts` 3.3.0 is already installed in `frontend/package.json`.

### Files to Read First

- `frontend/app/(dashboard)/analytics/page.tsx` — 60-line stub with hardcoded stat cards
- `backend/app/api/v1/analytics.py` — one route `GET /analytics/dashboard` with scalar aggregations only
- `backend/app/models/property.py` — RoofIQ/SolarFit relationship columns
- `backend/app/models/saved_search.py` — `SearchAlert` columns (`email_opened`, `email_clicked`)
- `backend/app/models/google_ads.py` — `CustomerMatchAudience` columns
- `frontend/lib/hooks/use-saved-searches.ts` — React Query hook pattern to replicate
- `frontend/app/globals.css` — CSS variable values for chart color matching

### Backend — New Analytics Endpoints

All added to existing `backend/app/api/v1/analytics.py` router.

**`GET /analytics/property-trend`**

- Query params: `period` (enum: `week` | `month`, default `month`), `lookback` (int, default 12)
- SQL: `func.date_trunc(period, Property.created_at)` with `GROUP BY`
- Response: `{ data: [{ period: "2025-01", count: 142 }, ...], period: str }`

**`GET /analytics/alert-delivery`**

- Aggregate `SearchAlert` rows for authenticated user (join through `SavedSearch.user_id`)
- Response: `{ sent: int, opened: int, clicked: int }` for last 30 days

**`GET /analytics/audience-history`**

- Time-series of `CustomerMatchAudience.total_contacts` grouped by week
- Join to `GoogleAdsAccount.user_id == user_id`
- Response: `[{ week: "2025-W10", total_contacts: 4200 }, ...]`

**`GET /analytics/product-coverage`**

- Count properties with non-null analysis data
- Check actual column names from ORM — FK relationship may be on separate `RoofIQAnalysis` model rows, not inline on `Property`
- Response: `{ roofiq: int, solarfit: int, drivewaypro: int, permitscope: int, total: int }`

### Frontend — API and Hooks

Create `frontend/lib/api/analytics.ts` with typed fetch functions for each endpoint using the Axios client.

Create `frontend/lib/hooks/use-analytics.ts` with React Query hooks: `staleTime: 5 * 60 * 1000`.

### Frontend — Page Rewrite

Rewrite `frontend/app/(dashboard)/analytics/page.tsx`:

- Import recharts: `LineChart`, `Line`, `BarChart`, `Bar`, `PieChart`, `Pie`, `Cell`, `AreaChart`, `Area`, `XAxis`, `YAxis`, `CartesianGrid`, `Tooltip`, `Legend`, `ResponsiveContainer`
- Keep three existing stat cards at top — replace hardcoded values with live data from `useQuery(['analytics-dashboard'])`
- Period toggle (Week/Month) using shadcn Tabs above trend chart
- Layout: two-column grid on `lg`, single column on `md` and below

**Chart 1 — Property Count Trend**: `LineChart` in `ResponsiveContainer height={300}`. X=period label, Y=count. Line stroke uses green primary `hsl(142.1 76.2% 36.3%)`.

**Chart 2 — Alert Delivery**: `PieChart` with three `Cell` fills: sent=slate, opened=green, clicked=emerald. Include `Legend`.

**Chart 3 — Audience Size History**: `AreaChart` with gradient fill using `defs` + `linearGradient` pattern from recharts docs.

**Chart 4 — AI Product Coverage**: `BarChart` with four bars (RoofIQ, SolarFit, DrivewayPro, PermitScope). Y axis shows percentage of total (`count / total * 100`).

**Chart 5 — Territory Summary**: shadcn Table (not a chart) showing territory name, property count, last calculated date. Data from existing `territories` field in dashboard response.

Show `Skeleton` placeholders while any query is loading — match pattern in `frontend/app/(dashboard)/searches/page.tsx`.

### Acceptance Criteria

- `GET /api/v1/analytics/property-trend?period=month` returns non-empty `data` array — no 500
- `GET /api/v1/analytics/alert-delivery` returns `{ sent, opened, clicked }` integers
- `GET /api/v1/analytics/audience-history` returns time-series array
- `GET /api/v1/analytics/product-coverage` returns `{ roofiq, solarfit, drivewaypro, permitscope, total }`
- Analytics page renders all five charts with no console errors
- Skeleton placeholders visible while loading
- Period toggle re-fetches property trend chart
- `npm run build` passes with no TypeScript errors
- No hardcoded data — all chart values from API

---

## Section 6: AI Search Bar — Anthropic Structured Output to Zustand Map Store

### Purpose

Wire the AI natural language search bar to Anthropic claude-sonnet-4-6 via a Next.js API route. User types a natural language query, it gets parsed into typed `PropertyFilters`, and results are written to the Zustand map store for immediate map re-filtering.

### Files to Read First

- `frontend/components/search/ai-search-bar.tsx` — current component with local regex `parseQuery` and fake 500ms timeout
- `frontend/types/property.ts` — complete `PropertyFilters` shape (lines 98-137)
- `frontend/lib/stores/map-store.ts` — `setFilters` action and store shape
- `frontend/components/territory/territory-draw-controls.tsx` — `useToast` import pattern
- `frontend/lib/api/client.ts` — Axios client setup (for reference; AI route uses native fetch)

### Dependencies

From `frontend/`:

```bash
npm install @anthropic-ai/sdk ai zod
```

Confirm `ANTHROPIC_API_KEY` is in `.env.local` (never hardcode it). Document in `.env.local.example` if that file exists.

### Next.js API Route

Create `frontend/app/api/search/route.ts`:

- Accept `POST` with body `{ query: string }`
- Import `Anthropic` from `@anthropic-ai/sdk`
- Define Zod schema `PropertyFiltersSchema` mirroring `PropertyFilters` from `frontend/types/property.ts`:
  - All fields optional
  - `z.enum` for `property_type`, `roof_condition` array, `driveway_condition` array, `sort_by`, `sort_order`
  - `z.number()` for numeric bounds
- Call `anthropic.messages.create` with `model: 'claude-sonnet-4-6'`:
  - System prompt describes PropertyFilters shape and instructs model to return only valid JSON matching the schema
  - User message is the raw query string
- Parse model text response with `PropertyFiltersSchema.safeParse(JSON.parse(...))`
- On parse success: return `{ filters, confidence: 'high' }` status 200
- On parse failure: log error, return `{ filters: {}, confidence: 'low', error: 'parse_failed' }` status 200 (not 4xx)
- On network/API error: return `{ filters: {}, confidence: 'low', error: 'api_error' }` status 200

### Update ai-search-bar.tsx

- Remove local `parseQuery` function and `setTimeout` mock entirely
- In `handleSubmit`:
  ```ts
  const res = await fetch('/api/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query })
  });
  const data = await res.json();
  useMapStore.getState().setFilters(data.filters);
  ```
- If `data.confidence === 'low'` or `data.error` present: show error toast "Could not parse your search — try being more specific"
- Always call `onSearch?.(query, data.filters)` to honor existing prop contract
- Keep `isLoading` state; set false in `finally` block

### Streaming Variant (Vercel AI SDK v6 — Recommended for UX)

For better perceived performance, replace the non-streaming path with Vercel AI SDK v6 streaming:

#### Install Dependencies

```bash
npm install ai @ai-sdk/anthropic zod
```

#### Streaming API Route

```typescript
// frontend/app/api/ai-search/route.ts
import { streamText } from 'ai'
import { anthropic } from '@ai-sdk/anthropic'
import { PropertyFiltersSchema } from '@/types/property'
import { z } from 'zod'

export async function POST(req: Request) {
  const { query } = await req.json()

  const result = await streamText({
    model: anthropic('claude-sonnet-4-6-20250514'),
    system: `You are a property search assistant. Parse natural language into structured filters.
    Return ONLY valid JSON matching this schema exactly:
    {
      city?: string,
      state?: string,
      zip?: string,
      property_type?: "residential" | "commercial" | "land" | "multi-family",
      roof_condition?: string[],
      driveway_condition?: string[],
      solar_score_min?: number,
      solar_score_max?: number,
      min_price?: number,
      max_price?: number,
      sort_by?: "price" | "created_at" | "solar_score" | "roof_age",
      sort_order?: "asc" | "desc"
    }
    Respond ONLY with JSON. No markdown, no explanation.`,
    prompt: query,
    temperature: 0.1,  // Low temp for structured output
    maxTokens: 500,
  })

  return result.toDataStreamResponse()
}
```

#### Streaming UI Component

```typescript
// frontend/components/search/ai-search-bar.tsx
import { useCompletion } from 'ai/react'
import { useMapStore } from '@/lib/stores/map-store'
import { useToast } from '@/hooks/use-toast'

export function AISearchBar() {
  const { toast } = useToast()
  const setFilters = useMapStore(s => s.setFilters)

  const { completion, input, handleInputChange, submit, isLoading } = useCompletion({
    api: '/api/ai-search',
    onFinish: async ({ completion }) => {
      // Parse the streamed completion as JSON
      try {
        const filters = JSON.parse(completion)
        const parsed = PropertyFiltersSchema.safeParse(filters)
        if (parsed.success) {
          setFilters(parsed.data)
          toast({ title: 'Search updated', description: 'Map filters applied' })
        } else {
          toast({ title: 'Parse failed', variant: 'destructive' })
        }
      } catch {
        toast({ title: 'Invalid response', variant: 'destructive' })
      }
    },
    onError: () => {
      toast({ title: 'AI search failed', variant: 'destructive' })
    }
  })

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit() }}>
      <input
        value={input}
        onChange={handleInputChange}
        placeholder="Search properties naturally..."
        disabled={isLoading}
      />
      {isLoading && (
        <span className="text-muted animate-pulse">{completion}</span>
      )}
    </form>
  )
}
```

#### Key Benefits of Streaming

| Aspect | Non-Streaming | Streaming (AI SDK) |
|--------|--------------|-------------------|
| Perceived latency | Full response after 1-2s | Token-by-token, starts in ~200ms |
| UX signal | Spinner | "Thinking..." with live text |
| Error handling | Final error only | Can detect parse errors mid-stream |
| Token efficiency | Full prompt each request | Same |

#### Fallback Strategy

```typescript
// If AI SDK streaming fails, fall back to non-streaming
async function handleSubmit(e: FormEvent) {
  e.preventDefault()
  try {
    submit()  // AI SDK streaming
  } catch {
    // Fallback to direct fetch
    const res = await fetch('/api/search', {
      method: 'POST',
      body: JSON.stringify({ query: input })
    })
    const data = await res.json()
    useMapStore.getState().setFilters(data.filters)
  }
}
```

### Acceptance Criteria

- `POST /api/search` with `{ query: "solar homes in Atlanta" }` returns `{ filters: { solar_score_min: number, city: "Atlanta" }, confidence: "high" }` — no 500
- Search bar calls API route (verify in Network tab — no fake timeout)
- Successful parse calls `useMapStore.getState().setFilters(...)` — confirm via Zustand devtools
- Garbage query returns `{ filters: {}, confidence: "low" }` and component shows error toast
- `ANTHROPIC_API_KEY` read from environment, never hardcoded
- `npm run build` passes with no TypeScript errors
- Existing `onSearch` prop callback still invoked after every submission

---

## Rollback Guidance

If a section causes TypeScript errors or component regressions:

```bash
# Check what changed
git diff frontend/

# Revert a specific component to the last commit
git checkout HEAD -- frontend/components/map/property-info-panel.tsx
```

For React Query hook additions: removing a hook that was already used in a component will cause a compile error. Remove the component usage first, then remove the hook.

For the AI search bar (`/api/search` route): if the Anthropic API key is not configured, the route will return `{ filters: {}, confidence: "low" }` — the UI degrades gracefully. No rollback needed; just add the key.
