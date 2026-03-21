# Maptelli — Development Roadmap (Backlog)

> **Last Updated**: 2026-03-19
> **Status**: Backlog — phases move to `Dev_Workstream.md` when development begins

This contains all planned but not-yet-active development phases. Items are prioritized top-down. When a phase is ready to start, move it to `Dev_Workstream.md` with detailed subtasks.

---

## Agent Modes (Product Offering)

**Depends on**: MVP complete (map features, property visualization, territory intelligence all built, auth implemented)
**Estimated effort**: 2–3 weeks
**Note**: Agent Modes is a **product offering**, not a development task. The underlying map features it surfaces must exist first. Moved here from active workstream on 2026-03-19.

### Mode Switcher
- Agent mode dropdown in top bar (Roofer/Solar, Driveway, City/Inspector, Investor, HOA)
- Mode-specific layer presets and color coding
- Mode-specific default filters
- Persist selected mode in Zustand store

---

## Phase 3: AI Product Pipelines — Residential Intelligence

**Depends on**: MVP complete (map UI, tests, auth) + property detail tabs
**Estimated effort**: 6–8 weeks
**Source**: `docs/strategy/DEVELOPMENT_ROADMAP.md` Phase 2, `docs/strategy/AI_DEVELOPMENT_STRATEGY.md` Agents 6–9

### 3.1 SolarFit Pipeline
- NREL PVWatts API integration for annual insolation
- South-facing area calculation from roof geometry
- Shade index estimation (LiDAR/imagery)
- Utility rebate zone matching
- Payback period calculator
- Store results in existing `SolarFitAnalysis` model
- Wire to `/api/v1/properties/solarfit/{id}` endpoint

### 3.2 StormShield Data Pipeline
- NOAA Storm Events API integration (free data)
- Post-storm property condition scoring
- Storm footprint overlay on map
- Contractor routing for likely-loss parcels

### 3.3 RoofIQ Computer Vision Pipeline
- Satellite/aerial imagery source (Google Maps Static API or Nearmap)
- Roof condition inference (AWS Rekognition Custom Labels or fine-tuned CLIP)
- Roof age estimation and material detection
- Geometry extraction (area, pitch, orientation)
- Store results in existing `RoofIQAnalysis` model

### 3.4 DrivewayPro Analysis Pipeline
- Surface material detection from imagery
- Crack severity classification
- Area measurement
- Sealing/repair recommendation engine
- Store results in existing `DrivewayProAnalysis` model

### 3.5 PermitScope Integration
- OpenPermit.org building permit data ingestion
- Competitor opening early-warning (permits + hiring signals)
- Permit activity timeline per property
- 90–180 day prediction window
- Store results in existing `PermitScopeAnalysis` model

---

## Phase 4: AI Search & NLP

**Depends on**: Phase 1 (auth), Phase 2 (map canvas)
**Estimated effort**: 1–2 weeks
**Source**: `docs/integration/CONSOLIDATED_ROADMAP.md` Phase 4

### 4.1 Natural Language Search
- `POST /api/v1/properties/search/natural` endpoint
- Claude structured output for intent parsing
- Filter extraction from natural language queries
- `cmdk` command palette replacing current search bar

### 4.2 Filter Chips
- Active constraints shown as removable chips above map
- Bidirectional sync between NLP and manual filters

---

## Phase 5: Route Builder & Field Mode

**Depends on**: Phase 2 (territory intelligence), Mapbox MCP
**Estimated effort**: 2–3 weeks
**Source**: `docs/integration/CONSOLIDATED_ROADMAP.md` Phase 5, `docs/planning/route-optimization-implementation-plan.md`

### 5.1 Core Route Optimization
- Mapbox Matrix API integration (via MCP server)
- Route polyline overlay with numbered waypoints
- Estimated drive time + stop count
- Vehicle constraint support (commercial profiles)

### 5.2 Route Export
- Google Maps link generation
- Apple Maps link generation
- CSV waypoint export

### 5.3 Field Mode (Mobile)
- Swipe-up property card
- "I'm Here" GPS centering button
- Route progress tracker

### 5.4 Advanced Routing (Future)
- OSRM self-hosted engine ($0 ongoing cost)
- pgRouting for complex optimization
- Distance matrix with Redis caching
- Geofencing via PostGIS
- AI-powered ETA prediction

---

## Phase 6: City/Inspector Mode

**Depends on**: Phase 2 (agent mode), Phase 3.5 (PermitScope)
**Estimated effort**: 1–2 weeks
**Source**: `docs/integration/CONSOLIDATED_ROADMAP.md` Phase 6

### 6.1 Permit Tracking
- Permit activity heatmap with date range filter
- Jurisdiction territory with boundary auto-snap
- Permit status workflow (Open → Inspected → Closed)

### 6.2 Inspector Routes
- Auto-generated route from filtered violations
- Priority ordering by severity/age

---

## Phase 7: Commercial Intelligence Products

**Depends on**: Phase 3 (residential AI proven)
**Estimated effort**: 8–12 weeks
**Source**: `docs/strategy/DEVELOPMENT_ROADMAP.md` Phase 3

### 7.1 LotWatch
- Parking occupancy analytics from imagery
- Drive-thru queue length and wait time metrics
- Hourly turnover rates
- Competitor benchmarking index

### 7.2 TradeZone AI
- Site selection scoring model
- Cannibalization analysis
- Market potential modeling
- Demographic overlay (Census Bureau MCP)

### 7.3 GeoPulse
- Construction activity detection from Sentinel-2 imagery
- Weekly change detection pipeline
- New development tracking alerts

### 7.4 SurgeRadar
- Event-driven demand forecasting
- Weather impact modeling
- Staffing and promotion recommendations

---

## Phase 8: Signal API & Data Platform

**Depends on**: Phase 3+ (AI products generating data)
**Estimated effort**: 4–6 weeks
**Source**: `docs/strategy/DEVELOPMENT_ROADMAP.md` Phase 4

### 8.1 Public REST API
- OAuth 2.0 (client credentials) for API consumers
- Temporal and spatial query filters
- Configurable rollups (5min, 15min, 1h, daily)
- Provenance tracking and quality scoring on all data points

### 8.2 Advanced Audience Export
- Filtered property audience creation
- Google Ads Customer Match export (extend existing)
- Hashed PII for privacy compliance

### 8.3 Multi-Channel Alerts
- Webhook, Slack, Teams, email channels
- Threshold-based alerts (metric > value for duration)
- False positive rate tracking

### 8.4 Data Infrastructure Upgrades
- ClickHouse for time-series analytics (10k+ events/sec)
- Kafka for event streaming
- Enhanced PostGIS indexing (100k+ parcels)

---

## Phase 9: Satellite & Aerial Imagery Pipeline

**Depends on**: Phase 3 (AI products), Phase 8 (data platform)
**Estimated effort**: 6–8 weeks
**Source**: `docs/strategy/DEVELOPMENT_ROADMAP.md` Phase 5

### 9.1 Satellite Integration
- Sentinel-2 imagery ingestion (free, 10m resolution)
- Google Earth Engine integration for computed indices
- Weekly refresh cadence

### 9.2 Change Detection
- ChangeFormer / Raster-Vision models
- Automated alerting on significant changes

### 9.3 Processing Pipeline
- Dagster orchestration for batch jobs
- SeaweedFS for imagery tile storage
- Model versioning and lineage tracking

---

## Phase 10: Edge Camera Processing

**Depends on**: All prior phases
**Estimated effort**: 8–12 weeks
**Source**: `docs/strategy/DEVELOPMENT_ROADMAP.md` Phase 6

### 10.1 Edge Hardware
- NVIDIA Jetson Orin Nano deployment
- RTSP/WebRTC camera feed ingestion
- On-device inference (<100ms per frame)

### 10.2 Computer Vision Models
- PP-YOLOE / YOLO11 for object detection
- ByteTrack for multi-object tracking
- TensorRT FP16 optimization

### 10.3 Privacy Pipeline
- On-device face and license plate redaction (>95% accuracy)
- Aggregation by default (no raw video leaves edge)
- Configurable data retention policies

### 10.4 Stream Processing
- MQTT broker (Eclipse Mosquitto) edge-to-cloud
- Kafka message ingestion
- Apache Beam/Flink stream processing
- Sub-10-second end-to-end latency

### 10.5 Monitoring
- Prometheus metrics and alerting
- Grafana/Superset dashboards
- OpenSearch log aggregation
- Jaeger distributed tracing

---

## Infrastructure Backlog (Parallel Track)

These can be worked on independently of feature phases.

### PMTiles Tile Server
- Generate PMTiles from OpenStreetMap data
- Upload to Cloudflare R2 (free 100GB tier)
- Configure CDN URL in frontend
- Tile refresh pipeline

### Docker Compose Local Stack
- PostgreSQL/PostGIS + Redis + Celery worker/beat
- Frontend dev server
- Single `docker-compose up` for full stack

### CI/CD Pipeline Hardening
- GitHub Actions: lint, test, type-check, build
- Docker image builds on merge to main
- Terraform plan on PR, apply on merge
- Staging environment auto-deploy

---

## Cross-Cutting Concerns (All Phases)

| Concern | Approach |
|---------|----------|
| Security | OWASP top 10, dependency scanning, secret management |
| Testing | pytest (backend), Jest (frontend), 80%+ coverage target |
| CI/CD | GitHub Actions, Docker builds, Terraform deploys |
| Observability | Structured logging, metrics, tracing |
| Documentation | OpenAPI auto-generated, integration guides maintained |

---

*Consolidated from: `docs/strategy/DEVELOPMENT_ROADMAP.md`, `docs/strategy/AI_DEVELOPMENT_STRATEGY.md`, `docs/integration/CONSOLIDATED_ROADMAP.md`, `docs/planning/DEVELOPMENT_PLAN.md`, `docs/planning/route-optimization-implementation-plan.md`*
