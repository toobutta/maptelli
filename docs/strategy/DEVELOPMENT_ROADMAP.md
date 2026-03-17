# Maptelli Development Roadmap

Phased roadmap from current state (property mapping MVP) to full geo-intelligence platform.
Each phase builds on the previous. Edge camera processing is the final phase.

---

## Phase 1: Core Platform (Current)

**Status: In Progress**

The foundation: interactive property mapping, territory management, and basic integrations.

### Delivered
- Next.js frontend with MapLibre GL JS + Deck.gl
- FastAPI backend with PostgreSQL/PostGIS
- Property search, filtering, and detail views
- Territory drawing and management
- Saved searches
- Google Ads audience integration
- Celery task queue for async jobs
- Redis caching layer

### Remaining
- Real-time property data integration (Enhancement 1 from DEVELOPMENT_PLAN.md)
- Property comparison tool polish
- Bulk import pipeline hardening
- Alert system with email notifications (SendGrid)
- Authentication and authorization (JWT)
- API rate limiting and input validation

---

## Phase 2: Residential Intelligence Products

**HomeScope suite** - Parcel-level property intelligence.

### RoofIQ
- Roof condition scoring from aerial/satellite imagery
- Roof age estimation and material detection
- Geometry extraction (area, pitch, orientation)

### SolarFit
- South-facing area calculation
- Shade index from LiDAR/imagery
- Annual insolation estimation (kWh/m²/year)
- Utility rebate zone matching
- Payback period calculator

### DrivewayPro
- Driveway and hardscape condition analysis
- Surface material detection
- Area measurement

### StormShield
- NOAA storm footprint integration
- Post-storm property condition scoring
- Contractor routing for likely-loss parcels

---

## Phase 3: Commercial Intelligence Products

### LotWatch
- Parking occupancy analytics
- Drive-thru queue length and wait time metrics
- Curbside pickup monitoring
- Hourly turnover rates
- Competitor benchmarking index

### TradeZone AI
- Site selection scoring
- Cannibalization analysis
- Market potential modeling
- Demographic overlay

### GeoPulse
- Construction activity detection from satellite imagery
- Weekly change detection (Sentinel-2 / aerial)
- New development tracking

### SurgeRadar
- Event-driven demand forecasting
- Weather impact modeling
- Staffing and promotion recommendations

### PermitScope
- Building permit data ingestion
- Competitor opening early-warning (permits + hiring signals)
- 90-180 day prediction window

---

## Phase 4: Signal API and Data Platform

Public API for programmatic access to all intelligence products.

### API Design
- RESTful Signal API with OAuth 2.0 (client credentials)
- Temporal and spatial query filters
- Configurable rollups (5min, 15min, 1h, daily)
- Provenance tracking on every data point
- Quality scoring (0-1) on all metrics
- Confidence intervals on predictions

### Audience Export
- Filtered property audience creation
- Google Ads Customer Match export
- Hashed PII for privacy compliance

### Alert System
- Threshold-based alerts (metric > value for duration)
- Webhook, Slack, Teams, email channels
- False positive rate tracking

### Data Infrastructure
- ClickHouse for time-series analytics (10k+ events/sec)
- PostGIS for spatial queries (100k+ parcels)
- Kafka for event streaming
- Valkey (Redis fork) for caching

---

## Phase 5: Satellite and Aerial Imagery Pipeline

Batch processing for imagery-based intelligence.

### Satellite Integration
- Sentinel-2 imagery ingestion (free, 10m resolution)
- Google Earth Engine integration for computed indices
- Weekly refresh cadence
- Change detection (ChangeFormer / Raster-Vision)

### Aerial Imagery
- High-resolution aerial photo processing
- Parcel-level feature extraction
- Roof geometry and condition from orthophotos

### Processing Pipeline
- Dagster orchestration for batch jobs
- SeaweedFS for imagery tile storage
- Model versioning and lineage tracking

---

## Phase 6: Edge Camera Processing

**Final phase** - Real-time computer vision from on-site cameras.

### Edge Hardware
- NVIDIA Jetson Orin Nano devices
- RTSP/WebRTC camera feed ingestion
- On-device inference (<100ms per frame)

### Computer Vision Models
- PP-YOLOE / YOLO11 for object detection (vehicles, people)
- ByteTrack for multi-object tracking
- TensorRT FP16 optimization

### Privacy Pipeline
- On-device face and license plate redaction (>95% accuracy)
- Aggregation by default (no raw video leaves edge)
- Configurable data retention policies
- Privacy-by-design architecture

### Stream Processing
- MQTT broker (Eclipse Mosquitto) for edge-to-cloud
- Kafka for message ingestion
- Apache Beam/Flink for stream processing
- Sub-10-second end-to-end latency (camera to metric)

### Monitoring
- Prometheus metrics and alerting
- Grafana/Superset dashboards
- OpenSearch for log aggregation
- Jaeger for distributed tracing

---

## Cross-Cutting Concerns (All Phases)

| Concern | Approach |
|---------|----------|
| **Security** | OWASP top 10, dependency scanning, secret management |
| **Testing** | pytest (backend), Jest/Vitest (frontend), 80%+ coverage |
| **CI/CD** | GitHub Actions, Docker builds, Terraform deploys |
| **Observability** | Structured logging, metrics, tracing |
| **Documentation** | OpenAPI spec auto-generated, integration guides maintained |

---

## Reference

Detailed specs for each phase live in:
- `docs/roadmap/` - Product vision docs (Mintlify format)
- `docs/planning/` - Implementation plans and development guides
- `docs/integration/` - Third-party integration guides
- `docs/research/` - API research and platform analysis
