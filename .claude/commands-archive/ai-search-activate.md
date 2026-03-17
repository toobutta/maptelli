---
name: ai-search-activate
description: Wire the AI natural language search bar to Anthropic claude-sonnet-4-6 and connect results to the Zustand map store
---

# AI Search Activate

## What This Builds

A fully connected AI search pipeline: the user types "3-bed homes under $400k with good solar potential near Denver", the component POSTs to a Next.js API route, Anthropic parses the query into a typed `PropertyFilters` object via structured output, and the result is written into the Zustand map store so the map re-filters immediately. Parse failures show an error toast and fall back to empty filters so the UI never breaks.

## Current State

- `frontend/components/search/ai-search-bar.tsx` — component exists and renders correctly. `parseQuery` is a local regex function with no AI. There is no API route call; everything is client-side with a fake 500ms timeout.
- No `frontend/app/api/search/` directory or route file exists.
- `@anthropic-ai/sdk` is not yet installed in `frontend/package.json` (verify before assuming).
- Zustand `setFilters` action exists at `frontend/lib/stores/map-store.ts` line 82.
- `PropertyFilters` is fully typed at `frontend/types/property.ts` lines 98-137.

## Implementation Steps

1. **Check and install dependencies** — from `frontend/`:
   ```
   npm install @anthropic-ai/sdk ai zod
   ```
   Confirm `ANTHROPIC_API_KEY` is in `.env.local` (never hardcode it).

2. **Create the API route** at `frontend/app/api/search/route.ts`.
   - Accept `POST` with body `{ query: string }`.
   - Import `Anthropic` from `@anthropic-ai/sdk`.
   - Define a Zod schema `PropertyFiltersSchema` that mirrors `PropertyFilters` from `frontend/types/property.ts`. All fields optional. Use `z.enum` for `property_type`, `roof_condition` array, `driveway_condition` array, `sort_by`, `sort_order`. Use `z.number()` for numeric bounds.
   - Call `anthropic.messages.create` with `model: 'claude-sonnet-4-6'`. System prompt should describe the PropertyFilters shape and instruct the model to return only valid JSON matching the schema. User message is the raw query string.
   - Parse the model's text response with `PropertyFiltersSchema.safeParse(JSON.parse(...))`.
   - On parse success: return `{ filters, confidence: 'high' }` with status 200.
   - On parse failure: log the error, return `{ filters: {}, confidence: 'low', error: 'parse_failed' }` with status 200 (not 4xx — the client should still receive a usable response).
   - Wrap the Anthropic call in try/catch; on network/API error return `{ filters: {}, confidence: 'low', error: 'api_error' }` with status 200.

3. **Update `frontend/components/search/ai-search-bar.tsx`**.
   - Remove the local `parseQuery` function and the `setTimeout` mock entirely.
   - In `handleSubmit`, call `fetch('/api/search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query }) })`.
   - On response: call `useMapStore.getState().setFilters(data.filters)` to push filters into the store.
   - If `data.confidence === 'low'` or `data.error` is present, show an error toast: "Could not parse your search — try being more specific." Use the `useToast` hook (already used elsewhere in the codebase: see `frontend/components/territory/territory-draw-controls.tsx` for the import pattern).
   - Always call `onSearch?.(query, data.filters)` so the existing prop contract is honored.
   - Keep `isLoading` state; set it false in a `finally` block.

4. **Streaming variant (optional enhancement)** — if streaming UX is desired, replace the `fetch` call with Vercel AI SDK `useCompletion` or `streamText`. This is secondary; get the non-streaming path working first.

5. **Environment variable** — ensure `ANTHROPIC_API_KEY` is documented in `frontend/.env.local.example` if that file exists, or note it in the README.

## Key Files to Read First

- `frontend/components/search/ai-search-bar.tsx` — current component code
- `frontend/types/property.ts` — complete `PropertyFilters` shape (lines 98-137)
- `frontend/lib/stores/map-store.ts` — `setFilters` action and store shape
- `frontend/components/territory/territory-draw-controls.tsx` — `useToast` import pattern used across the codebase
- `frontend/lib/api/client.ts` — Axios client setup (for reference; the AI route uses native fetch)

## Acceptance Criteria

- [ ] `POST /api/search` with `{ query: "solar homes in Atlanta" }` returns `{ filters: { solar_score_min: number, city: "Atlanta" }, confidence: "high" }` — no 500 errors
- [ ] Submitting a query from the search bar calls the API route (verify in Network tab — no 500ms fake timeout)
- [ ] Successful parse calls `useMapStore.getState().setFilters(...)` — confirmed by checking the Zustand devtools store value after submission
- [ ] A garbage query (e.g., "asdfjkl;") returns `{ filters: {}, confidence: "low" }` and the component shows an error toast
- [ ] `ANTHROPIC_API_KEY` is read from environment, never hardcoded
- [ ] No TypeScript errors: `npm run build` passes in `frontend/`
- [ ] The existing `onSearch` prop callback is still invoked after every submission
