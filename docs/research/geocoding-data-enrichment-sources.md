# Geocoding Data Enrichment Sources: Comprehensive API & Data Repository Catalog

**Purpose:** Reference catalog of 55+ data enrichment sources for building geocoding and location intelligence products.
**Use Case:** Competitive analysis for geocoding platforms, product planning, data source integration.
**Last Updated:** 2026-03-20

---

## Table of Contents

1. [Census & Demographic Data](#1-census--demographic-data)
2. [Electoral & Political Data](#2-electoral--political-data)
3. [Property, Real Estate & Zoning](#3-property-real-estate--zoning)
4. [Natural Hazard, Risk & Climate](#4-natural-hazard-risk--climate)
5. [Transportation, Mobility & Infrastructure](#5-transportation-mobility--infrastructure)
6. [School & Education Data](#6-school--education-data)
7. [Healthcare Facility Data](#7-healthcare-facility-data)
8. [Timezone & Administrative Boundaries](#8-timezone--administrative-boundaries)
9. [Business, Economic & POI Data](#9-business-economic--poi-data)
10. [Alternative & Unconventional Data](#10-alternative--unconventional-data)

---

## 1. Census & Demographic Data

Authoritative sources for US demographic, housing, and Census geographic data.

### 1.1 US Census Bureau Geocoding Services API

| Field | Details |
|-------|---------|
| **Description** | Official Census Bureau geocoder that converts addresses to coordinates and returns full Census geographic identifiers (tract, block, county, FIPS codes). |
| **API Endpoint** | `https://geocoding.geo.census.gov/geocoder/Geocoding_Services_API.html` |
| **Data Types** | Address geocoding, Census tract/block/group numbers, FIPS state/county codes, TIGER/Line geographic boundaries, lat/lng coordinates |
| **Pricing** | Free (no API key required for basic use) |
| **Key Differentiator** | Returns official Census geographic identifiers directly; links addresses to Census geographies for ACS/decennial enrichment |
| **Coverage** | United States only |
| **Example Use Case** | Enrich customer addresses with Census tract and block codes for market segmentation |

---

### 1.2 Census Bureau Data API (ACS & Decennial Census)

| Field | Details |
|-------|---------|
| **Description** | Central API providing access to all Census Bureau datasets including ACS (1-year and 5-year), decennial census, population estimates, and economic data. |
| **API Endpoint** | `https://api.census.gov/data.html` |
| **Data Types** | Population counts (race, age, sex), housing units, income, poverty, employment, education, commuting, business/economic data |
| **Pricing** | Free (rate-limited to ~500 requests/day per API key) |
| **Key Differentiator** | Comprehensive access to all Census datasets; supports geographic levels from nation to census block group |
| **Coverage** | United States |
| **Example Use Case** | Retrieve median household income and education levels for a specific Census tract |

---

### 1.3 Census Bureau TIGER/Line Geodatabases & GeoServices

| Field | Details |
|-------|---------|
| **Description** | Pre-extracted geographic boundary files (shapefiles, geodatabases) and REST map services for Census geographic units. |
| **API Endpoint** | `https://www.census.gov/data/developers/data-sets/TIGERweb-map-service.html` |
| **Data Types** | Census tract/block polygons, county/state/national boundaries, ZCTAs, roads, water features, landmarks |
| **Pricing** | Free download; GeoServices API free with usage limits |
| **Key Differentiator** | Official boundary files for all Census geographic units; enables spatial analysis |
| **Coverage** | United States |
| **Example Use Case** | Create geographic lookup table matching lat/lng to Census tracts and block groups |

---

### 1.4 HUD Consolidated Planning/CHAS Data

| Field | Details |
|-------|---------|
| **Description** | HUD's custom tabulations of ACS data focused on housing affordability, HUD-assisted housing, and community development. |
| **API Endpoint** | `https://www.huduser.gov/portal/datasets/cp.html` |
| **Data Types** | Housing cost burden, HUD-assisted units, low/mod-income household data, crowding, minority concentration indices |
| **Pricing** | Free download; no real-time API |
| **Key Differentiator** | Unique housing affordability and HUD program data unavailable elsewhere |
| **Coverage** | United States |
| **Example Use Case** | Identify tracts with >50% housing cost burden for affordable housing site selection |

---

### 1.5 Geocodio

| Field | Details |
|-------|---------|
| **Description** | Commercial geocoding service with built-in Census data enrichment including ACS demographics, tract assignments, and timezone data. |
| **API Endpoint** | `https://www.geocod.io/` |
| **Data Types** | Address geocoding (US/Canada), Census tract FIPS, ACS demographics (income, education, population), timezone, congressional districts |
| **Pricing** | Free tier: 2,500 lookups/day; Paid: $0.0025-$0.005/lookup |
| **Key Differentiator** | Combines geocoding with Census enrichment in single API call; simpler than direct Census APIs |
| **Coverage** | US and Canada (geocoding); US Census data |
| **Example Use Case** | Batch geocode and append Census tract + median income without managing multiple integrations |

---

### 1.6 FCC Census Block Conversions API

| Field | Details |
|-------|---------|
| **Description** | FCC API returning Census Block FIPS codes (15-character) given lat/lng coordinates. |
| **API Endpoint** | `https://geo.fcc.gov/api/census/block` |
| **Data Types** | Census Block FIPS code, state/county name and FIPS, Census tract code |
| **Pricing** | Free |
| **Key Differentiator** | Fast, lightweight API for coordinate-to-block conversion; useful for broadband mapping |
| **Coverage** | United States |
| **Example Use Case** | Determine Census block for GPS coordinates from mobile device data |

---

### 1.7 ATTOM Data Solutions Demographic API

| Field | Details |
|-------|---------|
| **Description** | Commercial platform providing property and neighborhood demographic data built on Census/ACS sources with proprietary enhancements. |
| **API Endpoint** | `https://api.developer.attomdata.com/` |
| **Data Types** | Population, income, employment, education, housing values, crime indices, flood/wildfire risk |
| **Pricing** | Subscription-based; enterprise sales (pricing not public) |
| **Key Differentiator** | Combines Census base data with proprietary real estate analytics |
| **Coverage** | United States |
| **Example Use Case** | Enrich property records with neighborhood demographic profiles for investment due diligence |

---

### 1.8 Census Reporter / Census-API

| Field | Details |
|-------|---------|
| **Description** | Open-source tool wrapping Census Bureau APIs with simplified endpoints and better metadata documentation. |
| **API Endpoint** | `https://github.com/censusreporter/census-api` |
| **Data Types** | All ACS data, decennial census, population estimates, geographic name lookup |
| **Pricing** | Free (supported by grants) |
| **Key Differentiator** | Developer-friendly API wrapper with cleaner documentation |
| **Coverage** | United States |
| **Example Use Case** | Fetch Census tract poverty rates for data journalism without navigating complex Census docs |

---

### 1.9 Esri ArcGIS GeoEnrichment Service

| Field | Details |
|-------|---------|
| **Description** | Commercial geospatial enrichment service adding demographic, business, and consumer spending data to any location. |
| **API Endpoint** | `https://developers.arcgis.com/documentation/mapping-and-location-services/data-enrichment/` |
| **Data Types** | Demographics, consumer spending patterns, Tapestry Segmentation, traffic/crime indices |
| **Pricing** | Subscription via ArcGIS Online credits; free tier with limited credits |
| **Key Differentiator** | Integrates with ArcGIS platform; Tapestry lifestyle classifications; enriches drive-time radii |
| **Coverage** | Global (170+ countries); strongest for US |
| **Example Use Case** | 1-mile radius enrichment around retail site for demographic profile |

---

### 1.10 FCC Fixed Broadband Deployment Data

| Field | Details |
|-------|---------|
| **Description** | FCC data on fixed broadband availability by Census block from provider filings. |
| **API Endpoint** | `https://www.fcc.gov/reports-research/developers` |
| **Data Types** | Broadband availability (provider, technology, speeds) by Census block, providers per block, subscription counts |
| **Pricing** | Free |
| **Key Differentiator** | Only source of FCC-regulated broadband data; enables digital divide analysis |
| **Coverage** | United States |
| **Example Use Case** | Enrich Census tract data with broadband access percentages for community technology assessment |

---

## 2. Electoral & Political Data

Sources for congressional districts, state legislative boundaries, and political representation.

### 2.1 Geocodio

| Field | Details |
|-------|---------|
| **Description** | Address geocoding with political district lookup for congressional and state legislative districts. |
| **API Endpoint** | `https://www.geocod.io/docs/` |
| **Data Types** | Congressional districts (119th), state legislative (House/Senate), Canadian ridings, legislator contact info |
| **Pricing** | Free tier: 2,500/day; Paid plans from $25/month |
| **Key Differentiator** | Bulk batch processing via spreadsheet; combines geocoding + district enrichment |
| **Coverage** | United States, Canada |
| **Example Use Case** | Voter database enrichment with district assignments for outreach campaigns |

---

### 2.2 Cicero API (Melissa)

| Field | Details |
|-------|---------|
| **Description** | Database matching constituents with elected officials based on address-level data. |
| **API Endpoint** | `https://www.cicerodata.com/api/` |
| **Data Types** | Federal/state/local officials, congressional districts, state legislative, county/municipal, school board, contact info |
| **Pricing** | Commercial; demo available |
| **Key Differentiator** | Global coverage (US, Canada, Australia, UK); comprehensive official contact data |
| **Coverage** | US, Canada, Australia, UK |
| **Example Use Case** | CRM constituent matching for advocacy software |

---

### 2.3 USgeocoder Political Districts API

| Field | Details |
|-------|---------|
| **Description** | Real-time political district lookup for any US address or coordinate. |
| **API Endpoint** | `https://www.usgeocoder.com/api_political_jurisdictions` |
| **Data Types** | Congressional districts, state legislative, county/municipal boundaries, school districts, official info |
| **Pricing** | Free trial; commercial pricing based on volume |
| **Key Differentiator** | Returns comprehensive district hierarchy in single call; includes 2025 session data |
| **Coverage** | United States |
| **Example Use Case** | Field organizing apps for political campaigns |

---

### 2.4 Google Civic Information API

| Field | Details |
|-------|---------|
| **Description** | Google's voter engagement API providing polling locations, election info, and representative data. |
| **API Endpoint** | `https://developers.google.com/civic-information` |
| **Data Types** | Polling locations, early vote sites, election official contacts, voter registration links, ballot info |
| **Pricing** | Free with API key |
| **Key Differentiator** | Official Google-backed data; trusted by election administrators |
| **Coverage** | United States (primary) |
| **Example Use Case** | Voter lookup tools showing where to vote and what's on ballot |

---

### 2.5 Open States / Plural Policy API

| Field | Details |
|-------|---------|
| **Description** | Aggregates legislative information from all 50 states plus DC and Puerto Rico. |
| **API Endpoint** | `https://docs.openstates.org/api-v3/` |
| **Data Types** | State legislators, district polygons (GeoJSON), bills, committees, voting records |
| **Pricing** | Free tier for non-commercial; commercial tiers available |
| **Key Differentiator** | Complete state legislative coverage with district boundary GeoJSON |
| **Coverage** | United States (all 50 states + DC + Puerto Rico) |
| **Example Use Case** | Tracking state-level legislative activity by address/district |

---

### 2.6 Democracy Works Elections API

| Field | Details |
|-------|---------|
| **Description** | Election data API providing voter guidance for federal, state, and local elections. |
| **API Endpoint** | `https://www.democracy.works/elections-api` |
| **Data Types** | Election dates, polling locations, voter registration status, ballot info, deadlines |
| **Pricing** | Free for non-commercial; commercial licensing available |
| **Key Differentiator** | End-to-end election information from registration to voting |
| **Coverage** | United States |
| **Example Use Case** | Voter engagement platforms with step-by-step voting guidance |

---

### 2.7 Mapbox Boundaries

| Field | Details |
|-------|---------|
| **Description** | Pre-rendered electoral boundary tiles and administrative region data. |
| **API Endpoint** | `https://www.mapbox.com/boundaries` |
| **Data Types** | Congressional district boundaries, state legislative, county/municipal, school districts, election result layers |
| **Pricing** | Free tier: 50,000 map loads/month; paid from $500/month |
| **Key Differentiator** | Pre-rendered vector tiles for visualization; integrates with Mapbox GL JS |
| **Coverage** | United States, global for admin boundaries |
| **Example Use Case** | Election night dashboards or voter engagement maps |

---

### 2.8 Ballotpedia API

| Field | Details |
|-------|---------|
| **Description** | Comprehensive political data covering politicians at all government levels. |
| **API Endpoint** | `https://api.ballotpedia.org/v1/documentation` |
| **Data Types** | Candidate info, election results, office holders, ballot measures, redistricting data |
| **Pricing** | Free for non-commercial; commercial licensing available |
| **Key Differentiator** | Most comprehensive US political encyclopedia with structured API |
| **Coverage** | United States |
| **Example Use Case** | Enrich candidate databases with election history and biographical data |

---

## 3. Property, Real Estate & Zoning

Sources for property characteristics, zoning regulations, and real estate analytics.

### 3.1 ATTOM Data API

| Field | Details |
|-------|---------|
| **Description** | Industry-leading property data platform with 158M+ residential and commercial properties. |
| **API Endpoint** | `https://api.developer.attomdata.com/` |
| **Data Types** | Property characteristics, assessor data, tax records, ownership, mortgage/deed records, sales history, demographics, school data |
| **Pricing** | Enterprise pricing; no public free tier |
| **Key Differentiator** | Widest coverage with 40+ years of historical data; most comprehensive tax/assessor data |
| **Coverage** | United States (158M+ properties) |
| **Example Use Case** | Enrich geocoded address with assessed value, last sale price, owner name, tax status |

---

### 3.2 Regrid Parcel API

| Field | Details |
|-------|---------|
| **Description** | Purpose-built parcel data platform with boundary polygons and rich attribute data. |
| **API Endpoint** | `https://api.regrid.com` |
| **Data Types** | Parcel boundaries (polygons), ownership, tax assessment, land use codes, zoning classifications, sales transactions |
| **Pricing** | Plans from ~$500/month; enterprise pricing. Free trial with limited credits |
| **Key Differentiator** | Standardized nationwide land use and zoning codes; strong geospatial tile services |
| **Coverage** | United States and Canada |
| **Example Use Case** | Retrieve parcel boundaries and zoning codes for development feasibility analysis |

---

### 3.3 Zoneomics Zoning API

| Field | Details |
|-------|---------|
| **Description** | Specialized zoning and land use data platform focused on regulatory zoning information. |
| **API Endpoint** | `https://api.zoneomics.com` |
| **Data Types** | Zoning districts, land use classifications, building setbacks, FAR, height restrictions, permitted uses, overlay zones, opportunity zones |
| **Pricing** | Tiered from $299/month to enterprise; free sandbox available |
| **Key Differentiator** | Only platform dedicated purely to zoning/land use regulatory data |
| **Coverage** | United States (nationwide) |
| **Example Use Case** | Determine if residential development is permitted and setback/height requirements |

---

### 3.4 RentCast Property API

| Field | Details |
|-------|---------|
| **Description** | Modern property data API offering property records, valuations, and rental market data. |
| **API Endpoint** | `https://api.rentcast.io` |
| **Data Types** | Property characteristics, estimated value (AVM), rent estimates, active listings, sales comps, market trends |
| **Pricing** | Free tier (500 requests/month); paid from $49/month for 5,000 requests |
| **Key Differentiator** | Clean modern API, strong rental data, transparent per-request pricing |
| **Coverage** | United States (140M+ property records) |
| **Example Use Case** | Enrich geocoded addresses with market value estimates for investment due diligence |

---

### 3.5 LightBox APIs

| Field | Details |
|-------|---------|
| **Description** | Commercial real estate focused platform with parcels, zoning, building footprints. |
| **API Endpoint** | `https://developer.lightboxre.com` |
| **Data Types** | Parcel boundaries, zoning data, building footprints, address standardization, tax/deed data, SmartFacade building attributes |
| **Pricing** | Enterprise-focused; custom pricing |
| **Key Differentiator** | Building footprint data; CRE-specific attributes; integration with CoStar |
| **Coverage** | United States |
| **Example Use Case** | Commercial site analysis with building footprint polygons and zoning codes |

---

### 3.6 Gridics Zoning Data API

| Field | Details |
|-------|---------|
| **Description** | Developer-focused zoning API with granular parcel-level zoning and development metrics. |
| **API Endpoint** | `https://developer.gridics.com` |
| **Data Types** | Parcel zoning, development potential, setbacks, FAR, building coverage, height limits, permitted uses, opportunity zones |
| **Pricing** | Tiered data tiers with per-call pricing; free demo tier available |
| **Key Differentiator** | Development-focused zoning metrics (buildable area, units potential) |
| **Coverage** | United States (select jurisdictions) |
| **Example Use Case** | Calculate maximum buildable units based on zoning constraints |

---

### 3.7 Melissa Property Cloud API

| Field | Details |
|-------|---------|
| **Description** | Property enrichment linked to address verification for validated property records. |
| **API Endpoint** | `https://property.melissa.com` |
| **Data Types** | Assessed value, last sale price, current mortgage, land dimensions, square footage, lat/long coordinates |
| **Pricing** | Credit-based; $25 for 1,000 credits. Free trial available |
| **Key Differentiator** | Combined with Melissa address verification for validated geocoding |
| **Coverage** | United States |
| **Example Use Case** | Insurance underwriting with validated property characteristics and assessed values |

---

## 4. Natural Hazard, Risk & Climate

Sources for flood zones, seismic data, climate risk, and environmental hazards.

### 4.1 FEMA National Flood Hazard Layer (NFHL) API

| Field | Details |
|-------|---------|
| **Description** | FEMA's authoritative flood zone maps from the National Flood Insurance Program. |
| **API Endpoint** | `https://hazards.fema.gov/femaportal/wps/portal/NFHLWMS` (WMS); ArcGIS Hub |
| **Data Types** | Flood zones (Zone A, AE, VE, X), base flood elevations, floodway data, SFHA boundaries |
| **Pricing** | Free (government data) |
| **Key Differentiator** | Official FEMA regulatory flood data required for NFIP compliance |
| **Coverage** | United States |
| **Example Use Case** | Property listings with flood risk zone classification for insurance underwriting |

---

### 4.2 USGS Earthquake Hazards Program API

| Field | Details |
|-------|---------|
| **Description** | Near-real-time and historical earthquake data from USGS implementing FDSN Event Web Service spec. |
| **API Endpoint** | `https://earthquake.usgs.gov/fdsnws/event/1/` (REST); GeoJSON: `https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php` |
| **Data Types** | Magnitudes, locations, depths, shaking intensity, fault lines, PAGER exposure data, historical catalogs |
| **Pricing** | Free (rate-limited to 30 requests/second) |
| **Key Differentiator** | Global coverage with real-time monitoring; standard format used by seismologists |
| **Coverage** | Global |
| **Example Use Case** | Insurance risk assessment with seismic hazard scores and fault proximity |

---

### 4.3 NOAA National Hurricane Center (NHC) Data

| Field | Details |
|-------|---------|
| **Description** | Official NOAA hurricane and tropical cyclone tracks, forecasts, and historical storm data. |
| **API Endpoint** | `https://www.nhc.noaa.gov/gis/` (GIS); HURDAT2: `https://www.nhc.noaa.gov/data/` |
| **Data Types** | Storm tracks (HURDAT2), forecast cones, wind radii, storm surge forecasts, historical IBTrACS data |
| **Pricing** | Free |
| **Key Differentiator** | Most authoritative Atlantic/Pacific hurricane database; 170+ years of historical track data |
| **Coverage** | Atlantic, Pacific, Central Pacific, Hawaii; global historical via IBTrACS |
| **Example Use Case** | Logistics routing with hurricane risk zones and historical storm exposure |

---

### 4.4 FEMA National Risk Index

| Field | Details |
|-------|---------|
| **Description** | Comprehensive US natural hazard risk dataset covering 18 natural hazards with community-level scores. |
| **API Endpoint** | `https://hazards.fema.gov/nri/` (web); Data download available |
| **Data Types** | Risk scores for 18 hazards (wildfire, tornado, hurricane, earthquake, flood, hail, drought), expected annual loss, social vulnerability indices |
| **Pricing** | Free (CSV/GIS download) |
| **Key Differentiator** | Single dataset covering 18 natural hazards with composite risk scores |
| **Coverage** | United States (county and Census tract level) |
| **Example Use Case** | Multi-hazard risk profiles for premium calculation |

---

### 4.5 First Street Foundation / Risk Factor API

| Field | Details |
|-------|---------|
| **Description** | Property-level climate risk data with risk scores for flooding, fire, heat, wind, and air quality. |
| **API Endpoint** | Via Cherre: `https://cherre.com/vendors/first-street-foundation/` |
| **Data Types** | Flood risk score (1-10), fire risk, heat risk, wind risk, sea level rise projections, 30-year future risk |
| **Pricing** | Commercial (enterprise inquiry required) |
| **Key Differentiator** | Property-level precision (not zone-level); includes future climate projections |
| **Coverage** | United States |
| **Example Use Case** | Climate-related disclosure compliance with forward-looking risk scores |

---

### 4.6 NOAA Climate Data Online (CDO) Web Services API

| Field | Details |
|-------|---------|
| **Description** | NOAA's climate data archive with historical weather records and climate normals. |
| **API Endpoint** | `https://www.ncdc.noaa.gov/cdo-web/webservices/v2` (requires free token) |
| **Data Types** | Daily weather observations, monthly summaries, climate normals, historical events, station metadata |
| **Pricing** | Free (token required; 10 requests/second limit) |
| **Key Differentiator** | Deep historical climate records (100+ years); standardized station-based observations |
| **Coverage** | Global (US most comprehensive) |
| **Example Use Case** | Farm location enrichment with precipitation extremes for crop insurance |

---

### 4.7 Ambee Natural Hazard APIs

| Field | Details |
|-------|---------|
| **Description** | Commercial environmental data with real-time wildfire, hurricane, earthquake, and disaster APIs. |
| **API Endpoint** | `https://www.getambee.com/api/natural-disasters`; Fire: `https://www.getambee.com/api/fire` |
| **Data Types** | Real-time wildfire perimeter/hotspots, 4-week wildfire forecasts, tropical cyclone tracks, earthquake events, flood alerts |
| **Pricing** | Freemium; free trial; paid from ~$199/month |
| **Key Differentiator** | Global real-time coverage; wildfire forecast projections (unique) |
| **Coverage** | Global |
| **Example Use Case** | Wildfire coverage decisions with real-time exposure and 4-week forecast |

---

### 4.8 CoreLogic Spatial Web Services (SWS)

| Field | Details |
|-------|---------|
| **Description** | Enterprise property data with natural hazard risk, parcel data, and geocoding. |
| **API Endpoint** | `https://sws.corelogic.com/login.jsp`; Dev portal: `https://developer.corelogic.com/` |
| **Data Types** | Flood risk, wildfire risk, earthquake risk, hail/wind risk, hurricane exposure, parcel polygons, tax jurisdictions |
| **Pricing** | Enterprise licensing (no public pricing) |
| **Key Differentiator** | Property-level hazard risk combined with parcel/tax data in single API |
| **Coverage** | United States (primary) |
| **Example Use Case** | Real-time underwriting with multi-peril hazard scores |

---

## 5. Transportation, Mobility & Infrastructure

Sources for routing, traffic, public transit, and mobility data.

### 5.1 HERE Maps API

| Field | Details |
|-------|---------|
| **Description** | Enterprise-grade location platform with comprehensive mapping, geocoding, routing, traffic, and transit data. |
| **API Endpoint** | `https://api.here.com` or `https://platform.here.com` |
| **Data Types** | Geocoding/reverse geocoding, routing (car/pedestrian/bicycle/truck/EV/bus), real-time traffic, public transit, EV charge points, speed limits, matrix routing |
| **Pricing** | Free tiers per API (e.g., 30,000 geocoding/month, 5,000 traffic/month); ~EUR 0.66/1,000 after free tier |
| **Key Differentiator** | Comprehensive EV routing with charging optimization; truck-specific routing; intermodal routing |
| **Coverage** | Global (200+ countries) |
| **Example Use Case** | Property listings with drive time analysis and EV charging proximity |

---

### 5.2 TomTom Traffic and Routing APIs

| Field | Details |
|-------|---------|
| **Description** | Proven mapping and traffic data with strong traffic incident and flow APIs. |
| **API Endpoint** | `https://developer.tomtom.com/` |
| **Data Types** | Geocoding/reverse geocoding, fuzzy/POI search, routing (traffic-aware), traffic APIs (incidents, flow), matrix routing v2, EV charging, batch routing, geofencing |
| **Pricing** | Freemium: 50,000 tile requests/day + 2,500 non-tile requests/day; Geocoding: EUR 0.75/1,000; Traffic: EUR 0.75/1,000 |
| **Key Differentiator** | Traffic incident and flow APIs; truck restrictions; strong in Europe |
| **Coverage** | Global (200+ countries; particularly strong in Europe) |
| **Example Use Case** | Delivery route optimization with real-time traffic and EV charging stops |

---

### 5.3 OpenStreetMap (OSM) Data

| Field | Details |
|-------|---------|
| **Description** | Crowdsourced global mapping data with road networks, paths, POIs, and building footprints. |
| **API Endpoint** | `https://www.openstreetmap.org/`, Overpass API: `https://overpass-api.de/`, Planet: `https://planet.openstreetmap.org/` |
| **Data Types** | Roads, paths, buildings, POIs, land use, addresses, relations, routing graph |
| **Pricing** | Free (donations accepted); Overpass has usage limits |
| **Key Differentiator** | Global coverage; no licensing restrictions; constantly updated by contributors |
| **Coverage** | Global (variable completeness) |
| **Example Use Case** | Building custom routing engines or map tiles without licensing fees |

---

### 5.4 Mapbox Navigation SDK & APIs

| Field | Details |
|-------|---------|
| **Description** | Mapbox platform with navigation, routing, traffic, and map visualization APIs. |
| **API Endpoint** | `https://docs.mapbox.com/navigation/`, `https://api.mapbox.com/` |
| **Data Types** | Map tiles, directions/routing, traffic layers, navigation SDK, geocoding, POI search |
| **Pricing** | Free tier: 50,000 map loads/month; paid from $500/month for higher limits |
| **Key Differentiator** | Best-in-class map rendering; popular SDK for mobile navigation |
| **Coverage** | Global |
| **Example Use Case** | Mobile navigation apps with turn-by-turn directions |

---

### 5.5 Google Maps Platform (Maps, Routes, Places)

| Field | Details |
|-------|---------|
| **Description** | Google's comprehensive mapping, routing, and places platform. |
| **API Endpoint** | `https://maps.googleapis.com/maps/api/` |
| **Data Types** | Maps, Routes (Directions, Distance Matrix), Places (Search, Details, Photos, Autocomplete), Roads API |
| **Pricing** | $200/month free credit; text search ~$32/1k calls; distance matrix ~$5/1k elements; Places Details ~$17/1k calls |
| **Key Differentiator** | Deepest brand awareness; most comprehensive business data; ubiquitous SDK support |
| **Coverage** | Global (200+ countries) |
| **Example Use Case** | Consumer apps requiring familiar Google Maps integration |

---

### 5.6 OpenTripMap

| Field | Details |
|-------|---------|
| **Description** | Open platform for point-of-interest discovery and routing based on OSM data. |
| **API Endpoint** | `https://api.opentripmap.io/` |
| **Data Types** | POI search by category, bounding box, radius; places info, landmarks, museum data |
| **Pricing** | Freemium; free tier with rate limits; paid for higher volume |
| **Key Differentiator** | Curated POI categories; landmark/enrichment focus |
| **Coverage** | Global |
| **Example Use Case** | Tourist/recreational enrichment of locations with nearby landmarks |

---

## 6. School & Education Data

Sources for school districts, ratings, enrollment, and educational performance.

### 6.1 NCES EDGE Open Data API

| Field | Details |
|-------|---------|
| **Description** | Federal government's authoritative source for K-12 school and district geographic data. |
| **API Endpoint** | `https://data-nces.opendata.arcgis.gov/`; `https://nces.ed.gov/programs/edge/geographic/schoollocations` |
| **Data Types** | School point locations (lat/long), district boundaries, LEA/SEA codes, enrollment by race/grade, school characteristics (charter, magnet, title I) |
| **Pricing** | Free (public domain) |
| **Key Differentiator** | Only federal source with authoritative school-to-district geographic relationships |
| **Coverage** | United States |
| **Example Use Case** | Determine which school district serves a geocoded address via spatial join |

---

### 6.2 Urban Institute Education Data Explorer API

| Field | Details |
|-------|---------|
| **Description** | Harmonized API aggregating CCD, CRDC, SAIPE, and IPEDS data. |
| **API Endpoint** | `https://educationdata.urban.org/api/v1/` |
| **Data Types** | Enrollment by grade/race, graduation rates, test scores, teacher demographics, spending per pupil, Title I status |
| **Pricing** | Free (no API key required) |
| **Key Differentiator** | Cross-walks multiple federal sources under single schema; R/Python packages available |
| **Coverage** | United States |
| **Example Use Case** | Enrich geocoded address with district enrollment counts and poverty metrics |

---

### 6.3 SchoolDigger.com K-12 Data API

| Field | Details |
|-------|---------|
| **Description** | Commercial aggregator with 20+ years of school and district data including rankings. |
| **API Endpoint** | `https://developer.schooldigger.com/`; RapidAPI: `https://rapidapi.com/schooldigger-schooldigger-default/api/schooldigger-k-12-school-data-api` |
| **Data Types** | School rankings (1-10), test score data, district boundaries, enrollment, LEA codes, demographics, teacher-to-student ratios |
| **Pricing** | Paid; free 7-day trial; commercial from ~$500/month |
| **Key Differentiator** | Best normalized ranking scores; includes historical trend data |
| **Coverage** | United States (120,000+ schools) |
| **Example Use Case** | Real estate app with nearby schools' test score rankings |

---

### 6.4 GreatSchools.org API

| Field | Details |
|-------|---------|
| **Description** | Most widely used school information platform with ratings based on state test data. |
| **API Endpoint** | `https://www.greatschools.org/api`; NearbySchools: `https://www.greatschools.org/solutions/k12-data-solutions/nearbyschools-api` |
| **Data Types** | School ratings (1-10), reviews, enrollment, grade range, type (public/charter/private), graduation rates |
| **Pricing** | Free public API (limited rate); Enterprise license available (contact sales) |
| **Key Differentiator** | Industry-standard consumer ratings for home buyers; NearbySchools API is purpose-built for geocoding |
| **Coverage** | United States (150,000+ schools) |
| **Example Use Case** | Reverse geocode to return 5 nearest schools with ratings and distance |

---

### 6.5 Census Bureau SAIPE & ACS Education Data

| Field | Details |
|-------|---------|
| **Description** | Federal source providing school district-level estimates of children in poverty and educational attainment. |
| **API Endpoint** | `https://api.census.gov/data/` (ACS 5-year); SAIPE: `https://www.census.gov/programs-surveys/saipe.html` |
| **Data Types** | Children in poverty (ages 5-17), enrollment, public/private enrollment, educational attainment |
| **Pricing** | Free (API key required) |
| **Key Differentiator** | Only source of district-level poverty estimates (critical for Title I analysis) |
| **Coverage** | United States (~13,000+ school districts) |
| **Example Use Case** | Enrich with district child poverty rate and median household income |

---

### 6.6 Niche.com Data Licensing

| Field | Details |
|-------|---------|
| **Description** | School rankings platform with user-generated content and curated data. |
| **API Endpoint** | `https://www.niche.com/about/licensing/` |
| **Data Types** | Overall grades (A+ to C-), niche ranking, student demographics, reviews/ratings, enrollment, sports/extracurriculars |
| **Pricing** | Paid commercial licensing only |
| **Key Differentiator** | User reviews + curated rankings + admissions data; letter grades intuitive for consumers |
| **Coverage** | United States (K-12 and colleges) |
| **Example Use Case** | Consumer-facing real estate app with Niche letter grades and community reviews |

---

## 7. Healthcare Facility Data

Sources for hospital locations, healthcare access, and medical facility data.

### 7.1 NHS Directory of Healthcare Services API

| Field | Details |
|-------|---------|
| **Description** | Official UK government directory of NHS services including hospitals, GPs, pharmacies, and clinics. |
| **API Endpoint** | `https://directory.spineservices.nhs.uk/` |
| **Data Types** | Hospital trusts, GPs, pharmacies, dentists, opticians, walk-in centers, care homes |
| **Pricing** | Free (UK government data) |
| **Key Differentiator** | Authoritative NHS service directory; unique UK coverage |
| **Coverage** | United Kingdom |
| **Example Use Case** | Find nearest NHS services for a UK address |

---

### 7.2 CMS Provider Data Catalog

| Field | Details |
|-------|---------|
| **Description** | Centers for Medicare & Medicaid Services provider data including hospital quality and location. |
| **API Endpoint** | `https://data.cms.gov/provider-data/` |
| **Data Types** | Hospital characteristics, quality ratings, safety measures, service lines, location coordinates |
| **Pricing** | Free |
| **Key Differentiator** | Official US government hospital quality data; CMS certification numbers |
| **Coverage** | United States |
| **Example Use Case** | Hospital quality enrichment for healthcare access analysis |

---

### 7.3 API Ninjas Hospitals API

| Field | Details |
|-------|---------|
| **Description** | Commercial API providing hospital and medical facility data for US locations. |
| **API Endpoint** | `https://api.api-ninjas.com/v1/hospitals` |
| **Data Types** | Hospital names, addresses, lat/long, type (general, specialized), bed count |
| **Pricing** | Freemium; free tier available; paid plans for higher volume |
| **Key Differentiator** | Simple, fast API for hospital lookup |
| **Coverage** | United States |
| **Example Use Case** | Find nearest hospitals within radius of a geocoded address |

---

### 7.4 OpenStreetMap Overpass API (Healthcare)

| Field | Details |
|-------|---------|
| **Description** | OSM data queried via Overpass for healthcare facilities worldwide. |
| **API Endpoint** | `https://overpass-api.de/` |
| **Data Types** | Hospitals, clinics, pharmacies, doctors, dentists, nursing homes (tagged in OSM) |
| **Pricing** | Free with usage limits |
| **Key Differentiator** | Global coverage; flexible querying by amenity type and location |
| **Coverage** | Global |
| **Example Use Case** | Global healthcare facility lookup without licensing fees |

---

### 7.5 HERE Places API (Healthcare Category)

| Field | Details |
|-------|---------|
| **Description** | HERE's POI search with healthcare facilities as a category. |
| **API Endpoint** | `https://browse.search.hereapi.com/v1/browse` |
| **Data Types** | Hospitals, medical centers, clinics, pharmacies, doctors by category |
| **Pricing** | Free tier: 250k transactions/month; paid from ~$0.50/1k calls |
| **Key Differentiator** | Enterprise-grade reliability; strong international coverage |
| **Coverage** | Global (200+ countries) |
| **Example Use Case** | Healthcare facility proximity analysis for insurance network planning |

---

### 7.6 Foursquare Places API (Healthcare Category)

| Field | Details |
|-------|---------|
| **Description** | Foursquare's POI database with healthcare facilities as a category. |
| **API Endpoint** | `https://api.foursquare.com/v3/places/search` |
| **Data Types** | Hospitals, clinics, pharmacies, doctors, medical offices with hours, ratings, photos |
| **Pricing** | $200/month free credit; pay-as-you-go beyond |
| **Key Differentiator** | Rich venue metadata; consumer-generated content (tips, photos) |
| **Coverage** | Global (230+ countries) |
| **Example Use Case** | Consumer healthcare app with reviews and photos of nearby facilities |

---

## 8. Timezone & Administrative Boundaries

Sources for timezone data and geographic boundary polygons.

### 8.1 TimeZoneDB

| Field | Details |
|-------|---------|
| **Description** | Lightweight REST API providing world time zone data in IANA-compatible format. |
| **API Endpoint** | `http://api.timezonedb.com/v2.1/get-time-zone` |
| **Data Types** | IANA timezone names, UTC offsets, DST status, abbreviation, current local time |
| **Pricing** | Free for personal/non-commercial; commercial from ~$15/month |
| **Key Differentiator** | Simple, focused API; IANA-compatible timezone IDs |
| **Coverage** | Global (all IANA timezones) |
| **Example Use Case** | Enrich user addresses with local time zones for scheduling |

---

### 8.2 Geoapify Boundaries API

| Field | Details |
|-------|---------|
| **Description** | Polygon API for administrative, political, postal code, and boundary types. |
| **API Endpoint** | `https://api.geoapify.com/v1/boundaries/` |
| **Data Types** | Country, state, county, city polygons; administrative boundaries; postal code boundaries; low-emission zones |
| **Pricing** | 100,000 free requests/month; paid from ~$29/month |
| **Key Differentiator** | Returns GeoJSON polygons; hierarchical "partOf" queries; OSM-sourced |
| **Coverage** | Global |
| **Example Use Case** | Determine county/state/country for GPS coordinates |

---

### 8.3 Geocodio Timezone Append

| Field | Details |
|-------|---------|
| **Description** | US/Canada geocoding API that enriches with timezone data as a built-in append. |
| **API Endpoint** | `https://api.geocod.io/v1.11/` |
| **Data Types** | Timezone (IANA), Congressional districts, state legislative, Census tract/FIPS, ACS demographics |
| **Pricing** | 2,500 free lookups/day; $0.002-$0.005/lookup; timezone included at no extra cost |
| **Key Differentiator** | Bundles timezone + Census geography + electoral districts in single call |
| **Coverage** | United States (primary), Canada |
| **Example Use Case** | Bulk CRM enrichment with timezone, district, and Census tract |

---

### 8.4 Timezone Boundary Builder (OSS Dataset)

| Field | Details |
|-------|---------|
| **Description** | Open-source tool extracting timezone boundaries from OpenStreetMap data. |
| **API Endpoint** | `https://github.com/evansiroky/timezone-boundary-builder` (releases page) |
| **Data Types** | IANA timezone boundaries as shapefiles and GeoJSON polygons with DST-aware multipolygons |
| **Pricing** | 100% free (MIT license) |
| **Key Differentiator** | Only free open-source dataset with actual polygon boundaries of timezones |
| **Coverage** | Global (based on OSM completeness) |
| **Example Use Case** | Load timezone polygons into PostGIS for offline point-in-polygon lookup |

---

### 8.5 US Census Bureau TIGER/Line Shapefiles

| Field | Details |
|-------|---------|
| **Description** | Official US federal dataset providing geometric boundaries for all Census geographic units. |
| **API Endpoint** | `https://www.census.gov/cgi-bin/geo/shapefiles/index.php` |
| **Data Types** | County boundaries, Census tract/block boundaries, ZCTA (postal) boundaries, legislative districts, school districts, block groups |
| **Pricing** | Free (public domain) |
| **Key Differentiator** | Authoritative US government source; highest precision Census geographies |
| **Coverage** | United States only |
| **Example Use Case** | Spatial joins with address data for demographic analysis |

---

### 8.6 Mapbox Boundaries

| Field | Details |
|-------|---------|
| **Description** | Curated global dataset of administrative, statistical, and postal boundaries. |
| **API Endpoint** | `https://docs.mapbox.com/data/boundaries/` |
| **Data Types** | Country, state, county, city, postal code, Congressional, Census tract polygons |
| **Pricing** | Free tier with Mapbox GL JS; paid for programmatic API access |
| **Key Differentiator** | Tile-optimized boundary data; integrates with Mapbox GL JS; v4 includes 2020 redistricting |
| **Coverage** | Global (240+ countries) |
| **Example Use Case** | Interactive choropleth maps with FIPS-coded county boundaries |

---

## 9. Business, Economic & POI Data

Sources for points of interest, business directories, and economic indicators.

### 9.1 Foursquare Places API

| Field | Details |
|-------|---------|
| **Description** | Industry-leading POI database with 100M+ places globally built on location check-in data. |
| **API Endpoint** | `https://api.foursquare.com/v3/places/` |
| **Data Types** | POI/places, categories, chains, menus, photos, tips, hours, price level, ratings, foot traffic data |
| **Pricing** | $200/month free credit; pay-as-you-go beyond; premium fields extra |
| **Key Differentiator** | Consumer-generated content; strong QSR, retail, hospitality verticals |
| **Coverage** | 230+ countries |
| **Example Use Case** | "What restaurants/shops are within 500m of this location?" |

---

### 9.2 SafeGraph Places

| Field | Details |
|-------|---------|
| **Description** | High-quality POI dataset for geospatial analytics, site selection, and trade area analysis. |
| **API Endpoint** | `https://api.safegraph.com/v2/` |
| **Data Types** | POI geometry/footprints, NAICS/SIC codes, brand names, employee counts, annual visits, open hours, trade area polygons, Census block group linkage |
| **Pricing** | No public free tier; subscription-based (enterprise) |
| **Key Differentiator** | Building footprint polygons + NAICS + Census linkage for trade-area analysis |
| **Coverage** | US and Canada (primarily) |
| **Example Use Case** | Calculate business density in trade area for retail site selection |

---

### 9.3 HERE Geocoding & Search

| Field | Details |
|-------|---------|
| **Description** | Enterprise-grade location platform with geocoding and POI search. |
| **API Endpoint** | `https://geocode.search.hereapi.com/v1/geocode`, `https://browse.search.hereapi.com/v1/browse` |
| **Data Types** | Addresses, POIs, geocoding, reverse geocoding, routing-connected addresses |
| **Pricing** | Free tier: 250k geocoding/month; Places from ~$0.50/1k calls |
| **Key Differentiator** | Excellent international coverage (especially Europe, APAC); EV charging POIs |
| **Coverage** | 200+ countries (strong EU/APAC) |
| **Example Use Case** | European address geocoding with nearby POI categories |

---

### 9.4 Google Places API

| Field | Details |
|-------|---------|
| **Description** | Google's comprehensive POI and geocoding API part of Maps Platform. |
| **API Endpoint** | `https://maps.googleapis.com/maps/api/place/` |
| **Data Types** | Places (POI), addresses, business profiles, reviews, ratings, photos, opening hours, plus codes |
| **Pricing** | $200/month free credit; text search ~$32/1k; details ~$17/1k; autocomplete ~$17/1k |
| **Key Differentiator** | Deepest brand data; Google Business Profile integration; ubiquitous SDK support |
| **Coverage** | 200+ countries |
| **Example Use Case** | Address enrichment with business name, type, rating, hours from Google Business |

---

### 9.5 TomTom Places API

| Field | Details |
|-------|---------|
| **Description** | TomTom's POI and search API with fast response times and EV charging station data. |
| **API Endpoint** | `https://api.tomtom.com/places/` |
| **Data Types** | POI search, category search, along-route search, geocoding |
| **Pricing** | Free tier: 2,500 transactions/day; paid from ~$14k/year |
| **Key Differentiator** | Strong EV charging station coverage; along-route POI search |
| **Coverage** | 200+ countries (strong in Europe) |
| **Example Use Case** | Enrich delivery routes with EV charging stations and fuel stops |

---

### 9.6 ATTOM Data Solutions (Business Enrichment)

| Field | Details |
|-------|---------|
| **Description** | Property-centric data platform with POI, area, and community data for real estate analysis. |
| **API Endpoint** | `https://api.developer.attomdata.com/` |
| **Data Types** | Property data, POI (amenities), demographics, economic indicators, school quality, crime rates, hazard zones |
| **Pricing** | Subscription-based tiered pricing (enterprise) |
| **Key Differentiator** | Deepest integration between POI, property records, and economic overlays |
| **Coverage** | US (158M+ properties) |
| **Example Use Case** | Property enrichment with POI amenity scores and income data |

---

## 10. Alternative & Unconventional Data

Emerging and innovative data sources for competitive differentiation.

### 10.1 Crimeometer API

| Field | Details |
|-------|---------|
| **Description** | Real-time and historical crime data API for neighborhood safety analysis. |
| **API Endpoint** | `https://www.crimeometer.com/` (API docs available) |
| **Data Types** | Crime incidents by type (theft, assault, burglary, etc.), crime heatmaps, safety scores, historical crime trends |
| **Pricing** | Freemium; free trial; paid plans from ~$99/month |
| **Key Differentiator** | Real-time crime incident data; safety scores at address level |
| **Coverage** | United States (major metros) |
| **Example Use Case** | Neighborhood safety enrichment for real estate or rental applications |

---

### 10.2 Meersens Environmental Health API

| Field | Details |
|-------|---------|
| **Description** | Environmental health data API covering noise pollution, air quality, UV exposure, and water quality. |
| **API Endpoint** | `https://api.meersens.com/` |
| **Data Types** | Noise pollution levels, air quality index (AQI), UV index, water quality, environmental health risk scores |
| **Pricing** | Commercial; contact sales for pricing |
| **Key Differentiator** | Unique environmental health enrichment beyond traditional hazard data |
| **Coverage** | Global (primarily Europe) |
| **Example Use Case** | Health-conscious property search with noise/air quality scores |

---

### 10.3 NASA Black Marble Nighttime Lights

| Field | Details |
|-------|---------|
| **Description** | NASA satellite-based nighttime lights data for economic activity and urbanization analysis. |
| **API Endpoint** | `https://ladsweb.modaps.eosdis.nasa.gov/` (ArcGIS proxy services available) |
| **Data Types** | Nighttime light intensity, radiance values, temporal composites (daily, monthly, annual) |
| **Pricing** | Free (NASA data); some premium products require NASA Earthdata login |
| **Key Differentiator** | Unique economic activity proxy; tracks electrification and urban growth over time |
| **Coverage** | Global (daily) |
| **Example Use Case** | Economic vitality analysis for trade areas using nighttime light intensity |

---

### 10.4 FAA UAS Facility Maps / AirMap API

| Field | Details |
|-------|---------|
| **Description** | Drone no-fly zone data and airspace classification for UAS operations. |
| **API Endpoint** | `https://www.airmap.com/developers/`, FAA UAS Facility Maps: `https://faa.maps.arcgis.com/home/item.html?id=276e7852a30f4385b62c981d39c4dd75` |
| **Data Types** | Controlled airspace, no-fly zones, altitude limits, UAS facility maps, LAANC authorizations |
| **Pricing** | Freemium; AirMap has commercial licensing; FAA data free |
| **Key Differentiator** | Critical for drone delivery/logistics applications; airspace intelligence |
| **Coverage** | United States (FAA); global via AirMap |
| **Example Use Case** | Drone delivery route planning with no-fly zone overlays |

---

### 10.5 EPA ECHO/Envirofacts APIs

| Field | Details |
|-------|---------|
| **Description** | EPA enforcement and compliance data for environmental cleanup sites and facilities. |
| **API Endpoint** | `https://echo.epa.gov/tools/web-services/facility-search` |
| **Data Types** | Superfund sites, brownfields, RCRA facilities, toxic release inventory, air/water quality violations, environmental cleanup progress |
| **Pricing** | Free (EPA public data) |
| **Key Differentiator** | Environmental contamination and brownfield data for site assessment |
| **Coverage** | United States |
| **Example Use Case** | Environmental site assessment enrichment for development feasibility |

---

### 10.6 HUD USER (Homelessness) Data

| Field | Details |
|-------|---------|
| **Description** | HUD data on homeless populations and housing affordability as social determinants. |
| **API Endpoint** | `https://www.huduser.gov/portal/datasets/coc.html` |
| **Data Types** | Homeless populations (point-in-time counts), Continuum of Care boundaries, housing affordability indexes, severe cost burden data |
| **Pricing** | Free |
| **Key Differentiator** | Unique social determinants data not available elsewhere |
| **Coverage** | United States |
| **Example Use Case** | Social equity analysis for community development or social services planning |

---

### 10.7 Overture Maps Foundation Data

| Field | Details |
|-------|---------|
| **Description** | Open foundation providing verified, global POI, place, and building data. |
| **API Endpoint** | `https://overturemaps.org/`, data downloads: `https://overturemaps.org/data` |
| **Data Types** | Places (POIs), buildings (footprints), transportation (roads), administrative boundaries |
| **Pricing** | Free (CC0 licensed) |
| **Key Differentiator** | Google/Microsoft/Mapbox-backed open data initiative; high-quality global coverage |
| **Coverage** | Global |
| **Example Use Case** | Free alternative to commercial POI data for global applications |

---

### 10.8 OpenBuildingData (LocTree)

| Field | Details |
|-------|---------|
| **Description** | Open global building footprint data sourced from Bing Maps and community contributions. |
| **API Endpoint** | `https://openbuildingdata.org/`, LocTree: `https://loctree.com/loctree-api/` |
| **Data Types** | Building footprints, height estimates, building levels, footprint geometry |
| **Pricing** | Freemium; free tier for limited queries; commercial licensing available |
| **Key Differentiator** | Specialized building footprint data for 3D modeling and urban analysis |
| **Coverage** | Global (coverage varies by region) |
| **Example Use Case** | 3D city modeling or solar potential analysis using building heights |

---

## Summary: Data Enrichment Categories by Use Case

### For Real Estate/Property Platforms
- Property: ATTOM, Regrid, RentCast, LightBox, Gridics
- Demographics: Census Bureau APIs, Esri GeoEnrichment, ATTOM
- Hazards: CoreLogic SWS, FEMA NFHL, First Street
- Schools: GreatSchools, SchoolDigger, NCES EDGE

### For Voter Engagement/Civic Tech
- Districts: Geocodio, Cicero, USgeocoder, Open States
- Representation: Google Civic, Ballotpedia, Democracy Works
- Boundaries: Census TIGER/Line, Mapbox Boundaries

### For Logistics/Fleet Management
- Routing: HERE, TomTom, Google Maps, OSM
- Traffic: TomTom Traffic, HERE Traffic, Mapbox
- EV Charging: HERE EV, TomTom EV, OSM charge points

### For Insurance/Underwriting
- Hazards: CoreLogic SWS, FEMA NFHL, First Street, Ambee
- Property: ATTOM, Melissa Property, Regrid
- Crime: Crimeometer

### For Healthcare/Public Health
- Facilities: NHS API, CMS Provider Data, OSM Overpass
- Social Determinants: HUD USER, Census ACS, ATTOM

### For Environmental/Climate Risk
- Climate: NOAA CDO, FEMA Risk Index
- Pollution: Meersens, EPA ECHO
- Natural Hazards: USGS, NOAA NHC, Ambee, FEMA NFHL

---

## Competitive Landscape Summary

| Category | # Sources | Dominant Free Options | Premium Differentiators |
|----------|-----------|----------------------|-------------------------|
| Census/Demographic | 10 | Census Bureau APIs, FCC | ATTOM, Esri (proprietary enrichment) |
| Electoral/Political | 8 | Geocodio, Open States | Cicero (global coverage), Ballotpedia |
| Property/Zoning | 7 | Regrid (limited) | ATTOM, Zoneomics, LightBox |
| Natural Hazards | 8 | FEMA, USGS, NOAA | CoreLogic, First Street, Ambee |
| Transportation | 6 | OSM, OpenTripMap | HERE, TomTom (traffic), Google |
| Schools/Education | 6 | NCES EDGE, Census | GreatSchools (ratings), Niche |
| Healthcare | 6 | CMS, OSM Overpass | HERE, Foursquare (reviews) |
| Timezone/Boundaries | 6 | Census TIGER, TZDB | Geocodio (bundled), Mapbox |
| Business/POI | 6 | OSM, Overture | Foursquare (foot traffic), SafeGraph |
| Alternative Data | 8 | NASA, EPA, FAA | Crimeometer, Meersens |

---

*Document compiled for competitive analysis purposes. Pricing and availability subject to change. Verify with providers before integration.*
