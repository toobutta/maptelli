---
name: google-ads-complete
description: Complete Google Ads OAuth edge cases, audience sync flow, auto-sync toggle, and the audience builder filter-to-preview pipeline
---

# Google Ads Complete

## What This Builds

Three concrete completions: (1) `google-ads-connect.tsx` handles token expiry, revoked access, and scope change errors with specific UI states and recovery paths; (2) the audience sync flow in `audience-dialog.tsx` triggers a Celery sync task, shows live polling status (pending → syncing → synced/error), and displays `match_rate`; (3) `audience-builder.tsx` is upgraded from a stub to a real filter builder with a live property count preview and a wire-up to `POST /api/v1/google-ads/audiences/` that creates the audience and triggers initial sync.

## Current State

- `frontend/components/google-ads/google-ads-connect.tsx` — handles the happy path (OAuth redirect, customer ID entry). Does not handle: `status === 'error'` account display, token expiry (`token_expires_at` in the past), 401 responses from the Google Ads service, scope change prompts.
- `frontend/components/google-ads/audience-dialog.tsx` — read this file before starting; likely shows audience details but sync is triggered via a button with no status polling.
- `frontend/components/audience/audience-builder.tsx` — two-step dialog but property count is hardcoded as 523, export format selector is non-functional, and `onComplete` passes a fake count rather than calling the API.
- `frontend/lib/hooks/use-google-ads.ts` — read this file before starting; it contains the mutation hooks available.
- `frontend/types/google-ads.ts` — read this file before starting; confirms `GoogleAdsAccount.status` values and `CustomerMatchAudience` fields.
- `backend/app/api/v1/google_ads.py` — read before starting; contains OAuth routes and audience sync endpoints.

## Implementation Steps

### google-ads-connect.tsx — Error Handling

1. **Read `frontend/types/google-ads.ts`** to confirm `GoogleAdsAccount.status` values and available fields (`token_expires_at`, `status`, `error_message`).

2. **Add account status display** — currently the component only checks `pendingAccount`. Add handling for each status:
   - `status === 'connected'`: show a green "Connected" banner with the customer ID and a "Disconnect" button (calls `DELETE /api/v1/google-ads/accounts/{id}` — add this hook if missing).
   - `status === 'error'`: show a red banner with `account.error_message`. Include a "Reconnect" button that re-initiates OAuth.
   - `status === 'disconnected'`: show a grey banner with a "Reconnect" button.

3. **Token expiry detection** — after loading accounts, check if any connected account has `token_expires_at < Date.now()`. If so, show an amber warning: "Your Google Ads token has expired. Please reconnect to continue syncing audiences." with a "Reconnect" button that triggers the OAuth flow for that specific account.

4. **Handle 401 from audience operations** — in `useGoogleAdsAccounts` (or wherever account data is fetched), if the query returns a 401 or the account status becomes `'error'` after a sync attempt, surface a toast: "Google Ads authorization was revoked. Please reconnect your account." This is a reactive display — no polling is needed; it surfaces on the next data fetch.

5. **Scope change prompt** — if the backend returns an error code indicating insufficient scopes (map this to a specific error string in `account.error_message`, e.g. "insufficient_scope"), show a dedicated message: "Your Google Ads permissions need to be updated." with a "Grant Permissions" button that re-initiates OAuth.

### audience-dialog.tsx — Sync Flow and Status Polling

6. **Read `frontend/components/google-ads/audience-dialog.tsx`** to understand its current structure.

7. **Read `frontend/lib/hooks/use-google-ads.ts`** to identify available sync mutation hooks.

8. **Add sync trigger and status polling**:
   - "Sync Now" button calls `POST /api/v1/google-ads/audiences/{id}/sync` via a mutation hook.
   - After triggering sync, start polling `GET /api/v1/google-ads/audiences/{id}` every 3 seconds using `refetchInterval: syncInProgress ? 3000 : false` in `useQuery`. Stop polling when `status` is `'synced'` or `'error'`.
   - Show sync status as a progress indicator: `pending` → amber badge "Queued", `syncing` → blue badge with spinner "Syncing...", `synced` → green badge "Synced", `error` → red badge "Sync Failed".
   - Display `matched_count`, `uploaded_count`, and `match_rate` (as a percentage) once `status === 'synced'`.
   - If `status === 'error'`, show `audience.error_message` with a "Retry" button.

9. **Auto-sync toggle** — add a Switch labeled "Auto-sync" that calls `PATCH /api/v1/google-ads/audiences/{id}` with `{ auto_sync_enabled: true, sync_frequency_hours: N }`. Add a Select for frequency: 1h / 6h / 12h / 24h. Only show the frequency Select when auto-sync is on.

### audience-builder.tsx — Real Filter Pipeline

10. **Replace hardcoded count** — on step 1, whenever `filters` state changes (use `useEffect` with `filters` as dependency), debounce by 500ms then call `POST /api/v1/properties/search` with `{ ...filters, limit: 0 }` (a count-only query — confirm the backend returns `total` even when `limit: 0`). Show the live count in the preview. Show a Spinner while fetching.

11. **Wire export to real API** — on step 2, replace the `onComplete` call with:
    - If export format is "Google Ads Customer Match": call `POST /api/v1/google-ads/audiences/` with `{ name: audienceName, property_filters: filters, google_ads_account_id: connectedAccountId }` via the mutation hook.
    - On success: show a toast "Audience created — syncing to Google Ads..." and trigger the sync endpoint immediately.
    - On failure: show an error toast with the server error message.

12. **Account selector** — at the top of step 2, if multiple Google Ads accounts exist, show a Select for which account to export to. Use `useGoogleAdsAccounts()` to load the list.

## Key Files to Read First

- `frontend/components/google-ads/google-ads-connect.tsx` — current OAuth connect flow
- `frontend/components/google-ads/audience-dialog.tsx` — current audience detail dialog
- `frontend/components/audience/audience-builder.tsx` — current multi-step builder
- `frontend/lib/hooks/use-google-ads.ts` — available React Query hooks (read all)
- `frontend/types/google-ads.ts` — `GoogleAdsAccount`, `CustomerMatchAudience` type shapes
- `backend/app/api/v1/google_ads.py` — available endpoints, request/response shapes
- `backend/app/services/google_ads_service.py` — how token expiry and OAuth errors surface

## Acceptance Criteria

- [ ] A connected account with expired `token_expires_at` shows an amber "Token expired — reconnect" warning
- [ ] An account with `status === 'error'` shows the error message and a "Reconnect" button
- [ ] Triggering audience sync shows a "Queued" badge immediately, then updates to "Syncing..." when the Celery task picks it up
- [ ] Sync status polling stops automatically when status reaches `'synced'` or `'error'`
- [ ] `match_rate` is displayed as a percentage on the synced audience card
- [ ] Auto-sync Toggle saves correctly; toggling it off removes the frequency selector from view
- [ ] Audience builder step 1: changing any filter triggers a debounced property count update (no stale "523" hardcode)
- [ ] Audience builder step 2: clicking "Create Audience" calls the real API and closes the dialog on success
- [ ] `npm run build` passes with no TypeScript errors
