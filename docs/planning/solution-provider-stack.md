# Maptelli Solution Provider Stack

**Last updated:** March 2026
**Status:** Approved — reflects research across 5 specialist agent assessments

---

## Overview

This document is the canonical reference for all third-party solution providers used or planned for the Maptelli platform. It covers current providers (keep/replace/remove verdicts), missing providers (add now vs later), and the recommended deployment architecture.

---

## Deployment Architecture

```
Browser
 ├── Next.js app (HTML/JS/CSS) ──────► Vercel (App Router, ISR, Edge Middleware)
 ├── FastAPI API calls ───────────────► EKS / Docker (backend)
 └── PMTiles range requests ──────────► Cloudflare R2 (public bucket, zero egress)
                                         tiles never touch Vercel
```

> **Critical:** Vercel Blob cannot serve PMTiles. Its CDN domain (`*.public.blob.vercel-storage.com`) does not support configuring `Access-Control-Allow-Headers: range`, which PMTiles requires for cross-origin byte-range requests. Cloudflare R2 is mandatory for tile serving regardless of Vercel adoption.

---

## Core Infrastructure

| Layer | Provider | Status | Notes |
|-------|----------|--------|-------|
| Database | **Neon** (PostgreSQL + PostGIS) | Replace self-managed | Serverless managed Postgres + PostGIS + pgvector, compute-to-zero, branching for PR previews |
| Cache | **Redis → Valkey on ElastiCache** | Keep now, migrate at Phase 3 | BSD license (vs Redis SSPL), 230% perf improvement, drop-in Celery compatible |
| Beat / Scheduled Tasks | **Celery** | Keep | Unchanged — still correct for 6 recurring jobs |
| AI Pipeline Tasks | **Hatchet** | Add at Phase 3 | Step-level resume on crash (LLM calls not re-billed), async-native Python SDK, FastAPI-like DX, MIT licensed, single Docker Compose addition |
| Object Storage (Tiles) | **Cloudflare R2** | Keep | Zero egress, CORS `range` header configurable, Protomaps-confirmed |
| Secrets Management | **Infisical** | Keep | Self-host path available for compliance; already integrated with GitHub Actions CI/CD |
| AWS S3 | — | **Remove** | Retire as primary storage; keep only if Rekognition (Phase 3) requires S3-co-located image artifacts |

### Task Queue Decision Matrix

| Workload | Tool | Rationale |
|----------|------|-----------|
| 5-min alerts, daily/weekly/monthly digests, hourly Ads sync, 2AM cleanup | **Celery** | Short-duration, stateless, no step dependencies — Celery's design intent |
| Phase 3 AI pipelines (RoofIQ, SolarFit, etc.) | **Hatchet** | 5-step pipelines need crash-resume at step N, not restart from step 1 |
| Fire-and-forget background tasks | **Celery** | Property comparison, search caching — no orchestration needed |
| Phase 8 batch enrichment (10K–100K properties) | **Hatchet** (reassess Temporal if volume demands) | Fan-out/fan-in DAG primitive; revisit at Phase 8 |

**Why not Prefect:** Durability model is caching-based, not event-sourced. A crash at step 4 does not auto-resume — it requires a re-run from step 1 with cached results. For billable LLM calls this is an unacceptable cost risk. Prefect Cloud's Hobby tier (5 deployments) is also too small for production.

**Why not Temporal now:** 6–12 week migration, action-based pricing ($50/M — 15–25 actions per AI pipeline = compounding cost), Python SDK determinism constraints. Defer to Phase 8 if Hatchet cannot handle 100K-property batch volume.

---

## Frontend & CDN

| Layer | Provider | Status | Notes |
|-------|----------|--------|-------|
| Frontend Hosting | **Vercel** | Add | Best-in-class Next.js 16 App Router hosting; ISR, RSC, Server Actions, PPR all first-class |
| Tile CDN | **Cloudflare R2** | Keep | Mandatory — Vercel Blob cannot serve PMTiles cross-origin |
| MapLibre / Deck.gl on Vercel | Supported with `ssr: false` | Config required | Use `dynamic(() => import('...'), { ssr: false })` for all map components |

---

## Maps & Geospatial

| Layer | Provider | Status | Notes |
|-------|----------|--------|-------|
| Map Tiles | **Mapbox** | Keep | Best satellite quality for RoofIQ/SolarFit visual context; MapLibre GL compatible |
| Tile Escape Hatch | **MapTiler Cloud** (dormant) | Add key to Infisical | Store `NEXT_PUBLIC_MAPTILER_API_KEY` now so tile-swap is config-only if Mapbox pricing becomes untenable at >5K MAU |
| Geocoding (primary) | **Geocodio** ✅ | Done | US-tuned, free census tract + county data in same call, storable results |
| Geocoding (fallback) | **HERE** | Keep as fallback | Retain `HERE_API_KEY` in Infisical as emergency override |
| Parcel Boundaries | **Regrid** | Add | Required for territory spatial queries (point-only without parcel polygons) and lot size in AI analysis; serves vector tiles directly to MapLibre |
| Drive-time / Isochrones | **Mapbox Isochrone API** | Activate | Already have token — wire `POST /api/v1/isochrone` endpoint |
| Routing / Distance Matrix | **Mapbox Directions API** | Activate | Already have token — wire `POST /api/v1/route` endpoint |
| Aerial Imagery (AI input) | **Mapbox Static Images API** | Ready — token in Infisical | Uses existing `MAPBOX_ACCESS_TOKEN` (sk.) for satellite imagery at zoom 19 (1280x1280 @2x). Sufficient for RoofIQ/DrivewayPro CV pipelines at MVP; no additional contract needed |
| Solar Irradiance | **NREL PVWatts** | Add | Free government API; critical for SolarFit kWh/kW calculations |
| Secondary Maps | NextBillion.ai | **Remove** | Logistics routing product — wrong fit for property visualization. Remove `nextbillion-map.tsx`, `nextbillion-scalable-map.tsx`, `@nbai/nbmap-gl` dep, and `NEXTBILLION_API_KEY` from Infisical |
| Self-hosted Nominatim | — | **Retire** | Operational cost exceeds savings vs Geocodio. Use Docker Photon for dev/CI if needed |

---

## AI / LLM

| Layer | Provider | Status | Notes |
|-------|----------|--------|-------|
| Text Analysis | **Anthropic Claude 3.7 Sonnet** | Keep + downgrade model | Switch from `claude-opus-4-5` → `claude-3-7-sonnet` in all Celery/Hatchet tasks; ~60% cost reduction |
| Structured Output | **OpenAI GPT-4o** | Activate | `OPENAI_API_KEY` exists in Infisical but is missing from `backend/app/core/config.py`. Add to Settings and use JSON Schema mode (`response_format`) to eliminate all `json.JSONDecodeError` retry paths |
| Vision AI (imagery analysis) | **Google Gemini 2.5 Pro** | Add at Phase 3 | Best native multimodal benchmarks (81% MMMU-Pro) for aerial image analysis — use for RoofIQ/SolarFit image passes alongside GPT-4o |
| Image Pre-filter | **AWS Rekognition** | Demote | Retain as cheap first-pass gate only; replace as primary analyzer with vision LLM |
| Semantic / Vector Search | **pgvector** (on Neon) | Add at Phase 4 | Zero new infrastructure; `embedding vector(1536)` column + HNSW index on `properties` table |
| Embeddings | **OpenAI text-embedding-3-small** | Add at Phase 4 | $0.02/M tokens; 28x lower p95 latency vs Pinecone at Maptelli scale |

### Missing Config Settings

Add these to `backend/app/core/config.py` before Phase 3:

```python
OPENAI_API_KEY: Optional[str] = None
GEMINI_API_KEY: Optional[str] = None
MAPBOX_ACCESS_TOKEN: Optional[str] = None  # sk. token for Static Images API (already in Infisical)
NREL_API_KEY: str = "DEMO_KEY"
OPENAI_EMBEDDING_MODEL: str = "text-embedding-3-small"
AWS_ACCESS_KEY_ID: Optional[str] = None
AWS_SECRET_ACCESS_KEY: Optional[str] = None
AWS_REGION: str = "us-east-1"
```

---

## Data & Enrichment

| Layer | Provider | Status | Notes |
|-------|----------|--------|-------|
| Property Data API | **BatchData** | Add before Phase 3 | 155M properties, $0.01/call, low-latency single-record enrichment, PostGIS-compatible. Feeds RoofIQ/SolarFit/DrivewayPro/PermitScope inputs |
| Parcel Data (GIS) | **Regrid** | Add | Parcel boundary polygons for territory drawing and lot area calculations |
| Property Data (scale) | **ATTOM Data** | Plan for Phase 7 | Upgrade path at 100K+ monthly API calls for commercial intelligence products |
| Web Scraping | Firecrawl | Demote to last-resort | Replace planned `bulk-import` scraping integration with BatchData. Firecrawl retained only as fallback for county assessor sites with no API |

---

## Communications & Marketing

| Layer | Provider | Status | Notes |
|-------|----------|--------|-------|
| Transactional Email | **Postmark** | Replace SendGrid before Sprint 3 | 98.7% inbox rate, 1.2s delivery, separate Message Streams protect alert deliverability. Swap: `SENDGRID_API_KEY` → `POSTMARK_SERVER_TOKEN` in `app/services/email_service.py` |
| Google Ads Audience Sync | **Google Ads** | Keep + fix bugs first | Fix OAuth state in-memory bug (Bug B.1) before adding any new ad platforms |
| Meta Ads Audience Sync | — | Add at Phase 8.2 | Same hashed-PII upload pattern as Google Customer Match. Dominant channel for residential real estate |
| LinkedIn Ads | — | Defer to Phase 7+ | Only relevant after commercial intelligence products ship |
| SMS Alerts | **Twilio** | Add at Phase 8 | 98% SMS open rate vs 20% email; field professionals work mobile-first |
| CRM Integration | **Follow Up Boss** | Plan for Phase 8 | #1 CRM for US residential real estate teams. Build outbound webhook (Phase 8.3) first, then native FUB integration |
| HubSpot | — | Backlog | Broader appeal; secondary to Follow Up Boss |
| Salesforce | — | Defer indefinitely | Only if commercial/enterprise segment is validated (Phase 7+) |

---

## Developer Infrastructure

| Layer | Provider | Status | Notes |
|-------|----------|--------|-------|
| Auth / Identity | **Clerk** | Add — replaces Sprint 5 custom JWT | Free 50K MAU + 100 orgs. React components (`<SignIn />`, `<OrganizationSwitcher />`) drop into existing `frontend/app/(auth)/`, `frontend/middleware.ts`, `frontend/lib/stores/user-store.ts`. Saves 1–2 sprint weeks |
| Error Tracking | **Sentry** | Add — Sprint 0 | 20-line integration in `backend/app/main.py` + `frontend/app/layout.tsx`. Free 5K errors/mo. Essential before first real user |
| Log Aggregation | **Axiom** | Add — Sprint 0 | Zero-ops, 1GB/day free ingest. Replaces ephemeral stdout logs from Uvicorn + Celery |
| Metrics / APM | **OpenTelemetry + Grafana Cloud** | Add before Phase 3 | `opentelemetry-instrumentation-fastapi` auto-instruments routes. Free 50GB metrics/mo. Aligns with Phase 10 roadmap Grafana plan |
| Product Analytics + Feature Flags | **PostHog** | Add within 2 weeks of first users | Group analytics for org-level B2B insights. Includes feature flags (no separate vendor). 1M events/mo free. Self-hostable for data residency |
| Payments / Billing | **Stripe** | Add before first paid plan | Metered billing API for AI analysis credits (RoofIQ runs, SolarFit runs). Usage-based `meteringEvent` API |
| Full-text Search | **Typesense** | Evaluate at 50K+ properties | Single binary added to Docker Compose; hybrid with existing PostGIS for text + spatial search |
| Real-time / WebSockets | **Ably** | Add when territory collaboration ships | Exactly-once delivery for geometry diffs; 200 concurrent connections free |

---

## Infisical Secrets To Add

These keys need to be created in Infisical before their respective phases:

```
# Activate now (keys may exist but not wired)
OPENAI_API_KEY
POSTMARK_SERVER_TOKEN        # replaces SENDGRID_API_KEY
BATCHDATA_API_KEY
REGRID_API_KEY

# Add before Phase 3
GEMINI_API_KEY
NREL_API_KEY

# Dormant escape hatches (add now, don't use yet)
NEXT_PUBLIC_MAPTILER_API_KEY
RADAR_API_KEY

# Phase 8+
TWILIO_ACCOUNT_SID
TWILIO_AUTH_TOKEN
META_ADS_APP_ID
META_ADS_APP_SECRET

# Remove when migration is confirmed
NEXTBILLION_API_KEY          # after removing components
```

---

## Priority Order

### Sprint 0 (Immediate)
- [ ] Add **Sentry** to `backend/app/main.py` + `frontend/app/layout.tsx`
- [ ] Add **Axiom** for log aggregation
- [ ] Activate **OpenAI GPT-4o** in `backend/app/core/config.py`
- [ ] Remove **NextBillion.ai** components, dep, and Infisical key
- [x] ~~Start Nearmap contract process~~ — **Replaced with Mapbox Static Images API** (token already in Infisical as `MAPBOX_ACCESS_TOKEN`)
- [ ] Add `BATCHDATA_API_KEY`, `REGRID_API_KEY` to Infisical

### Sprint 3 (Before Alert System)
- [ ] Replace **SendGrid** with **Postmark**

### Sprint 5 (Auth)
- [ ] Replace custom JWT sprint with **Clerk**

### Before Production Deploy
- [ ] Migrate database to **Neon**
- [ ] Deploy frontend to **Vercel**
- [ ] Confirm Cloudflare R2 CORS config for PMTiles (`range`, `if-match` headers)

### Phase 3 (AI Pipelines)
- [ ] Add **Hatchet** for multi-step AI workflow orchestration
- [ ] Add **Google Gemini 2.5 Pro** for vision analysis
- [ ] Wire **NREL PVWatts** into SolarFit pipeline
- [ ] Add **OpenTelemetry** instrumentation to FastAPI + Celery

### Phase 4 (NLP Search)
- [ ] Enable **pgvector** on Neon
- [ ] Add **OpenAI text-embedding-3-small** embedding pipeline

### Phase 8+
- [ ] **Meta Ads** audience sync
- [ ] **Twilio SMS** alerts
- [ ] **Follow Up Boss** CRM integration (webhook primitive first)
- [ ] **Stripe** metered billing
- [ ] Evaluate **Temporal** if Hatchet hits Phase 8 batch volume limits

---

## Cost Projections at 10K MAU

| Provider | Monthly Estimate | Notes |
|----------|-----------------|-------|
| Mapbox tiles | ~$1,250/mo | 300K map loads at $5/1K above free tier; evaluate tile swap at 5K MAU |
| Geocodio | ~$60/mo | ~60K geocodes at $1/1K |
| Cloudflare R2 (tiles) | ~$1.26/mo | 3.5M range requests at $0.36/M + $0.79 storage |
| Vercel | ~$20/mo (Pro) | Frontend hosting, no tile bandwidth |
| BatchData | ~$100–200/mo | ~10–20K property enrichment calls at $0.01 |
| Postmark | ~$15/mo | 10K alert emails |
| Sentry | Free | 5K errors/mo free tier |
| Axiom | Free | 1GB/day free tier |
| Hatchet | Free (self-hosted) | MIT licensed; Hatchet Cloud if ops burden becomes an issue |
| Neon | Free → $19/mo | Launch tier free; Pro at production scale |

> Mapbox tiles are the dominant cost driver. The escape hatch to MapTiler/Stadia Maps would reduce this by 60–80% above 5K MAU.
