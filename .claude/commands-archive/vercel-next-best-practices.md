---
name: next-best-practices
description: Next.js best practices - file conventions, RSC boundaries, data patterns, async APIs, metadata, error handling, route handlers, image/font optimization, bundling
user-invocable: false
---

# Next.js Best Practices

Apply these rules when writing or reviewing Next.js code.

## File Conventions

- Project structure and special files
- Route segments (dynamic, catch-all, groups)
- Parallel and intercepting routes
- Middleware rename in v16 (middleware → proxy)

## RSC Boundaries

Detect invalid React Server Component patterns:
- Async client component detection (invalid)
- Non-serializable props detection
- Server Action exceptions

## Async Patterns

Next.js 15+ async API changes:
- Async `params` and `searchParams`
- Async `cookies()` and `headers()`
- Migration codemod

## Runtime Selection

- Default to Node.js runtime
- When Edge runtime is appropriate

## Directives

- `'use client'`, `'use server'` (React)
- `'use cache'` (Next.js)

## Functions

- Navigation hooks: `useRouter`, `usePathname`, `useSearchParams`, `useParams`
- Server functions: `cookies`, `headers`, `draftMode`, `after`
- Generate functions: `generateStaticParams`, `generateMetadata`

## Error Handling

- `error.tsx`, `global-error.tsx`, `not-found.tsx`
- `redirect`, `permanentRedirect`, `notFound`
- `forbidden`, `unauthorized` (auth errors)
- `unstable_rethrow` for catch blocks

## Data Patterns

- Server Components vs Server Actions vs Route Handlers
- Avoiding data waterfalls (`Promise.all`, Suspense, preload)
- Client component data fetching

## Route Handlers

- `route.ts` basics
- GET handler conflicts with `page.tsx`
- Environment behavior (no React DOM)
- When to use vs Server Actions

## Metadata & OG Images

- Static and dynamic metadata
- `generateMetadata` function
- OG image generation with `next/og`
- File-based metadata conventions

## Image Optimization

- Always use `next/image` over `<img>`
- Remote images configuration
- Responsive `sizes` attribute
- Blur placeholders
- Priority loading for LCP

## Font Optimization

- `next/font` setup
- Google Fonts, local fonts
- Tailwind CSS integration
- Preloading subsets

## Bundling

- Server-incompatible packages
- CSS imports (not link tags)
- Polyfills (already included)
- ESM/CommonJS issues
- Bundle analysis

## Scripts

- `next/script` vs native script tags
- Inline scripts need `id`
- Loading strategies
- Google Analytics with `@next/third-parties`

## Hydration Errors

- Common causes (browser APIs, dates, invalid HTML)
- Debugging with error overlay
- Fixes for each cause

## Suspense Boundaries

- CSR bailout with `useSearchParams` and `usePathname`
- Which hooks require Suspense boundaries

## Parallel & Intercepting Routes

- Modal patterns with `@slot` and `(.)` interceptors
- `default.tsx` for fallbacks
- Closing modals correctly with `router.back()`

## Self-Hosting

- `output: 'standalone'` for Docker
- Cache handlers for multi-instance ISR
- What works vs needs extra setup

## Maptelli-Specific Guidance

### Server vs Client Component Boundaries

The `(dashboard)` route group shares `AppShell` layout. Place `'use client'` at the lowest component that needs it:
- Map controls (`layer-controls.tsx`, `territory-draw-controls.tsx`) — must be client (browser APIs)
- `interactive-map.tsx` — must be client (MapLibre GL JS requires window)
- Analytics charts — client only if using browser chart libs; otherwise prefer RSC
- Property panels displaying static data — prefer RSC where possible

### Data Fetching Strategy

| Route | Pattern | Rationale |
|-------|---------|-----------|
| `/map` | `cache: 'no-store'` | Map tiles and property positions must be real-time |
| `/properties` | React Query (5min stale) | Matches FastAPI Redis TTL |
| `/analytics` | `revalidate: 60` or React Query (1min) | Dashboard aggregations tolerate slight staleness |
| `/searches` | React Query (stale-while-revalidate) | User-owned data, invalidate on mutation |
| `/comparison` | No cache | User-specific, on-demand |

### generateStaticParams

Use for property detail pages when property IDs are finite and known at build time. For large datasets, combine with `dynamicParams = true` to fall back to SSR for uncached IDs.

### loading.tsx Per Route Segment

Add `loading.tsx` under each `(dashboard)` child route. The `AppShell` frame renders instantly; only the content area shows the skeleton.

### error.tsx Boundaries

Add `error.tsx` to:
- `(dashboard)/map/` — map load failures (tile server down, API key invalid)
- `(dashboard)/analytics/` — aggregation query failures
- Root `(dashboard)/` — catches unhandled errors in any child

### Auth in Server Actions

All Server Actions that mutate data must verify the session via `auth.api.getSession({ headers: await headers() })` before performing the operation.
