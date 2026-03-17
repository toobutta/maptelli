---
name: firecrawl-scraper
description: Scrape county permit portals, real estate listings, and government data sources using Firecrawl — for PermitScope and property data integration
---

# Firecrawl Scraper

Web scraping for PermitScope, property data enrichment, and county portal data extraction. Firecrawl handles static pages and JS-rendered SPAs alike.

## Overview

Firecrawl CLI enables web scraping, searching, and browser automation with output optimized for LLM processing. Use it to scrape county permit portals (most lack APIs), supplement ATTOM property data, and feed PermitScope's `recent_permits` JSONB column.

## Core Commands

| Command | When to Use |
|---------|-------------|
| `search` | Find pages on a topic without a specific URL |
| `scrape` | Extract content from a known URL |
| `map` | Locate specific subpages within a site |
| `crawl` | Bulk extract multiple pages from a site section |
| `browser` | Interact with pages requiring clicks, forms, or pagination |
| `download` | Save entire sites as local files |

## Usage Pattern

1. Start with `search` for discovery
2. Use `scrape` for single known pages
3. Escalate to `browser` when content requires clicks, form fills, pagination, or login
4. Use `crawl` for bulk extraction from a site section

## Best Practices

- Quote URLs in commands — shell interprets `?` and `&` as special characters
- Store results in `.firecrawl/` directory using `-o` flag
- Check authentication status via `firecrawl --status` and monitor remaining credits before large operations
- Run independent operations in parallel up to the concurrency limit
- Avoid re-scraping URLs already fetched by `search --scrape`
- Use naming conventions like `.firecrawl/search-{query}.json`
- For large output files, use `grep` or `head` for incremental access — avoid reading entire files at once

## Maptelli Integration Patterns

### PermitScope — County Permit Portal Scraping

```python
# backend/app/tasks/permitscope_tasks.py
import subprocess
import json
from pathlib import Path

@celery_app.task
def scrape_county_permits(property_id: str, county: str, address: str):
    """Scrape county permit portal for recent permit activity."""

    # Step 1: Search for the county permit portal page
    search_result = subprocess.run([
        "firecrawl", "search",
        f"{county} county building permits {address}",
        "-o", f".firecrawl/permits-{property_id}.json",
        "--scrape"
    ], capture_output=True, text=True)

    # Step 2: Scrape known portal URL if available
    portal_url = get_county_portal_url(county)
    if portal_url:
        subprocess.run([
            "firecrawl", "scrape",
            f'"{portal_url}/search?address={address}"',
            "--formats", "json",
            "-o", f".firecrawl/permit-detail-{property_id}.json"
        ], capture_output=True, text=True)

    # Step 3: Parse and normalize to Maptelli permit schema
    permits = parse_permit_output(f".firecrawl/permit-detail-{property_id}.json")
    store_permitscope_result(property_id, permits)


def parse_permit_output(filepath: str) -> list[dict]:
    """Normalize scraped permit data to PermitScope schema."""
    with open(filepath) as f:
        raw = json.load(f)

    return [
        {
            "permit_number": p.get("permit_number") or p.get("id"),
            "permit_type": p.get("type") or p.get("permit_type"),
            "status": p.get("status"),
            "issue_date": p.get("issue_date") or p.get("issued"),
            "description": p.get("description") or p.get("work_description"),
            "contractor": p.get("contractor"),
            "valuation": p.get("valuation") or p.get("estimated_cost"),
        }
        for p in raw.get("permits", raw.get("results", []))
    ]
```

### Browser Automation for Login-Required Portals

```python
@celery_app.task
def scrape_authenticated_portal(property_id: str, portal_url: str):
    """Handle permit portals requiring login or JS interaction."""
    # Use browser command for click/form-fill flows
    subprocess.run([
        "firecrawl", "browser",
        f'"{portal_url}"',
        "--action", "click:#search-btn",
        "--wait", "2000",
        "-o", f".firecrawl/browser-{property_id}.json"
    ], capture_output=True, text=True)
```

### Property Data Enrichment

```python
@celery_app.task
def enrich_property_from_listing_sites(property_id: str, address: str):
    """Supplement ATTOM data with public listing site data."""
    # Map the site first to find relevant subpages
    subprocess.run([
        "firecrawl", "map",
        "https://www.zillow.com",
        "--search", f'"{address}"',
        "-o", f".firecrawl/map-{property_id}.json"
    ], capture_output=True, text=True)

    # Then scrape the specific property page
    property_url = extract_property_url(f".firecrawl/map-{property_id}.json")
    if property_url:
        subprocess.run([
            "firecrawl", "scrape",
            f'"{property_url}"',
            "--formats", "json",
            "-o", f".firecrawl/listing-{property_id}.json"
        ], capture_output=True, text=True)
```

## Rate Limiting & Compliance

- Respect `robots.txt` on all target sites
- Default to **1 request/second** for county portals
- Monitor credit usage: `firecrawl --status`
- Cache scraped results in Redis (TTL: 24h for permit data, 1h for listings)
- Store raw output before parsing — useful for debugging schema changes

## PermitScope Schema (target output)

```python
# Maps to PermitScopeAnalysis.recent_permits JSONB column
permit_schema = {
    "permit_number": str,
    "permit_type": str,          # "electrical", "plumbing", "roofing", etc.
    "status": str,               # "issued", "finaled", "expired", "pending"
    "issue_date": str,           # ISO date
    "description": str,
    "contractor": str | None,
    "valuation": float | None,   # estimated job cost
}
```

## Installation

```bash
npm install -g firecrawl-cli
# or
pip install firecrawl-py
```

API key env var: `FIRECRAWL_API_KEY`
