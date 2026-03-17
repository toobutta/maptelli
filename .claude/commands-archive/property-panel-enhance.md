---
name: property-panel-enhance
description: Enhance the property info panel with tabbed AI product data, React Query hooks, loading skeletons, and analysis triggers
---

# Property Panel Enhance

## Purpose
Transforms `property-info-panel.tsx` from a basic property info display into a full AI product dashboard. Adds tabs for RoofIQ, SolarFit, DrivewayPro, PermitScope, and StormShield; wires React Query hooks for each analysis endpoint; renders loading skeletons, score displays, condition badges, and cost ranges; and exposes a "Run Analysis" CTA when no data exists for a product.

## Trigger Conditions
- User asks to show AI product data inside the property panel
- A new AI analysis tab needs to be added to the panel
- The panel is missing loading states or shows raw data without formatting
- "Run Analysis" button needs to be added for a product
- Score or condition display needs redesigning (circular progress, badge colors)

## Step-by-Step Execution

### 1. Read current panel implementation and types
Read `frontend/components/map/property-info-panel.tsx` to understand the current markup, props, and any existing data fetching. Read `frontend/types/property.ts` for `Property`, `RoofIQAnalysis`, and `SolarFitAnalysis` shapes. Read `frontend/lib/hooks/use-properties.ts` for existing hook patterns to match the convention.

### 2. Read shadcn Tabs and Skeleton components
Read `frontend/components/ui/tabs.tsx` and `frontend/components/ui/skeleton.tsx` to confirm the component APIs before composing the tab layout.

### 3. Create React Query hooks for analysis endpoints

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

### 4. Build the AnalysisSkeleton component
Create a reusable skeleton loader used in every tab while data is fetching:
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

### 5. Build the RunAnalysisCTA component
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

### 6. Build the RoofIQ tab content

Condition badge colors map to the same enum values used by the map layer:
- excellent → `bg-green-100 text-green-800`
- good → `bg-yellow-100 text-yellow-800`
- fair → `bg-orange-100 text-orange-800`
- poor → `bg-red-100 text-red-800`

Cost ranges are formatted using `Intl.NumberFormat`:
```ts
function formatCostRange(low: number, high: number) {
  const fmt = (n: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD',
      maximumFractionDigits: 0 }).format(n);
  return `${fmt(low)} – ${fmt(high)}`;
}
```

Tab content:
```tsx
function RoofIQTab({ propertyId }: { propertyId: string }) {
  const { data, isLoading, isError } = useRoofIQAnalysis(propertyId);

  if (isLoading) return <AnalysisSkeleton />;
  if (isError || !data) return <RunAnalysisCTA product="roofiq" propertyId={propertyId} label="RoofIQ" />;

  const conditionClass = {
    excellent: 'bg-green-100 text-green-800',
    good: 'bg-yellow-100 text-yellow-800',
    fair: 'bg-orange-100 text-orange-800',
    poor: 'bg-red-100 text-red-800'
  }[data.condition] ?? 'bg-gray-100 text-gray-800';

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Condition</span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${conditionClass}`}>
          {data.condition}
        </span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Age</span>
        <span className="text-sm text-muted-foreground">{data.estimated_age_years} yrs</span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Repair Cost</span>
        <span className="text-sm text-muted-foreground">
          {formatCostRange(data.repair_cost_low, data.repair_cost_high)}
        </span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Replacement Cost</span>
        <span className="text-sm text-muted-foreground">
          {formatCostRange(data.replacement_cost_low, data.replacement_cost_high)}
        </span>
      </div>
    </div>
  );
}
```

### 7. Build the SolarFit tab content — circular progress for score

Use a simple SVG ring to display the 0–100 score without adding a heavy chart library:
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

### 8. Assemble the full panel with Tabs

Replace the `property-info-panel.tsx` body with the tabbed layout. Keep the existing property header (address, price, type) above the tabs — only the detail area changes:

```tsx
<Tabs defaultValue="overview" className="w-full">
  <TabsList className="grid w-full grid-cols-5 text-xs">
    <TabsTrigger value="overview">Info</TabsTrigger>
    <TabsTrigger value="roofiq">RoofIQ</TabsTrigger>
    <TabsTrigger value="solarfit">Solar</TabsTrigger>
    <TabsTrigger value="driveway">Drive</TabsTrigger>
    <TabsTrigger value="permits">Permits</TabsTrigger>
  </TabsList>

  <TabsContent value="overview">
    {/* existing overview content */}
  </TabsContent>

  <TabsContent value="roofiq">
    <RoofIQTab propertyId={property.id} />
  </TabsContent>

  <TabsContent value="solarfit">
    <SolarFitTab propertyId={property.id} />
  </TabsContent>

  <TabsContent value="driveway">
    <DrivewayProTab propertyId={property.id} />
  </TabsContent>

  <TabsContent value="permits">
    <PermitScopeTab propertyId={property.id} />
  </TabsContent>
</Tabs>
```

### 9. Verify in dev
Run `npm run dev` from `frontend/`. Open a property on the map, click it to open the panel, and cycle through all tabs. Confirm skeletons appear before data loads, "Run Analysis" shows for missing data, and the RoofIQ badge and SolarFit ring render correctly.

## Files Involved

**READ**
- `frontend/components/map/property-info-panel.tsx`
- `frontend/components/ui/tabs.tsx`
- `frontend/components/ui/skeleton.tsx`
- `frontend/components/ui/badge.tsx`
- `frontend/components/ui/button.tsx`
- `frontend/lib/hooks/use-properties.ts`
- `frontend/types/property.ts`
- `frontend/lib/api/client.ts`

**MODIFY**
- `frontend/components/map/property-info-panel.tsx` — add tabbed layout, sub-components
- `frontend/lib/hooks/use-properties.ts` — add `useRoofIQAnalysis`, `useSolarFitAnalysis`, `useRunAnalysis`

**CREATE (if hook file is too long)**
- `frontend/lib/hooks/use-analysis.ts` — dedicated analysis query hooks

## Expected Output
- Property panel renders a 5-tab layout (Info, RoofIQ, Solar, Drive, Permits)
- Each tab shows a skeleton while data loads, then the formatted data or the "Run Analysis" CTA
- RoofIQ condition badge colors match the map marker colors exactly
- SolarFit score shows as a filled SVG ring with the numeric score centered
- Cost ranges are formatted as `$12,000 – $18,000` (USD, no cents)
- "Run Analysis" button triggers the correct backend endpoint and invalidates the query cache on success
- No TypeScript errors; no React Query warnings in the browser console

## Common Issues & Fixes

**useQuery returns isError=true immediately**
The backend returns 404 when no analysis exists. Configure `retry: 1` and treat 404 as "no data" rather than a real error: check `error?.response?.status === 404` and render `RunAnalysisCTA` instead of an error message.

**Tabs component not found**
Confirm `frontend/components/ui/tabs.tsx` exists — it is a shadcn component that must be added via `npx shadcn@latest add tabs` if missing. Check `components.json` for the configured output path.

**ScoreRing text renders at wrong angle**
The SVG `rotate(-90deg)` on the container starts the ring at the top (12 o'clock). The inner `<text>` element needs a counter-rotation `rotate(90deg)` applied as an inline style with `transformOrigin: '36px 36px'` to keep it upright.

**staleTime mismatch with backend cache TTL**
React Query `staleTime` for analysis data must be `30 * 60 * 1000` (30 min) to match the backend 30min Redis TTL. Using a shorter staleTime causes redundant API calls that will return the same cached backend response anyway.

**"Run Analysis" mutation has no endpoint**
If the backend does not yet expose `POST /api/v1/properties/{id}/analyze/{product}`, stub it as a no-op returning 202 Accepted and log a TODO. Do not block the UI build on the backend endpoint being ready.
