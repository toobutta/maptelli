---
name: analytics-dashboard-build
description: Replace the analytics page placeholder with live recharts charts backed by real PostGIS/SQL aggregations
---

# Analytics Dashboard Build

## What This Builds

A fully rendered analytics dashboard with five recharts charts — property count trend (LineChart), alert delivery funnel (PieChart), Google Ads audience size history (AreaChart), AI product analysis coverage (BarChart), and a territory summary table. The backend analytics endpoint is extended with four new sub-routes that run real SQL aggregations against the existing models. The frontend page replaces its placeholder `<div>` with a responsive two-column recharts layout using shadcn Card components.

## Current State

- `frontend/app/(dashboard)/analytics/page.tsx` — 60-line stub. Three hardcoded stat cards, one Card with "Chart component will be added in Week 15-16" placeholder text. No data fetching.
- `backend/app/api/v1/analytics.py` — one route `GET /analytics/dashboard` with scalar aggregations. No time-series data. No per-product coverage counts. No audience sync history.
- `recharts` 3.3.0 is installed in `frontend/package.json` — confirmed by checking the package file.
- Backend models available: `Property`, `SavedSearch`, `SearchAlert`, `GoogleAdsAccount`, `CustomerMatchAudience`, `Territory`. All imported at the top of `analytics.py`.

## Implementation Steps

### Backend

1. **Read `backend/app/api/v1/analytics.py` and `backend/app/models/`** before writing any SQL — confirm exact column names on `SearchAlert` (`sent_at`, `email_opened`, `email_clicked`) and `CustomerMatchAudience` (`total_contacts`, `created_at`).

2. **Add `GET /analytics/property-trend`** to `backend/app/api/v1/analytics.py`.
   - Accept query params: `period` (enum: `week` | `month`, default `month`), `lookback` (int, default 12).
   - Use `func.date_trunc(period, Property.created_at)` with `GROUP BY` to return `[{ period: "2025-01", count: 142 }, ...]`.
   - Return as `{ data: list[dict], period: str }`.

3. **Add `GET /analytics/alert-delivery`** — aggregate `SearchAlert` rows for the authenticated user (join through `SavedSearch.user_id`).
   - Return `{ sent: int, opened: int, clicked: int }` for last 30 days.

4. **Add `GET /analytics/audience-history`** — time-series of `CustomerMatchAudience.total_contacts` grouped by week.
   - Join to `GoogleAdsAccount.user_id == user_id`.
   - Return `[{ week: "2025-W10", total_contacts: 4200 }, ...]`.

5. **Add `GET /analytics/product-coverage`** — count properties that have non-null analysis data.
   - Use `func.count` with `.where(Property.roofiq != None)` pattern (check actual column names from the ORM model first — the foreign key relationship may be on separate `RoofIQAnalysis` model rows, not inline columns on `Property`).
   - Return `{ roofiq: int, solarfit: int, drivewaypro: int, permitscope: int, total: int }`.

6. Register all new routes in the existing router — they share the same `router = APIRouter(prefix="/analytics")` object, so just add `@router.get(...)` decorators in the same file.

### Frontend

7. **Create `frontend/lib/api/analytics.ts`** with typed fetch functions for each new endpoint, using the existing Axios client from `frontend/lib/api/client.ts`.

8. **Create `frontend/lib/hooks/use-analytics.ts`** with React Query hooks following the same pattern as `frontend/lib/hooks/use-saved-searches.ts` — `useQuery` with `staleTime: 5 * 60 * 1000`.

9. **Rewrite `frontend/app/(dashboard)/analytics/page.tsx`**.
   - Import recharts components: `LineChart`, `Line`, `BarChart`, `Bar`, `PieChart`, `Pie`, `Cell`, `AreaChart`, `Area`, `XAxis`, `YAxis`, `CartesianGrid`, `Tooltip`, `Legend`, `ResponsiveContainer` from `recharts`.
   - Keep the three existing stat cards at the top — replace hardcoded values with live data from `useQuery(['analytics-dashboard'])` calling the existing `GET /analytics/dashboard`.
   - Add a period toggle (Week / Month) using shadcn Tabs above the trend chart.
   - Chart layout: two-column grid on `lg`, single column on `md` and below.
   - Chart 1 — Property Count Trend: `LineChart` inside a `ResponsiveContainer height={300}`. X axis = period label, Y axis = count. Use the green primary color (`hsl(142.1 76.2% 36.3%)` from `globals.css`) for the line stroke.
   - Chart 2 — Alert Delivery: `PieChart` with three `Cell` fills: sent=slate, opened=green, clicked=emerald. Include a `Legend`.
   - Chart 3 — Audience Size History: `AreaChart` with a gradient fill. Use `defs` + `linearGradient` pattern standard in recharts docs.
   - Chart 4 — AI Product Coverage: `BarChart` with four bars (RoofIQ, SolarFit, DrivewayPro, PermitScope). Show percentage of total on Y axis (divide each count by `total * 100`).
   - Chart 5 — Territory summary: a simple shadcn Table (not a chart) showing territory name, property count, last calculated date. Data from the existing `territories` field in the dashboard response.
   - Show `Skeleton` placeholders while any query is loading — match the skeleton pattern in `frontend/app/(dashboard)/searches/page.tsx`.

## Key Files to Read First

- `frontend/app/(dashboard)/analytics/page.tsx` — stub to replace
- `backend/app/api/v1/analytics.py` — existing router and query patterns
- `backend/app/models/property.py` — confirm RoofIQ/SolarFit relationship columns
- `backend/app/models/saved_search.py` — `SearchAlert` columns (`email_opened`, `email_clicked`)
- `backend/app/models/google_ads.py` — `CustomerMatchAudience` columns
- `frontend/lib/hooks/use-saved-searches.ts` — React Query hook pattern to replicate
- `frontend/app/globals.css` — CSS variable values for chart color matching

## Acceptance Criteria

- [ ] `GET /api/v1/analytics/property-trend?period=month` returns a non-empty `data` array with `period` and `count` fields — no 500
- [ ] `GET /api/v1/analytics/alert-delivery` returns `{ sent, opened, clicked }` integers
- [ ] `GET /api/v1/analytics/audience-history` returns time-series array
- [ ] `GET /api/v1/analytics/product-coverage` returns `{ roofiq, solarfit, drivewaypro, permitscope, total }`
- [ ] Analytics page renders all five charts with no console errors
- [ ] While data is loading, Skeleton placeholders are visible (not blank space)
- [ ] Period toggle (Week/Month) re-fetches the property trend chart
- [ ] `npm run build` passes in `frontend/` with no TypeScript errors
- [ ] No hardcoded data — all chart values come from API responses
