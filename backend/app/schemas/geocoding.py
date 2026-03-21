"""Pydantic schemas for Geocodio geocoding responses."""
from typing import Optional, List
from pydantic import BaseModel, Field


class AddressComponents(BaseModel):
    """Parsed address components from Geocodio."""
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
    """Geographic coordinates."""
    lat: float
    lng: float


class GeocodingResult(BaseModel):
    """Single geocoding result."""
    address_components: AddressComponents
    formatted_address: str
    location: Location
    accuracy: float = Field(ge=0, le=1)
    accuracy_type: str  # rooftop, parcel, range, zip
    source: Optional[str] = None


class GeocodingResponse(BaseModel):
    """Geocoding API response."""
    input: dict
    results: List[GeocodingResult]


class GeocodingEnrichment(BaseModel):
    """Data enrichment from Geocodio fields."""
    census: Optional[dict] = None
    congressional_districts: Optional[List[dict]] = None
    state_legislative_districts: Optional[dict] = None
    school_districts: Optional[dict] = None
    timezone: Optional[dict] = None
    zip4: Optional[str] = None
    acs_demographics: Optional[dict] = None
    acs_income: Optional[dict] = None
    acs_housing: Optional[dict] = None
    ffiec: Optional[dict] = None


class BatchGeocodeRequest(BaseModel):
    """Request for batch geocoding."""
    addresses: List[str] = Field(..., max_length=10000)
    fields: Optional[List[str]] = None


class BatchGeocodeResponse(BaseModel):
    """Response from batch geocoding."""
    success: int
    failure: int
    results: List[dict]
