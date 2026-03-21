---
name: next-patterns
description: "Next.js 16 App Router best practices (19 topics) and caching strategies from Vercel Engineering — file conventions, RSC boundaries, async APIs, Cache Components ('use cache'), cacheLife(), cacheTag(), ISR, and revalidation patterns. Auto-applies when working on Next.js pages and routes."
allowed-tools: Read, Glob, Grep, WebFetch
model: inherit
---

# Next.js 16 Patterns

Apply these rules when writing or reviewing Next.js code in the Maptelli frontend.

---

## Section 1: App Router Best Practices

### File Conventions

- Project structure and special files
- Route segments (dynamic, catch-all, groups)
- Parallel and intercepting routes
- Middleware rename in v16 (middleware → proxy)

### RSC Boundaries

Detect invalid React Server Component patterns:
- Async client component detection (invalid)
- Non-serializable props detection
- Server Action exceptions

### Async Patterns

Next.js 15+ async API changes:
- Async `params` and `searchParams`
- Async `cookies()` and `headers()`
- Migration codemod

### Runtime Selection

- Default to Node.js runtime
- When Edge runtime is appropriate

### Directives

- `'use client'`, `'use server'` (React)
- `'use cache'` (Next.js)

### Functions

- Navigation hooks: `useRouter`, `usePathname`, `useSearchParams`, `useParams`
- Server functions: `cookies`, `headers`, `draftMode`, `after`
- Generate functions: `generateStaticParams`, `generateMetadata`

### Error Handling

- `error.tsx`, `global-error.tsx`, `not-found.tsx`
- `redirect`, `permanentRedirect`, `notFound`
- `forbidden`, `unauthorized` (auth errors)
- `unstable_rethrow` for catch blocks

### Data Patterns

- Server Components vs Server Actions vs Route Handlers
- Avoiding data waterfalls (`Promise.all`, Suspense, preload)
- Client component data fetching

### Route Handlers

- `route.ts` basics
- GET handler conflicts with `page.tsx`
- Environment behavior (no React DOM)
- When to use vs Server Actions

### Metadata & OG Images

- Static and dynamic metadata
- `generateMetadata` function
- OG image generation with `next/og`
- File-based metadata conventions

### Image Optimization

- Always use `next/image` over `<img>`
- Remote images configuration
- Responsive `sizes` attribute
- Blur placeholders
- Priority loading for LCP

### Font Optimization

- `next/font` setup
- Google Fonts, local fonts
- Tailwind CSS integration
- Preloading subsets

### Bundling

- Server-incompatible packages
- CSS imports (not link tags)
- Polyfills (already included)
- ESM/CommonJS issues
- Bundle analysis

### Scripts

- `next/script` vs native script tags
- Inline scripts need `id`
- Loading strategies
- Google Analytics with `@next/third-parties`

### Hydration Errors

- Common causes (browser APIs, dates, invalid HTML)
- Debugging with error overlay
- Fixes for each cause

### Suspense Boundaries

- CSR bailout with `useSearchParams` and `usePathname`
- Which hooks require Suspense boundaries

### Parallel & Intercepting Routes

- Modal patterns with `@slot` and `(.)` interceptors
- `default.tsx` for fallbacks
- Closing modals correctly with `router.back()`

### Self-Hosting

- `output: 'standalone'` for Docker
- Cache handlers for multi-instance ISR
- What works vs needs extra setup

### Maptelli-Specific Guidance

#### Server vs Client Component Boundaries

The `(dashboard)` route group shares `AppShell` layout. Place `'use client'` at the lowest component that needs it:
- Map controls (`layer-controls.tsx`, `territory-draw-controls.tsx`) — must be client (browser APIs)
- `interactive-map.tsx` — must be client (MapLibre GL JS requires window)
- Analytics charts — client only if using browser chart libs; otherwise prefer RSC
- Property panels displaying static data — prefer RSC where possible

#### Data Fetching Strategy

| Route | Pattern | Rationale |
|-------|---------|-----------|
| `/map` | `cache: 'no-store'` | Map tiles and property positions must be real-time |
| `/properties` | React Query (5min stale) | Matches FastAPI Redis TTL |
| `/analytics` | `revalidate: 60` or React Query (1min) | Dashboard aggregations tolerate slight staleness |
| `/searches` | React Query (stale-while-revalidate) | User-owned data, invalidate on mutation |
| `/comparison` | No cache | User-specific, on-demand |

#### generateStaticParams

Use for property detail pages when property IDs are finite and known at build time. For large datasets, combine with `dynamicParams = true` to fall back to SSR for uncached IDs.

#### loading.tsx Per Route Segment

Add `loading.tsx` under each `(dashboard)` child route. The `AppShell` frame renders instantly; only the content area shows the skeleton.

#### error.tsx Boundaries

Add `error.tsx` to:
- `(dashboard)/map/` — map load failures (tile server down, API key invalid)
- `(dashboard)/analytics/` — aggregation query failures
- Root `(dashboard)/` — catches unhandled errors in any child

#### Auth in Server Actions

All Server Actions that mutate data must verify the session via `auth.api.getSession({ headers: await headers() })` before performing the operation.

---

## Section 2: Caching Strategies

Cache Components enable Partial Prerendering (PPR) - mix static, cached, and dynamic content in a single route.

### Enable Cache Components

```ts
// next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  cacheComponents: true,
}

export default nextConfig
```

This replaces the old `experimental.ppr` flag.

---

### Three Content Types

With Cache Components enabled, content falls into three categories:

#### 1. Static (Auto-Prerendered)

Synchronous code, imports, pure computations - prerendered at build time:

```tsx
export default function Page() {
  return (
    <header>
      <h1>Our Blog</h1>  {/* Static - instant */}
      <nav>...</nav>
    </header>
  )
}
```

#### 2. Cached (`use cache`)

Async data that doesn't need fresh fetches every request:

```tsx
async function BlogPosts() {
  'use cache'
  cacheLife('hours')

  const posts = await db.posts.findMany()
  return <PostList posts={posts} />
}
```

#### 3. Dynamic (Suspense)

Runtime data that must be fresh - wrap in Suspense:

```tsx
import { Suspense } from 'react'

export default function Page() {
  return (
    <>
      <BlogPosts />  {/* Cached */}

      <Suspense fallback={<p>Loading...</p>}>
        <UserPreferences />  {/* Dynamic - streams in */}
      </Suspense>
    </>
  )
}

async function UserPreferences() {
  const theme = (await cookies()).get('theme')?.value
  return <p>Theme: {theme}</p>
}
```

---

### `use cache` Directive

#### File Level

```tsx
'use cache'

export default async function Page() {
  // Entire page is cached
  const data = await fetchData()
  return <div>{data}</div>
}
```

#### Component Level

```tsx
export async function CachedComponent() {
  'use cache'
  const data = await fetchData()
  return <div>{data}</div>
}
```

#### Function Level

```tsx
export async function getData() {
  'use cache'
  return db.query('SELECT * FROM posts')
}
```

---

### Cache Profiles

#### Built-in Profiles

```tsx
'use cache'                    // Default: 5m stale, 15m revalidate
```

```tsx
'use cache: remote'           // Platform-provided cache (Redis, KV)
```

```tsx
'use cache: private'          // For compliance, allows runtime APIs
```

#### `cacheLife()` - Custom Lifetime

```tsx
import { cacheLife } from 'next/cache'

async function getData() {
  'use cache'
  cacheLife('hours')  // Built-in profile
  return fetch('/api/data')
}
```

Built-in profiles: `'default'`, `'minutes'`, `'hours'`, `'days'`, `'weeks'`, `'max'`

#### Inline Configuration

```tsx
async function getData() {
  'use cache'
  cacheLife({
    stale: 3600,      // 1 hour - serve stale while revalidating
    revalidate: 7200, // 2 hours - background revalidation interval
    expire: 86400,    // 1 day - hard expiration
  })
  return fetch('/api/data')
}
```

---

### Cache Invalidation

#### `cacheTag()` - Tag Cached Content

```tsx
import { cacheTag } from 'next/cache'

async function getProducts() {
  'use cache'
  cacheTag('products')
  return db.products.findMany()
}

async function getProduct(id: string) {
  'use cache'
  cacheTag('products', `product-${id}`)
  return db.products.findUnique({ where: { id } })
}
```

#### `updateTag()` - Immediate Invalidation

Use when you need the cache refreshed within the same request:

```tsx
'use server'

import { updateTag } from 'next/cache'

export async function updateProduct(id: string, data: FormData) {
  await db.products.update({ where: { id }, data })
  updateTag(`product-${id}`)  // Immediate - same request sees fresh data
}
```

#### `revalidateTag()` - Background Revalidation

Use for stale-while-revalidate behavior:

```tsx
'use server'

import { revalidateTag } from 'next/cache'

export async function createPost(data: FormData) {
  await db.posts.create({ data })
  revalidateTag('posts')  // Background - next request sees fresh data
}
```

---

### Runtime Data Constraint

**Cannot** access `cookies()`, `headers()`, or `searchParams` inside `use cache`.

#### Solution: Pass as Arguments

```tsx
// Wrong - runtime API inside use cache
async function CachedProfile() {
  'use cache'
  const session = (await cookies()).get('session')?.value  // Error!
  return <div>{session}</div>
}

// Correct - extract outside, pass as argument
async function ProfilePage() {
  const session = (await cookies()).get('session')?.value
  return <CachedProfile sessionId={session} />
}

async function CachedProfile({ sessionId }: { sessionId: string }) {
  'use cache'
  // sessionId becomes part of cache key automatically
  const data = await fetchUserData(sessionId)
  return <div>{data.name}</div>
}
```

#### Exception: `use cache: private`

For compliance requirements when you can't refactor:

```tsx
async function getData() {
  'use cache: private'
  const session = (await cookies()).get('session')?.value  // Allowed
  return fetchData(session)
}
```

---

### Cache Key Generation

Cache keys are automatic based on:
- **Build ID** - invalidates all caches on deploy
- **Function ID** - hash of function location
- **Serializable arguments** - props become part of key
- **Closure variables** - outer scope values included

```tsx
async function Component({ userId }: { userId: string }) {
  const getData = async (filter: string) => {
    'use cache'
    // Cache key = userId (closure) + filter (argument)
    return fetch(`/api/users/${userId}?filter=${filter}`)
  }
  return getData('active')
}
```

---

### Migration from Previous Versions

| Old Config | Replacement |
|-----------|-------------|
| `experimental.ppr` | `cacheComponents: true` |
| `dynamic = 'force-dynamic'` | Remove (default behavior) |
| `dynamic = 'force-static'` | `'use cache'` + `cacheLife('max')` |
| `revalidate = N` | `cacheLife({ revalidate: N })` |
| `unstable_cache()` | `'use cache'` directive |

#### Migrating `unstable_cache` to `use cache`

**Before (`unstable_cache`):**

```tsx
import { unstable_cache } from 'next/cache'

const getCachedUser = unstable_cache(
  async (id) => getUser(id),
  ['my-app-user'],
  {
    tags: ['users'],
    revalidate: 60,
  }
)

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await getCachedUser(id)
  return <div>{user.name}</div>
}
```

**After (`use cache`):**

```tsx
import { cacheLife, cacheTag } from 'next/cache'

async function getCachedUser(id: string) {
  'use cache'
  cacheTag('users')
  cacheLife({ revalidate: 60 })
  return getUser(id)
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await getCachedUser(id)
  return <div>{user.name}</div>
}
```

Key differences:
- **No manual cache keys** - `use cache` generates keys automatically from function arguments and closures.
- **Tags** - Replace `options.tags` with `cacheTag()` calls inside the function.
- **Revalidation** - Replace `options.revalidate` with `cacheLife({ revalidate: N })` or a built-in profile like `cacheLife('minutes')`.
- **Dynamic data** - `unstable_cache` did not support `cookies()` or `headers()` inside the callback. The same restriction applies to `use cache`, but you can use `'use cache: private'` if needed.

---

### Maptelli Caching Strategy

#### How Next.js Cache Layers Interact with FastAPI Redis Cache

```
Browser → React Query (client cache, 5min stale)
       → Next.js Data Cache ('use cache' or fetch cache)
       → FastAPI route handler
       → Redis (5min TTL for search, 15min for details, 30min for analysis)
       → PostgreSQL
```

The two cache layers are complementary. React Query serves client-side state; Next.js Data Cache (when using RSC) eliminates redundant requests from the server.

#### Per-Route Cache Decisions

| Route | Next.js Strategy | React Query | Rationale |
|-------|-----------------|-------------|-----------|
| `/map` | `cache: 'no-store'` on all fetches | `staleTime: 0` | Map tiles and property positions must be real-time |
| `/properties` | N/A (client-fetched via React Query) | `staleTime: 300_000` | Matches FastAPI 5min TTL |
| `/analytics` | `cacheLife({ revalidate: 60 })` if RSC | `staleTime: 60_000` | Dashboard aggregations tolerate 1min staleness |
| `/searches` | N/A (user-owned, client state) | `staleTime: 300_000` | Invalidate with `queryClient.invalidateQueries` on save/delete |
| `/comparison` | `cache: 'no-store'` | N/A | User-specific, on-demand, never cached |

#### Tag Strategy for Maptelli

```tsx
// Property data tags
cacheTag('properties')                    // All property lists
cacheTag('properties', `property-${id}`) // Single property
cacheTag('analysis', `roofiq-${id}`)     // RoofIQ analysis
cacheTag('analysis', `solarfit-${id}`)   // SolarFit analysis

// Territory tags
cacheTag('territories')
cacheTag('territories', `territory-${id}`)

// Saved search tags
cacheTag('saved-searches')
cacheTag('saved-searches', `search-${id}`)
```

When a property is updated via bulk import, call `revalidateTag('properties')` in the Server Action.

#### Limitations

- **Edge runtime not supported** - requires Node.js
- **Static export not supported** - needs server
- **Non-deterministic values** (`Math.random()`, `Date.now()`) execute once at build time inside `use cache`

Sources:
- [Cache Components Guide](https://nextjs.org/docs/app/getting-started/cache-components)
- [use cache Directive](https://nextjs.org/docs/app/api-reference/directives/use-cache)
- [unstable_cache (legacy)](https://nextjs.org/docs/app/api-reference/functions/unstable_cache)

---

## Section 3: Maptelli Cache Components

### Cache Components (Next.js 16)

Next.js 16 introduces Cache Components with PPR (Partial Prerendering):

```tsx
// Mark a component as cacheable
'use cache'

import { cacheLife, cacheTag } from 'next/cache'

export async function PropertyList({ filters }) {
  'use cache'
  cacheLife('minutes')  // 'seconds' | 'minutes' | 'hours' | 'days' | 'weeks' | 'max'
  cacheTag('property-list', `filters-${JSON.stringify(filters)}`)

  const properties = await fetchProperties(filters)
  return <PropertyGrid properties={properties} />
}

// Invalidate from a Server Action or Route Handler
import { revalidateTag } from 'next/cache'
revalidateTag('property-list')
```

#### Maptelli Cache Component Candidates

| Component | Cache Profile | Tag | Rationale |
|-----------|--------------|-----|-----------|
| Property search results | `minutes` | `property-search` | Already Redis-cached at 5min; Cache Component adds edge layer |
| Property detail | `minutes` | `property-{id}` | 15min backend TTL |
| Analysis data (RoofIQ, SolarFit) | `hours` | `analysis-{product}-{id}` | 30min backend TTL; analysis data rarely changes |
| Dashboard stats | `minutes` | `dashboard-stats` | Aggregation queries are expensive |
| Territory list | `minutes` | `territories-{userId}` | Changes infrequently |
