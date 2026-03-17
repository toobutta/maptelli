---
name: ai-property-analysis
description: AI-powered property analysis skill for Maptelli covering natural language search, property intelligence pipelines (RoofIQ, SolarFit), and structured output with Claude.
version: 1.0.0
---

# AI Property Analysis Skill

## AI Integration Stack

- **LLM**: Anthropic Claude (claude-sonnet-4-6) - preferred for structured output
- **SDK**: Vercel AI SDK + Anthropic SDK
- **Structured Output**: Zod schemas for type-safe responses

## Natural Language Property Search

### Query Parsing

Transform natural language queries into `PropertyFilters`:

```typescript
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';

const PropertyFiltersSchema = z.object({
  min_price: z.number().optional(),
  max_price: z.number().optional(),
  min_beds: z.number().optional(),
  max_beds: z.number().optional(),
  property_types: z.array(z.string()).optional(),
  locations: z.array(z.string()).optional(),
  features: z.array(z.string()).optional(),
});

const client = new Anthropic();

async function parseSearchQuery(query: string) {
  const response = await client.messages.create({
    model: 'claude-sonnet-4-6-20250514',
    max_tokens: 1024,
    messages: [{
      role: 'user',
      content: `Parse this property search query into filters: "${query}"`
    }]
  });
  
  return PropertyFiltersSchema.parse(JSON.parse(response.content[0].text));
}
```

### Example Queries

- "3-bed homes under $400k near Denver with good solar potential"
- "Commercial properties with parking within 10 minutes of downtown"
- "Houses built after 2010 with pools in Phoenix metro"

## Intelligence Pipelines

### SolarFit (NREL PVWatts)

```python
import requests

def get_solar_potential(lat: float, lng: float, system_capacity: float):
    response = requests.get(
        "https://developer.nrel.gov/api/pvwatts/v8.json",
        params={
            "api_key": NREL_API_KEY,
            "lat": lat,
            "lon": lng,
            "system_capacity": system_capacity,
            "azimuth": 180,  # South-facing
            "tilt": lat,     # Optimal tilt = latitude
            "array_type": 1,  # Fixed roof mount
        }
    )
    data = response.json()
    return {
        "annual_kwh": data["outputs"]["ac_annual"],
        "capacity_factor": data["outputs"]["capacity_factor"],
    }
```

### StormShield (NOAA/FEMA)

```python
def get_storm_risk(lat: float, lng: float):
    # Query NOAA Storm Events Database
    # Query FEMA NFHL flood zones
    # Spatial join with PostGIS
    return {
        "flood_zone": flood_zone,
        "storm_events_count": event_count,
        "risk_score": calculate_risk(...)
    }
```

## Property Summarization

Generate natural language summaries of property analysis:

```typescript
async function summarizeProperty(property: Property, analyses: Analyses) {
  const response = await client.messages.create({
    model: 'claude-sonnet-4-6-20250514',
    max_tokens: 500,
    messages: [{
      role: 'user',
      content: `Summarize this property analysis in 2-3 sentences:
        ${JSON.stringify({ property, analyses })}`
    }]
  });
  
  return response.content[0].text;
}
```

## External API Priority

| API               | Use Case        | Cost         |
|-------------------|-----------------|--------------|
| NREL PVWatts      | Solar potential | FREE         |
| NOAA Storm Events | Weather risk    | FREE         |
| FEMA NFHL         | Flood zones     | FREE         |
| Census Bureau     | Demographics    | FREE         |
| Anthropic Claude  | NLP, summaries  | Pay-per-use  |
