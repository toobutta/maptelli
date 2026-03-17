---
name: replicate-ai-models
description: Run computer vision models via Replicate API for RoofIQ and DrivewayPro analysis — faster MVP path than AWS Rekognition
---

# Replicate AI Models

Run computer vision and generative AI models via the Replicate API. Use for RoofIQ, DrivewayPro, and SolarFit analysis pipelines in Maptelli.

## Overview

Replicate offers an HTTP API for discovering, comparing, and running AI models. The platform provides reference documentation at replicate.com/docs, an OpenAPI schema at api.replicate.com/openapi.json, and an MCP server at mcp.replicate.com.

Env var required: `REPLICATE_API_TOKEN`

## Core Workflow

1. Select an appropriate model (use search and collections APIs to compare)
2. Retrieve model metadata and validate input schema
3. Create a prediction request
4. Poll for completion (or use synchronous wait for fast models)
5. Retrieve output before URLs expire (1 hour TTL)

## Model Selection

- Prefer **official models** — they are always running, have stable API interfaces, and predictable output pricing. They are maintained by Replicate staff.
- Community models may have longer cold-start boot times.
- Always check individual model schemas even for popular models — "they change their schemas."
- Use search and collections APIs to find and compare the best models rather than listing everything.

## Execution Methods

- **Async polling**: Create prediction → poll status until `succeeded` or `failed`
- **Synchronous (blocking)**: Use `Prefer: wait` header for fast models
- **Webhook**: Pass `webhook` URL for completion callbacks (best for Celery tasks)

## Best Practices

- Always validate inputs against the model's schema before submitting
- Use HTTPS URLs for file inputs (e.g., satellite imagery stored in S3/R2)
- Fire multiple predictions concurrently when processing batches
- Output URLs expire after **1 hour** — download and persist outputs immediately
- Avoid unnecessary optional parameters

## Maptelli Integration Patterns

### RoofIQ — Roof Segmentation (Celery Task)

```python
# backend/app/tasks/roofiq_tasks.py
import replicate
import os

REPLICATE_API_TOKEN = os.environ["REPLICATE_API_TOKEN"]

@celery_app.task
def run_roofiq_analysis(property_id: str, imagery_url: str):
    """Segment roof area from satellite imagery using Grounded SAM."""
    output = replicate.run(
        "adirik/grounded-sam:latest",
        input={
            "image": imagery_url,
            "prompt": "roof shingles rooftop",
            "box_threshold": 0.3,
            "text_threshold": 0.25,
        }
    )
    # output contains segmentation mask + bounding boxes
    # Parse and store in RoofIQAnalysis
    area_sqft = calculate_area_from_mask(output["mask"])
    store_roofiq_result(property_id, area_sqft, output)
```

### DrivewayPro — Surface Condition

```python
@celery_app.task
def run_drivewaypro_analysis(property_id: str, imagery_url: str):
    """Classify driveway surface condition from aerial imagery."""
    output = replicate.run(
        "adirik/grounded-sam:latest",
        input={
            "image": imagery_url,
            "prompt": "driveway parking surface concrete asphalt",
        }
    )
    condition_score = score_surface_from_mask(output)
    store_drivewaypro_result(property_id, condition_score, output)
```

### SolarFit — Imagery Preprocessing

```python
@celery_app.task
def preprocess_imagery_for_solar(property_id: str, raw_url: str):
    """Enhance satellite imagery before solar panel placement analysis."""
    output = replicate.run(
        "stability-ai/stable-diffusion:latest",
        input={
            "image": raw_url,
            "prompt": "enhance clarity of rooftop aerial satellite view",
            "strength": 0.3,
        }
    )
    enhanced_url = output[0]
    # Download immediately — expires in 1 hour
    persist_to_storage(property_id, "solar_enhanced", enhanced_url)
```

## Async Pattern with Webhook

```python
import replicate

prediction = replicate.predictions.create(
    model="adirik/grounded-sam",
    input={"image": imagery_url, "prompt": "roof"},
    webhook=f"{settings.BACKEND_URL}/api/v1/webhooks/replicate",
    webhook_events_filter=["completed"],
)
# Store prediction.id → property_id mapping in Redis for webhook handler
```

## Cost Considerations

- Replicate charges per-second of GPU runtime
- Official models start faster (lower cold-start cost)
- Batch similar predictions to avoid repeated cold starts
- For MVP: cheaper than AWS Rekognition at low volumes; re-evaluate at scale

## References

- Docs: https://replicate.com/docs
- Python client: `pip install replicate`
- API schema: https://api.replicate.com/openapi.json
