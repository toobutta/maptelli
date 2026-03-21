"""
Geocoding service with Geocodio primary + HERE fallback.
Supports forward/reverse geocoding and data enrichment.
"""
from typing import Optional, List
import httpx
from app.core.config import settings


class GeocodingService:
    """Geocodio-based geocoding with HERE fallback."""
    
    BASE_URL = "https://api.geocod.io/v1.11"
    
    def __init__(self, api_key: Optional[str] = None, here_api_key: Optional[str] = None):
        self.api_key = api_key or settings.GEOCODIO_API_KEY
        self.here_api_key = here_api_key or settings.HERE_API_KEY
    
    async def geocode(
        self,
        address: str,
        fields: Optional[List[str]] = None,
        country: str = "USA"
    ) -> dict:
        """
        Forward geocode an address to lat/lng with optional enrichment.
        
        Args:
            address: Street address to geocode
            fields: Optional list of enrichment fields (census, cd, stateleg, etc.)
            country: Country code (USA, Canada, Mexico)
        
        Returns:
            Geocodio response dict with results
        """
        if not self.api_key:
            raise ValueError("GEOCODIO_API_KEY not configured")
        
        params = {
            "q": address,
            "api_key": self.api_key,
            "country": country if country != "USA" else None
        }
        # Remove None values
        params = {k: v for k, v in params.items() if v is not None}
        
        if fields:
            params["fields"] = ",".join(fields)
        
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(f"{self.BASE_URL}/geocode", params=params)
            response.raise_for_status()
            return response.json()
    
    async def geocode_batch(
        self,
        addresses: List[str],
        fields: Optional[List[str]] = None
    ) -> dict:
        """
        Batch geocode up to 10,000 addresses.
        
        Args:
            addresses: List of addresses to geocode
            fields: Optional enrichment fields
        
        Returns:
            Batch geocoding results
        """
        if not self.api_key:
            raise ValueError("GEOCODIO_API_KEY not configured")
        
        if len(addresses) > 10000:
            raise ValueError("Maximum 10,000 addresses per batch request")
        
        # Geocodio batch uses individual requests in a POST body
        requests = [{"q": addr} for addr in addresses]
        
        params = {"api_key": self.api_key}
        if fields:
            params["fields"] = ",".join(fields)
        
        async with httpx.AsyncClient(timeout=120.0) as client:
            response = await client.post(
                f"{self.BASE_URL}/geocode",
                params=params,
                json={"requests": requests}
            )
            response.raise_for_status()
            return response.json()
    
    async def reverse_geocode(
        self,
        lat: float,
        lng: float,
        fields: Optional[List[str]] = None
    ) -> dict:
        """
        Reverse geocode coordinates to address.
        
        Args:
            lat: Latitude
            lng: Longitude
            fields: Optional enrichment fields
        
        Returns:
            Geocodio response with matching addresses
        """
        if not self.api_key:
            raise ValueError("GEOCODIO_API_KEY not configured")
        
        params = {
            "q": f"{lat},{lng}",
            "api_key": self.api_key
        }
        
        if fields:
            params["fields"] = ",".join(fields)
        
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(f"{self.BASE_URL}/geocode", params=params)
            response.raise_for_status()
            return response.json()
    
    async def geocode_with_fallback(
        self,
        address: str,
        fields: Optional[List[str]] = None
    ) -> dict:
        """
        Geocode using Geocodio, fallback to HERE on low confidence.
        
        Args:
            address: Address to geocode
            fields: Enrichment fields
        
        Returns:
            Geocoding result with confidence >= 0.8, otherwise falls back to HERE
        """
        try:
            result = await self.geocode(address, fields)
            
            # Check confidence
            if result.get("results") and len(result["results"]) > 0:
                accuracy = result["results"][0].get("accuracy", 0)
                if accuracy >= 0.8:
                    return result
                
                # Low confidence - try HERE fallback
                if self.here_api_key:
                    return await self._here_geocode_fallback(address)
            
            return result
            
        except Exception:
            # Geocodio failed - try HERE
            if self.here_api_key:
                return await self._here_geocode_fallback(address)
            raise
    
    async def _here_geocode_fallback(self, address: str) -> dict:
        """Fallback to HERE geocoding API."""
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(
                "https://geocode.search.hereapi.com/v1/geocode",
                params={"q": address, "apiKey": self.here_api_key}
            )
            response.raise_for_status()
            data = response.json()
            
            # Transform HERE response to Geocodio-like format
            if data.get("items"):
                item = data["items"][0]
                position = item["position"]
                return {
                    "input": {"formatted_address": item.get("title", address)},
                    "results": [{
                        "address_components": {
                            "city": item.get("address", {}).get("city"),
                            "state": item.get("address", {}).get("state"),
                            "country": item.get("address", {}).get("countryCode")
                        },
                        "formatted_address": item.get("title", address),
                        "location": {
                            "lat": position["lat"],
                            "lng": position["lng"]
                        },
                        "accuracy": 0.7,  # HERE doesn't provide confidence scores
                        "accuracy_type": "rooftop",
                        "source": "HERE"
                    }]
                }
            
            return {"input": {}, "results": []}


# Singleton instance
geocoding_service = GeocodingService()
