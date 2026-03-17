---
name: settings-page-build
description: Build the full settings and preferences page with profile, email preferences, alert defaults, API keys, and notifications sections
---

# Settings Page Build

## What This Builds

A fully functional settings page replacing the current stub. Sections: Profile (name/email fields), Email Preferences (alert toggles with schedule pickers driven by `UserEmailPreference` model), Alert Defaults (default frequency and delivery time for new saved searches), API Keys (display/copy/regenerate), and Notifications (browser notification toggle). All form state is managed with `react-hook-form` + Zod. Mutations use the existing `useUpdateEmailPreferences` hook and a new `useUpdateProfile` hook. A new backend endpoint `PATCH /api/v1/users/preferences` is added.

## Current State

- `frontend/app/(dashboard)/settings/page.tsx` — 98-line stub. Profile card and API Keys card have non-functional inputs. No React Query, no form library, no state management. Integrations and Billing cards are presentational only.
- `frontend/types/saved-search.ts` — `UserEmailPreference` and `UserEmailPreferenceUpdate` types fully defined (lines 70-95).
- `frontend/lib/hooks/use-saved-searches.ts` — `useEmailPreferences()` and `useUpdateEmailPreferences()` hooks already implemented and ready to use.
- `frontend/lib/api/saved-searches.ts` — `getEmailPreferences` and `updateEmailPreferences` functions exist (read this file to confirm endpoint URLs).
- shadcn components available: `Card`, `Button`, `Input`, `Separator`, `Switch`, `Select`, `Label` — all already in `frontend/components/ui/`. Also `Textarea` and `Progress` are in the untracked new files listed in git status.
- No backend endpoint for user profile update exists yet — needs to be created.

## Implementation Steps

### Backend

1. **Read `backend/app/api/v1/saved_searches.py`** to understand how `UserEmailPreference` is queried and updated — the existing endpoints cover preferences, so you may only need a new `GET/PATCH /api/v1/users/me` for profile data.

2. **Add user profile endpoints** — create `backend/app/api/v1/users.py` with:
   - `GET /api/v1/users/me` — return mock user data for now (name, email, created_at). Use the same `get_current_user_id` pattern from `analytics.py`.
   - `PATCH /api/v1/users/me` — accept `{ name?: string, email?: string }`, return updated user.
   - Register the router in `backend/app/main.py` under `/api/v1/users`.

### Frontend

3. **Read `frontend/lib/api/saved-searches.ts`** to confirm exact URLs for `getEmailPreferences` and `updateEmailPreferences`.

4. **Create `frontend/lib/api/users.ts`** with `getMe()` and `updateMe(data)` using the Axios client from `lib/api/client.ts`.

5. **Create `frontend/lib/hooks/use-user.ts`** with:
   - `useMe()` — `useQuery({ queryKey: ['user-me'], queryFn: getMe })`
   - `useUpdateMe()` — `useMutation` with `onSuccess: () => queryClient.invalidateQueries({ queryKey: ['user-me'] })`

6. **Rewrite `frontend/app/(dashboard)/settings/page.tsx`** as a `'use client'` component.

   **Section 1 — Profile**
   - Use `useMe()` to load current name/email.
   - `react-hook-form` form with Zod schema: `{ name: z.string().min(1), email: z.string().email() }`.
   - On submit: call `useUpdateMe().mutateAsync(values)` then show success toast.
   - Show `Skeleton` while `useMe()` is loading.

   **Section 2 — Email Preferences**
   - Use `useEmailPreferences()` to load current settings.
   - Fields from `UserEmailPreference`:
     - `all_alerts_enabled` — master Switch toggle. When off, grey out the sub-options.
     - `daily_digest_enabled` — Switch, with conditional `daily_digest_time` Select (hours 0-23, labeled "HH:00 UTC").
     - `weekly_digest_enabled` — Switch, with conditional `weekly_digest_day` Select (Mon-Sun) and `weekly_digest_time` Select.
   - Use a single `useUpdateEmailPreferences().mutate(patch)` call on each Switch/Select `onChange` (optimistic updates are acceptable here — no submit button needed for toggles).
   - Unsubscribe option: a destructive-variant Button "Unsubscribe from all emails" that sets `all_alerts_enabled: false` and shows a confirmation before mutating.

   **Section 3 — Alert Defaults**
   - A Select for default `alert_frequency` (instant/daily/weekly/monthly).
   - These map to `UserEmailPreference.daily_digest_enabled` / `weekly_digest_enabled` as the canonical source of truth — use them rather than adding new fields.

   **Section 4 — API Keys**
   - Display masked key value (e.g., `maptelli_sk_***...***`).
   - Copy button: `navigator.clipboard.writeText(fullKey)` with toast confirmation.
   - "Regenerate Key" button: show a confirmation dialog (use shadcn `Dialog`) before calling a `POST /api/v1/users/api-key/regenerate` endpoint (stub this endpoint to return a new random key for now).

   **Section 5 — Notifications** (presentational for now)
   - A Switch for browser push notifications. On enable: call `Notification.requestPermission()`. Show current permission status.

7. **Layout** — wrap all five sections in a `max-w-2xl mx-auto space-y-6` container. Each section is one shadcn `Card` with `CardHeader` + `CardContent`. Use `Separator` between logically distinct groups within a card.

## Key Files to Read First

- `frontend/app/(dashboard)/settings/page.tsx` — current stub (understand what imports are already there)
- `frontend/types/saved-search.ts` — `UserEmailPreference` and `UserEmailPreferenceUpdate` type shapes (lines 70-95)
- `frontend/lib/hooks/use-saved-searches.ts` — `useEmailPreferences` and `useUpdateEmailPreferences` (lines 141-176)
- `frontend/lib/api/saved-searches.ts` — confirm `getEmailPreferences` / `updateEmailPreferences` endpoint paths
- `frontend/components/saved-search/saved-search-dialog.tsx` — react-hook-form + Zod + shadcn Select pattern to replicate
- `backend/app/api/v1/saved_searches.py` — existing email preference endpoints to understand what already exists vs what needs to be added

## Acceptance Criteria

- [ ] Page renders all five sections with no console errors
- [ ] Profile form: pre-populated from `GET /api/v1/users/me`, submits successfully, shows toast on save
- [ ] Email preferences toggles: flipping a Switch calls `PATCH` and the updated value persists on page reload
- [ ] Daily/weekly time selectors are only visible when their parent digest Switch is on
- [ ] "Unsubscribe from all emails" button requires confirmation before mutating
- [ ] API key copy button writes to clipboard and shows toast
- [ ] `Skeleton` is shown for all data-dependent sections while loading
- [ ] `npm run build` passes with no TypeScript errors
- [ ] No hardcoded user data — profile fields come from API
