---
name: anthropic-mcp-builder
description: Anthropic's official MCP server creation skill — build high-quality MCP servers to integrate external APIs like NREL, NOAA, ATTOM, and OpenPermit
---

# Anthropic MCP Builder

Build custom MCP servers for Maptelli's proprietary and external data sources. Use FastMCP (Python) for rapid development of data integration servers.

---
name: mcp-builder
description: Guide for creating high-quality MCP servers that enable LLMs to interact with external services through well-designed tools. Use when building MCP servers to integrate external APIs or services, whether in Python (FastMCP) or TypeScript (MCP SDK).
---

## Overview

Create MCP (Model Context Protocol) servers that enable LLMs to interact with external services through well-designed tools. The quality of an MCP server is measured by how well it enables LLMs to accomplish real-world tasks.

## When to Apply

- Building MCP servers for Maptelli data sources
- Integrating external APIs (NREL, NOAA, ATTOM, OpenPermit)
- Creating tools that agents use to query property and territory data
- Wrapping existing REST APIs into Claude-friendly tool interfaces

## Target MCP Servers for Maptelli

| Server | Purpose | Transport |
|--------|---------|-----------|
| NREL PVWatts MCP | SolarFit solar potential calculations | stdio |
| NOAA Storm Events MCP | StormShield risk assessment | stdio |
| OpenPermit.org MCP | PermitScope permit lookups | HTTP |
| ATTOM Data MCP | Property data enrichment | HTTP |
| PostGIS Spatial MCP | Territory and property spatial queries | stdio |

## Development Process

### Phase 1: Research & Planning

1. Understand the target API — endpoints, auth requirements, data models
2. Decide on coverage: comprehensive endpoint coverage vs. workflow tools
   - Prefer **comprehensive API coverage** when uncertain
   - Workflow tools are convenient but reduce agent flexibility
3. Use consistent tool naming: `{service}_{action}` (e.g., `nrel_get_solar_potential`, `noaa_get_storm_events`)
4. Design for concise, focused outputs — agents benefit from filtered/paginated results

### Phase 2: Implementation (FastMCP — Python)

```python
# Example: NREL PVWatts MCP Server
# servers/nrel-pvwatts/server.py

from fastmcp import FastMCP
from pydantic import BaseModel, Field
import httpx
import os

mcp = FastMCP(
    name="nrel-pvwatts",
    description="NREL PVWatts API for solar energy production estimates"
)

NREL_API_KEY = os.environ["NREL_API_KEY"]
NREL_BASE_URL = "https://developer.nrel.gov/api/pvwatts/v8.json"


class SolarPotentialInput(BaseModel):
    lat: float = Field(..., description="Property latitude", ge=-90, le=90)
    lon: float = Field(..., description="Property longitude", ge=-180, le=180)
    system_capacity: float = Field(4.0, description="System size in kW DC", gt=0, le=500)
    array_type: int = Field(1, description="Array type: 0=Fixed Open Rack, 1=Fixed Roof, 2=1-Axis, 3=1-Axis Backtracked, 4=2-Axis")
    tilt: float = Field(20.0, description="Tilt angle in degrees", ge=0, le=90)
    azimuth: float = Field(180.0, description="Azimuth angle in degrees", ge=0, lt=360)


@mcp.tool(
    description="Calculate solar energy production potential for a property location using NREL PVWatts v8. Returns annual AC energy (kWh), capacity factor, and monthly production breakdown.",
    annotations={"readOnlyHint": True, "idempotentHint": True}
)
async def get_solar_potential(input: SolarPotentialInput) -> dict:
    async with httpx.AsyncClient() as client:
        resp = await client.get(NREL_BASE_URL, params={
            "api_key": NREL_API_KEY,
            "lat": input.lat,
            "lon": input.lon,
            "system_capacity": input.system_capacity,
            "array_type": input.array_type,
            "tilt": input.tilt,
            "azimuth": input.azimuth,
            "losses": 14,
            "module_type": 0,
        })
        resp.raise_for_status()
        data = resp.json()

    outputs = data.get("outputs", {})
    return {
        "annual_ac_energy_kwh": outputs.get("ac_annual"),
        "capacity_factor": outputs.get("capacity_factor"),
        "monthly_ac_energy_kwh": outputs.get("ac_monthly", []),
        "solrad_annual": outputs.get("solrad_annual"),
        "location": data.get("station_info", {}),
    }


if __name__ == "__main__":
    mcp.run()  # stdio transport for local use
```

### NOAA Storm Events MCP

```python
# servers/noaa-storm-events/server.py
from fastmcp import FastMCP
from pydantic import BaseModel, Field
import httpx

mcp = FastMCP(
    name="noaa-storm-events",
    description="NOAA Storm Events Database for weather risk assessment"
)

@mcp.tool(
    description="Fetch historical storm events near a property from NOAA. Returns hail, wind, tornado, and flood events within radius_miles over the past years. Use for StormShield risk scoring.",
    annotations={"readOnlyHint": True}
)
async def get_storm_events(
    lat: float = Field(..., description="Property latitude"),
    lon: float = Field(..., description="Property longitude"),
    radius_miles: float = Field(25.0, description="Search radius in miles"),
    years_back: int = Field(10, description="Number of years of history to retrieve", ge=1, le=30)
) -> dict:
    # NOAA Storm Events API call
    ...
```

### Tool Design Guidelines

**Naming Convention:**
```
{service}_{action}_{object}
nrel_get_solar_potential
noaa_get_storm_events
attom_get_property_detail
attom_search_properties
openPermit_get_permits_by_address
```

**Actionable Error Messages:**
```python
# Bad
raise ValueError("API error")

# Good
raise ValueError(
    f"NREL API returned 429 (rate limited). "
    f"Retry after 1 second. API key: {NREL_API_KEY[:8]}..."
)
```

**Pagination Support:**
```python
@mcp.tool()
async def search_properties(
    query: str,
    page: int = Field(1, description="Page number (1-based)", ge=1),
    page_size: int = Field(20, description="Results per page", ge=1, le=100)
) -> dict:
    ...
    return {
        "results": results,
        "total": total_count,
        "page": page,
        "page_size": page_size,
        "has_more": (page * page_size) < total_count,
    }
```

### Phase 3: Testing

```bash
# Verify syntax
python -m py_compile server.py

# Test with MCP Inspector
npx @modelcontextprotocol/inspector python server.py
```

### Phase 4: Registration in Claude Code

Add to `.claude/settings.json`:
```json
{
  "mcpServers": {
    "nrel-pvwatts": {
      "command": "python",
      "args": ["C:/Users/Andrew/DEVELLO/maptelli/servers/nrel-pvwatts/server.py"],
      "env": {
        "NREL_API_KEY": "${NREL_API_KEY}"
      }
    }
  }
}
```

## Project Structure

```
servers/
  nrel-pvwatts/
    server.py
    requirements.txt
  noaa-storm-events/
    server.py
    requirements.txt
  attom-data/
    server.py
    requirements.txt
  openPermit/
    server.py
    requirements.txt
```

## Tool Annotations

Always include relevant annotations:
- `readOnlyHint: true` — tool does not modify external state
- `destructiveHint: true` — tool deletes or overwrites data
- `idempotentHint: true` — calling multiple times has same effect as once
- `openWorldHint: true` — tool interacts with external internet services

## Dependencies

```
fastmcp>=0.1.0
httpx>=0.27.0
pydantic>=2.0
```

## References

- FastMCP docs: https://github.com/jlowin/fastmcp
- MCP specification: https://modelcontextprotocol.io/specification/draft.md
- Python SDK: https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/README.md
- TypeScript SDK: https://raw.githubusercontent.com/modelcontextprotocol/typescript-sdk/main/README.md
- MCP Inspector: `npx @modelcontextprotocol/inspector`
