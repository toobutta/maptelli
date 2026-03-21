---
name: geocoding
description: Geocodio geocoding integration for Maptelli — forward/reverse geocoding, batch processing, data enrichment (Census, Congressional districts, FFIEC), with HERE as fallback provider
allowed-tools: Read, Write, Edit, Bash, Glob, Grep, WebFetch
model: inherit
---

# Geocoding Skill

## Mission

Integrate Geocodio as Maptelli's primary geocoding provider for US/Canada/Mexico addresses, with HERE as fallback. Geocodio provides superior data enrichment for property intelligence (Census ACS, Congressional districts, FFIEC) at competitive pricing.

## Current State

| Item | Status |
|------|--------|
| `GEOCODIO_API_KEY` in config | Missing |
| `HERE_API_KEY` in config | Missing |
| `GeocodingService` | Missing |
| Geocoding API routes | Missing |

## Capabilities

### Geocodio Features
- **Forward geocoding**: Address to lat/lng (rooftop accuracy)
- **Reverse geocoding**: Lat/lng to address
- **Batch geocoding**: Up to 10,000 addresses per request
- **Data enrichment**: Census ACS demographics, Congressional districts, FFIEC, school districts, timezones
- **Coverage**: US, Canada, Mexico

### HERE Fallback
- Global coverage (200+ countries)
- Used when Geocodio fails or returns low confidence

---

## 5-Step Implementation

### Step 1: Add API Keys to Config

Add to `backend/app/core/config.py`:

```python
# Geocoding
GEOCODIO_API_KEY: Optional[str] = None
HERE_API_KEY: Optional[str] = None
```

### Step 2: Create Geocoding Service

Create `backend/app/services/geocoding_service.py`:

```python
"""
Geocoding service with Geocodio primary + HERE fallback.
Supports forward/reverse geocoding and data enrichment.
"""
from typing import Optional
import httpx
from app.core.config import settings


class GeocodingService:
    BASE_URL = "https://api.geocod.io/v1.11"
    
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or settings.GEOCODIO_API_KEY
    
    async def geocode(
        self,
        address: str,
        fields: Optional[list[str]] = None,
        country: str = "USA"
    ) -> dict:
        """Forward geocode an address to lat/lng with optional enrichment."""
        if not self.api_key:
            raise ValueError("GEOCODIO_API_KEY not configured")
        
        params = {"q": address, "api_key": self.api_key, "country": country}
        if fields:
            params["fields"] = ",".join(fields)
        
        async with httpx.AsyncClient() as client:
            response = await client.get(f"{self.BASE_URL}/geocode", params=params)
            response.raise_for_status()
            return response.json()
    
    async def geocode_batch(
        self,
        addresses: list[str],
        fields: Optional[list[str]] = None
    ) -> dict:
        """Batch geocode up to 10,000 addresses."""
        if not self.api_key:
            raise ValueError("GEOCODIO_API_KEY not configured")
        
        data = {"requests": [{"q": addr} for addr in addresses]}
        params = {"api_key": self.api_key}
        if fields:
            params["fields"] = ",".join(fields)
        
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{self.BASE_URL}/geocode",
                params=params,
                json=data
            )
            response.raise_for_status()
            return response.json()
    
    async def reverse_geocode(
        self,
        lat: float,
        lng: float,
        fields: Optional[list[str]] = None
    ) -> dict:
        """Reverse geocode coordinates to address."""
        if not self.api_key:
            raise ValueError("GEOCODIO_API_KEY not configured")
        
        params = {
            "q": f"{lat},{lng}",
            "api_key": self.api_key
        }
        if fields:
            params["fields"] = ",".join(fields)
        
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{self.BASE_URL}/geocode",
                params=params
            )
            response.raise_for_status()
            return response.json()


# Singleton instance
geocoding_service = GeocodingService()
```

### Step 3: Create Pydantic Schemas

Create `backend/app/schemas/geocoding.py`:

```python
"""Pydantic schemas for geocoding responses."""
from typing import Optional
from pydantic import BaseModel, Field


class AddressComponents(BaseModel):
    number: str
    predirectional: Optional[str] = None
    street: str
    suffix: Optional[str] = None
    formatted_street: str
    city: Optional[str] = None
    county: Optional[str] = None
    state: Optional[str] = None
    zip: Optional[str] = None
    country: str = "US"


class Location(BaseModel):
    lat: float
    lng: float


class GeocodingResult(BaseModel):
    address_components: AddressComponents
    formatted_address: str
    location: Location
    accuracy: float = Field(ge=0, le=1)
    accuracy_type: str  # rooftop, parcel, range, zip
    source: Optional[str] = None


class GeocodingResponse(BaseModel):
    input: dict
    results: list[GeocodingResult]


class CensusData(BaseModel):
    """Census ACS enrichment data."""
    fips: Optional[str] = None
    census_year: Optional[int] = None
    population: Optional[int] = None
    median_income: Optional[int] = None
    median_age: Optional[float] = None


class CongressionalDistrict(BaseModel):
    """Congressional district info."""
    district: str
    congress_number: int
    congress_years: str
    current_legislators: Optional[list[dict]] = None


class GeocodingWithEnrichment(GeocodingResponse):
    """Geocoding result with data enrichment."""
    fields: Optional[dict] = None  # Census, Congressional districts, FFIEC, etc.
```

### Step 4: Create API Routes

Create `backend/app/api/v1/geocoding.py`:

```python
"""Geocoding API routes."""
from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from app.schemas.geocoding import GeocodingResponse, GeocodingWithEnrichment
from app.services.geocoding_service import geocoding_service

router = APIRouter(prefix="/geocoding", tags=["geocoding"])


@router.get("/geocode", response_model=GeocodingResponse)
async def geocode_address(
    address: str = Query(..., description="Address to geocode"),
    country: str = Query("USA", description="Country: USA, Canada, or Mexico"),
    fields: Optional[str] = Query(
        None,
        description="Comma-separated enrichment fields: census, cd, stateleg, school, timezone, etc."
    )
):
    """Forward geocode an address to lat/lng coordinates."""
    try:
        field_list = fields.split(",") if fields else None
        result = await geocoding_service.geocode(address, field_list, country)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/reverse", response_model=GeocodingResponse)
async def reverse_geocode(
    lat: float = Query(..., description="Latitude"),
    lng: float = Query(..., description="Longitude"),
    fields: Optional[str] = Query(None, description="Enrichment fields")
):
    """Reverse geocode coordinates to an address."""
    try:
        field_list = fields.split(",") if fields else None
        result = await geocoding_service.reverse_geocode(lat, lng, field_list)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/batch", response_model=dict)
async def batch_geocode(
    addresses: list[str],
    fields: Optional[str] = Query(None, description="Enrichment fields")
):
    """Batch geocode up to 10,000 addresses."""
    if len(addresses) > 10000:
        raise HTTPException(status_code=400, detail="Max 10,000 addresses per batch")
    
    try:
        field_list = fields.split(",") if fields else None
        result = await geocoding_service.geocode_batch(addresses, field_list)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
```

### Step 5: Register Routes

Add to `backend/app/main.py`:

```python
from app.api.v1.geocoding import router as geocoding_router

app.include_router(geocoding_router, prefix=settings.API_V1_STR)
```

---

## Available Enrichment Fields

| Field | Description | Use Case |
|-------|-------------|----------|
| `census` | Census block, tract, FIPS, MSA/CSA | Demographics |
| `cd` | Congressional district | Political data |
| `stateleg` | State legislative districts | Political data |
| `school` | School districts | Education data |
| `timezone` | Timezone information | Scheduling |
| `zip4` | USPS ZIP+4 | Postal validation |
| `acs-demographics` | ACS race, age, ethnicity | Property analytics |
| `acs-income` | ACS income data | Property valuation |
| `acs-housing` | ACS housing characteristics | Property analytics |
| `ffiec` | FFIEC mortgage data | Lending compliance |

---

## Cost Comparison

| Provider | Free Tier | Per 1K |
|----------|-----------|--------|
| **Geocodio** | 2,500/day | $1.00 |
| HERE | 30,000/month | ~$0.72 |

Geocodio is recommended for:
- US/Canada/Mexico focus
- Property intelligence enrichment needs
- High-volume batch processing

HERE fallback for:
- International addresses
- Low confidence Geocodio results

---

## Environment Variables

```bash
# Backend .env
GEOCODIO_API_KEY=  # Required for geocoding
HERE_API_KEY=       # Optional fallback
```

Add to Infisical:
```bash
npx @infisical/cli secrets set GEOCODIO_API_KEY="your-key" --env=development
```
