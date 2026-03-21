"""Geocoding API routes."""
from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from app.services.geocoding_service import geocoding_service

router = APIRouter(prefix="/geocoding", tags=["geocoding"])


class BatchGeocodeRequest(BaseModel):
    addresses: list[str]
    fields: Optional[list[str]] = None


@router.get("/geocode")
async def geocode_address(
    address: str = Query(..., description="Address to geocode"),
    country: str = Query("USA", description="Country: USA, Canada, or Mexico"),
    fields: Optional[str] = Query(
        None,
        description="Comma-separated enrichment fields: census, cd, stateleg, school, timezone, acs-demographics, etc."
    ),
    fallback: bool = Query(True, description="Use HERE fallback on low confidence")
):
    """
    Forward geocode an address to lat/lng coordinates.
    
    Enrichment fields available:
    - census: Census block, tract, FIPS, MSA/CSA
    - cd: Congressional district
    - stateleg: State legislative districts
    - school: School districts
    - timezone: Timezone information
    - zip4: USPS ZIP+4
    - acs-demographics: ACS race, age, ethnicity
    - acs-income: ACS income data
    - acs-housing: ACS housing characteristics
    - ffiec: FFIEC mortgage data
    """
    try:
        field_list = fields.split(",") if fields else None
        
        if fallback:
            result = await geocoding_service.geocode_with_fallback(address, field_list)
        else:
            result = await geocoding_service.geocode(address, field_list, country)
        
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Geocoding failed: {str(e)}")


@router.get("/reverse")
async def reverse_geocode(
    lat: float = Query(..., description="Latitude"),
    lng: float = Query(..., description="Longitude"),
    fields: Optional[str] = Query(None, description="Enrichment fields")
):
    """
    Reverse geocode coordinates to an address.
    
    Returns the closest matching address for the given lat/lng.
    """
    try:
        field_list = fields.split(",") if fields else None
        result = await geocoding_service.reverse_geocode(lat, lng, field_list)
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Reverse geocoding failed: {str(e)}")


@router.post("/batch")
async def batch_geocode(request: BatchGeocodeRequest):
    """
    Batch geocode up to 10,000 addresses.
    
    Request body:
    - addresses: List of addresses to geocode
    - fields: Optional enrichment fields
    
    Returns results with success/failure counts.
    """
    addresses = request.addresses
    fields = request.fields
    
    if len(addresses) > 10000:
        raise HTTPException(
            status_code=400, 
            detail="Maximum 10,000 addresses per batch request"
        )
    
    try:
        result = await geocoding_service.geocode_batch(addresses, fields)
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Batch geocoding failed: {str(e)}")
