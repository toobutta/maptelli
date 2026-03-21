---
name: google-ads
description: Google Ads OAuth integration, audience sync, and email alert system — includes unsubscribe_token fix, SendGrid webhooks, and alert history
allowed-tools: Read, Write, Edit, Bash, Glob, Grep, WebSearch, WebFetch
model: inherit
---

# Google Ads Integration & Alert System

This skill covers four areas: (1) Google Ads OAuth flow with error handling, (2) Customer Match audience sync with Celery, (3) the email alert pipeline including the `unsubscribe_token` bug fix and SendGrid webhooks, and (4) all frontend UI for account management, audience building, and alert history.

## Scope

$ARGUMENTS

If a section name is provided (e.g., `/google-ads oauth`), execute only that section. Valid scopes: `oauth`, `sync`, `alerts`, `frontend`. If no scope is given, read the user's request and execute the relevant section(s).

## Prerequisite Check

Before starting, verify the auth dependency exists (required for `get_current_user_id`):

```bash
ls backend/app/api/v1/deps.py
```

If the file does not exist, run the `/auth` skill first to implement JWT auth and create `deps.py`.

## Rollback Guidance

If changes to `alert_tasks.py` break the Celery beat schedule:

```bash
# Stop the beat scheduler and worker
# Revert the specific function that broke it
git checkout HEAD -- backend/app/tasks/alert_tasks.py

# If SearchAlert migration was applied but needs reverting
cd backend && alembic downgrade -1
```

If SendGrid webhook endpoint causes issues: it is registered under `/api/v1/webhooks/sendgrid`. Simply remove the router import from `main.py` to disable it without affecting other functionality.

---

## Section 1: Google Ads OAuth Flow, Account Linking, Audience Builder

### What This Builds

`google-ads-connect.tsx` handles token expiry, revoked access, and scope change errors with specific UI states and recovery paths. The audience builder (`audience-builder.tsx`) is upgraded from a stub to a real filter builder with live property count preview, wired to `POST /api/v1/google-ads/audiences/` to create audiences and trigger initial sync.

### Current State

- `frontend/components/google-ads/google-ads-connect.tsx` — handles the happy path (OAuth redirect, customer ID entry). Does not handle: `status === 'error'` account display, token expiry (`token_expires_at` in the past), 401 responses from the Google Ads service, scope change prompts.
- `frontend/components/audience/audience-builder.tsx` — two-step dialog but property count is hardcoded as 523, export format selector is non-functional, and `onComplete` passes a fake count rather than calling the API.
- `frontend/lib/hooks/use-google-ads.ts` — contains the mutation hooks available.
- `frontend/types/google-ads.ts` — confirms `GoogleAdsAccount.status` values and `CustomerMatchAudience` fields.
- `backend/app/api/v1/google_ads.py` — contains OAuth routes and audience sync endpoints.
- `backend/app/services/google_ads_service.py` — how token expiry and OAuth errors surface.

### Implementation: google-ads-connect.tsx Error Handling

1. **Read `frontend/types/google-ads.ts`** to confirm `GoogleAdsAccount.status` values and available fields (`token_expires_at`, `status`, `error_message`).

2. **Add account status display** — currently the component only checks `pendingAccount`. Add handling for each status:
   - `status === 'connected'`: show a green "Connected" banner with the customer ID and a "Disconnect" button (calls `DELETE /api/v1/google-ads/accounts/{id}` — add this hook if missing).
   - `status === 'error'`: show a red banner with `account.error_message`. Include a "Reconnect" button that re-initiates OAuth.
   - `status === 'disconnected'`: show a grey banner with a "Reconnect" button.

3. **Token expiry detection** — after loading accounts, check if any connected account has `token_expires_at < Date.now()`. If so, show an amber warning: "Your Google Ads token has expired. Please reconnect to continue syncing audiences." with a "Reconnect" button that triggers the OAuth flow for that specific account.

4. **Handle 401 from audience operations** — in `useGoogleAdsAccounts` (or wherever account data is fetched), if the query returns a 401 or the account status becomes `'error'` after a sync attempt, surface a toast: "Google Ads authorization was revoked. Please reconnect your account." This is a reactive display — no polling is needed; it surfaces on the next data fetch.

5. **Scope change prompt** — if the backend returns an error code indicating insufficient scopes (map this to a specific error string in `account.error_message`, e.g. `"insufficient_scope"`), show a dedicated message: "Your Google Ads permissions need to be updated." with a "Grant Permissions" button that re-initiates OAuth.

### Implementation: audience-builder.tsx Real Filter Pipeline

6. **Replace hardcoded count** — on step 1, whenever `filters` state changes (use `useEffect` with `filters` as dependency), debounce by 500ms then call `POST /api/v1/properties/search` with `{ ...filters, limit: 0 }` (a count-only query — confirm the backend returns `total` even when `limit: 0`). Show the live count in the preview. Show a Spinner while fetching.

7. **Wire export to real API** — on step 2, replace the `onComplete` call with:
   - If export format is "Google Ads Customer Match": call `POST /api/v1/google-ads/audiences/` with `{ name: audienceName, property_filters: filters, google_ads_account_id: connectedAccountId }` via the mutation hook.
   - On success: show a toast "Audience created — syncing to Google Ads..." and trigger the sync endpoint immediately.
   - On failure: show an error toast with the server error message.

8. **Account selector** — at the top of step 2, if multiple Google Ads accounts exist, show a Select for which account to export to. Use `useGoogleAdsAccounts()` to load the list.

---

## Section 2: Customer Match Audience Sync + Auto-Sync Toggle + Hourly Celery Task

### Current State

- `frontend/components/google-ads/audience-dialog.tsx` — read this file before starting; likely shows audience details but sync is triggered via a button with no status polling.

### Implementation: audience-dialog.tsx Sync Flow and Status Polling

1. **Read `frontend/components/google-ads/audience-dialog.tsx`** to understand its current structure.

2. **Read `frontend/lib/hooks/use-google-ads.ts`** to identify available sync mutation hooks.

3. **Add sync trigger and status polling**:
   - "Sync Now" button calls `POST /api/v1/google-ads/audiences/{id}/sync` via a mutation hook.
   - After triggering sync, start polling `GET /api/v1/google-ads/audiences/{id}` every 3 seconds using `refetchInterval: syncInProgress ? 3000 : false` in `useQuery`. Stop polling when `status` is `'synced'` or `'error'`.
   - Show sync status as a progress indicator: `pending` -> amber badge "Queued", `syncing` -> blue badge with spinner "Syncing...", `synced` -> green badge "Synced", `error` -> red badge "Sync Failed".
   - Display `matched_count`, `uploaded_count`, and `match_rate` (as a percentage) once `status === 'synced'`.
   - If `status === 'error'`, show `audience.error_message` with a "Retry" button.

4. **Auto-sync toggle** — add a Switch labeled "Auto-sync" that calls `PATCH /api/v1/google-ads/audiences/{id}` with `{ auto_sync_enabled: true, sync_frequency_hours: N }`. Add a Select for frequency: 1h / 6h / 12h / 24h. Only show the frequency Select when auto-sync is on.

---

## Section 3: Alert System — unsubscribe_token Bug Fix, SendGrid Webhooks, Alert History Persistence

### Mission

Fix the `unsubscribe_token=None` bug in the Celery alert pipeline, wire `UserEmailPreference.unsubscribe_token` through to every outgoing alert email, build a SendGrid event webhook endpoint to track email_opened/email_clicked, create an unsubscribe endpoint, and surface alert history in the frontend saved search detail view.

### Bug Description

- `backend/app/tasks/alert_tasks.py` line 264: `unsubscribe_token=None` — SendGrid receives no unsubscribe link
- `UserEmailPreference` model has `unsubscribe_token` column (in `backend/app/models/saved_search.py`) but the task never queries it before sending
- `SearchAlert` model exists with `email_sent`, `sendgrid_message_id` columns but is missing `email_opened`, `email_clicked`, `opened_at`, `clicked_at`

### Missing Components

- No unsubscribe endpoint (`GET /api/v1/users/unsubscribe?token=...`)
- No SendGrid webhook endpoint (`POST /api/v1/webhooks/sendgrid`)
- No frontend alert history table in saved search detail
- No frontend toast when a new alert fires

### Existing and Reusable

- `backend/app/services/email_service.py` — `send_property_alert(to_email, search_name, properties, search_id, unsubscribe_token)` already accepts `unsubscribe_token`
- `backend/app/models/saved_search.py` — `UserEmailPreference` with `unsubscribe_token`, `unsubscribed_at`
- `backend/app/core/config.py` — `FRONTEND_URL`, `SENDGRID_API_KEY`, `SENDGRID_FROM_EMAIL`
- Beat schedule in `backend/app/tasks/celery_app.py` covers all 5 periodic tasks

### Step 1: Fix the unsubscribe_token bug in alert_tasks.py

Open `backend/app/tasks/alert_tasks.py`. Locate the `_process_search_alert` async function (around line 200-287).

Before the `send_property_alert` call, add a query to fetch `UserEmailPreference`:

```python
from app.models.saved_search import UserEmailPreference

# Fetch email preferences to get unsubscribe token
pref_result = await session.execute(
    select(UserEmailPreference).where(UserEmailPreference.user_id == search.user_id)
)
pref = pref_result.scalar_one_or_none()
unsubscribe_token = pref.unsubscribe_token if pref else None
```

Then change line 264 from:
```python
unsubscribe_token=None  # TODO: Get from user preferences
```
to:
```python
unsubscribe_token=unsubscribe_token
```

Also add a guard: if `pref` exists and `pref.unsubscribed_at is not None`, skip sending the email entirely:
```python
if pref and pref.unsubscribed_at is not None:
    logger.info(f"Skipping alert for search {search.id}: user {search.user_id} has unsubscribed")
    return
```
Place this guard immediately after fetching `pref`, before building `property_data`.

### Step 2: Add missing columns to SearchAlert model

Open `backend/app/models/saved_search.py`. Find the `SearchAlert` class. Add these columns:

```python
email_opened = Column(Boolean, default=False, nullable=False)
email_clicked = Column(Boolean, default=False, nullable=False)
opened_at = Column(DateTime, nullable=True)
clicked_at = Column(DateTime, nullable=True)
```

### Step 3: Alembic migration for SearchAlert columns

Run from `backend/`:
```bash
alembic revision --autogenerate -m "add_email_engagement_to_search_alert"
alembic upgrade head
```

Confirm the migration adds `email_opened`, `email_clicked`, `opened_at`, `clicked_at` to `search_alerts`.

### Step 4: Create unsubscribe endpoint

Create or edit `backend/app/api/v1/users.py` — add:

```python
@router.get("/unsubscribe")
async def unsubscribe_email(
    token: str,
    db: AsyncSession = Depends(get_db),
):
    """Process email unsubscribe link."""
    result = await db.execute(
        select(UserEmailPreference).where(UserEmailPreference.unsubscribe_token == token)
    )
    pref = result.scalar_one_or_none()
    if not pref:
        raise HTTPException(status_code=404, detail="Invalid unsubscribe token")
    if pref.unsubscribed_at is None:
        pref.unsubscribed_at = datetime.utcnow()
        await db.commit()
    return {"message": "Successfully unsubscribed from email alerts"}
```

Register this router in `backend/app/main.py` under prefix `/api/v1`.

Also create the frontend unsubscribe page at `frontend/app/unsubscribe/page.tsx`:
- On mount, read `?token=` from query string
- Call `GET /api/v1/users/unsubscribe?token={token}`
- Show success/error message
- This page must be excluded from the auth middleware (add `/unsubscribe` to `PUBLIC_PATHS` in `frontend/middleware.ts`)

### Step 5: Create SendGrid webhook endpoint

Create `backend/app/api/v1/webhooks.py`:

```python
from fastapi import APIRouter, Request, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import Depends
from datetime import datetime

from app.core.database import get_db
from app.models.saved_search import SearchAlert

router = APIRouter(prefix="/webhooks", tags=["webhooks"])

@router.post("/sendgrid")
async def sendgrid_webhook(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """
    Receive SendGrid event webhooks.
    Configure in SendGrid dashboard: Settings > Mail Settings > Event Webhook
    Events to enable: open, click
    """
    events = await request.json()
    for event in events:
        message_id = event.get("sg_message_id", "").split(".")[0]
        event_type = event.get("event")
        timestamp = event.get("timestamp")

        if not message_id or event_type not in ("open", "click"):
            continue

        result = await db.execute(
            select(SearchAlert).where(SearchAlert.sendgrid_message_id == message_id)
        )
        alert = result.scalar_one_or_none()
        if not alert:
            continue

        event_time = datetime.utcfromtimestamp(timestamp) if timestamp else datetime.utcnow()
        if event_type == "open" and not alert.email_opened:
            alert.email_opened = True
            alert.opened_at = event_time
        elif event_type == "click" and not alert.email_clicked:
            alert.email_clicked = True
            alert.clicked_at = event_time

    await db.commit()
    return {"status": "ok"}
```

Register in `backend/app/main.py`:
```python
from app.api.v1.webhooks import router as webhooks_router
app.include_router(webhooks_router, prefix="/api/v1")
```

Note: SendGrid webhooks do not carry auth headers by default. Optionally validate via SendGrid's `EventWebhook` if `SENDGRID_WEBHOOK_VERIFICATION_KEY` is set in config.

### Step 6: Update Pydantic schema for SearchAlert

Open `backend/app/schemas/saved_search.py`. Find the `SearchAlertResponse` (or equivalent) schema and add:

```python
email_opened: bool = False
email_clicked: bool = False
opened_at: Optional[datetime] = None
clicked_at: Optional[datetime] = None
```

### Step 7: Add alert history endpoint

In `backend/app/api/v1/saved_searches.py`, add:

```python
@router.get("/{search_id}/alerts", response_model=list[SearchAlertResponse])
async def get_alert_history(
    search_id: UUID,
    limit: int = Query(50, le=200),
    db: AsyncSession = Depends(get_db),
    user_id: UUID = Depends(get_current_user_id),
):
    """Return alert history for a saved search, newest first."""
    # Verify ownership
    search_result = await db.execute(
        select(SavedSearch).where(
            and_(SavedSearch.id == search_id, SavedSearch.user_id == user_id)
        )
    )
    search = search_result.scalar_one_or_none()
    if not search:
        raise HTTPException(status_code=404, detail="Saved search not found")

    alerts_result = await db.execute(
        select(SearchAlert)
        .where(SearchAlert.saved_search_id == search_id)
        .order_by(SearchAlert.sent_at.desc())
        .limit(limit)
    )
    return alerts_result.scalars().all()
```

---

## Section 4: Frontend — Account Management UI, Audience Builder Wizard, Alert Preferences

### Alert History Table

In `frontend/lib/api/saved-searches.ts`, add:
```typescript
export async function getAlertHistory(searchId: string): Promise<SearchAlert[]> {
  const res = await apiClient.get(`/api/v1/saved-searches/${searchId}/alerts`)
  return res.data
}
```

Add type to `frontend/types/saved-search.ts`:
```typescript
export interface SearchAlert {
  id: string
  saved_search_id: string
  sent_at: string
  property_count: number
  email_sent: boolean
  email_opened: boolean
  email_clicked: boolean
  opened_at: string | null
  clicked_at: string | null
  error_message: string | null
}
```

In the saved search detail view (check `frontend/app/(dashboard)/searches/page.tsx`), add a collapsible section "Alert History" that renders a table:

| Sent | Properties | Delivered | Opened | Clicked |
|------|-----------|-----------|--------|---------|

Use `useQuery(['alert-history', searchId], () => getAlertHistory(searchId))` from React Query with a 60s refetch interval (acts as polling for near-real-time status updates).

### Toast Notification for New Alerts

In `frontend/components/providers.tsx` (or the root layout), add a polling effect that checks for new alerts since last check:

```typescript
// Poll for new alerts every 5 minutes (matching Celery beat instant-alert interval)
useQuery(
  ['new-alerts-poll'],
  async () => {
    const res = await apiClient.get('/api/v1/saved-searches?has_new_alerts=true')
    return res.data
  },
  {
    refetchInterval: 5 * 60 * 1000,
    onSuccess: (data) => {
      if (data.searches?.length > 0) {
        toast({ title: 'New property alerts', description: `${data.searches.length} saved search(es) found new matches` })
      }
    },
  }
)
```

Add `has_new_alerts: bool = False` query parameter to `GET /api/v1/saved-searches` in the backend that filters for searches where `new_matches_since_last_alert > 0`.

---

## Key Files to Read First

| File | Purpose |
|------|---------|
| `frontend/components/google-ads/google-ads-connect.tsx` | Current OAuth connect flow |
| `frontend/components/google-ads/audience-dialog.tsx` | Current audience detail dialog |
| `frontend/components/audience/audience-builder.tsx` | Current multi-step builder |
| `frontend/lib/hooks/use-google-ads.ts` | Available React Query hooks (read all) |
| `frontend/types/google-ads.ts` | `GoogleAdsAccount`, `CustomerMatchAudience` type shapes |
| `backend/app/api/v1/google_ads.py` | Available endpoints, request/response shapes |
| `backend/app/services/google_ads_service.py` | How token expiry and OAuth errors surface |
| `backend/app/tasks/alert_tasks.py` | Celery alert pipeline with the `unsubscribe_token=None` bug |
| `backend/app/models/saved_search.py` | `UserEmailPreference`, `SearchAlert`, `SavedSearch` models |
| `backend/app/services/email_service.py` | `send_property_alert()` signature |
| `backend/app/core/config.py` | `FRONTEND_URL`, `SENDGRID_API_KEY`, `SENDGRID_FROM_EMAIL` |
| `backend/app/tasks/celery_app.py` | Beat schedule for all 5 periodic tasks |

## File Manifest

| Action | File Path | Description |
|--------|-----------|-------------|
| EDIT | `frontend/components/google-ads/google-ads-connect.tsx` | Add error/disconnected/expired status handling, scope change prompt |
| EDIT | `frontend/components/google-ads/audience-dialog.tsx` | Add sync trigger, status polling, auto-sync toggle |
| EDIT | `frontend/components/audience/audience-builder.tsx` | Replace hardcoded count with live query, wire export to real API, add account selector |
| EDIT | `backend/app/tasks/alert_tasks.py` | Fix line 264: query UserEmailPreference, pass real token, add unsubscribe guard |
| EDIT | `backend/app/models/saved_search.py` | Add `email_opened`, `email_clicked`, `opened_at`, `clicked_at` to SearchAlert |
| CREATE | `backend/alembic/versions/xxxx_add_email_engagement.py` | Migration for new SearchAlert columns |
| CREATE/EDIT | `backend/app/api/v1/users.py` | `GET /unsubscribe?token` endpoint |
| CREATE | `backend/app/api/v1/webhooks.py` | `POST /webhooks/sendgrid` event handler |
| EDIT | `backend/app/main.py` | Register users and webhooks routers |
| EDIT | `backend/app/schemas/saved_search.py` | Add engagement fields to SearchAlertResponse |
| EDIT | `backend/app/api/v1/saved_searches.py` | Add `GET /{id}/alerts` endpoint, `has_new_alerts` filter |
| EDIT | `frontend/types/saved-search.ts` | Add `SearchAlert` type with engagement fields |
| EDIT | `frontend/lib/api/saved-searches.ts` | Add `getAlertHistory()` function |
| EDIT | `frontend/app/(dashboard)/searches/page.tsx` | Add alert history table section |
| CREATE | `frontend/app/unsubscribe/page.tsx` | Unsubscribe confirmation page |
| EDIT | `frontend/middleware.ts` | Add `/unsubscribe` to `PUBLIC_PATHS` |
| EDIT | `frontend/components/providers.tsx` | Add alert polling toast |

## External Dependencies

| Dependency | Purpose |
|------------|---------|
| `SENDGRID_API_KEY` | Sending emails — already in config |
| `FRONTEND_URL` | Building unsubscribe link: `{FRONTEND_URL}/unsubscribe?token={token}` |
| `SENDGRID_WEBHOOK_VERIFICATION_KEY` | Optional: validate webhook signatures |
| SendGrid dashboard | Enable Event Webhook, point to `https://api.maptelli.com/api/v1/webhooks/sendgrid`, enable open+click events |

## Acceptance Criteria

### Google Ads OAuth & Audience Builder
- [ ] A connected account with expired `token_expires_at` shows an amber "Token expired — reconnect" warning
- [ ] An account with `status === 'error'` shows the error message and a "Reconnect" button
- [ ] Triggering audience sync shows a "Queued" badge immediately, then updates to "Syncing..." when the Celery task picks it up
- [ ] Sync status polling stops automatically when status reaches `'synced'` or `'error'`
- [ ] `match_rate` is displayed as a percentage on the synced audience card
- [ ] Auto-sync Toggle saves correctly; toggling it off removes the frequency selector from view
- [ ] Audience builder step 1: changing any filter triggers a debounced property count update (no stale "523" hardcode)
- [ ] Audience builder step 2: clicking "Create Audience" calls the real API and closes the dialog on success

### Alert System
- [ ] `grep -n "unsubscribe_token=None" backend/app/tasks/alert_tasks.py` returns no matches
- [ ] Celery task log shows "Skipping alert" for a user with `unsubscribed_at` set
- [ ] `GET /api/v1/users/unsubscribe?token=<valid>` sets `unsubscribed_at` and returns 200
- [ ] `GET /api/v1/users/unsubscribe?token=invalid` returns 404
- [ ] `POST /api/v1/webhooks/sendgrid` with `[{"event":"open","sg_message_id":"abc.xyz"}]` updates `SearchAlert.email_opened = True`
- [ ] `GET /api/v1/saved-searches/{id}/alerts` returns list with engagement fields
- [ ] Alembic migration runs cleanly
- [ ] Frontend alert history table renders with sent date and open/click indicators
- [ ] Visiting `/unsubscribe?token=X` in browser shows confirmation message

### Build
- [ ] `npm run build` passes with no TypeScript errors
