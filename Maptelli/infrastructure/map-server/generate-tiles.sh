#!/bin/bash

# Maptelli Tile Generation Script
# FREE & SCALABLE VECTOR TILE GENERATION

set -e

echo "🚀 Starting Maptelli Tile Generation Process..."

# Configuration
REGION="california"  # Change to your target region
OUTPUT_DIR="./tiles"
OSM_DATA_DIR="./osm-data"
PBF_URL="https://download.geofabrik.de/americas/usa/${REGION}-latest.osm.pbf"
PMTILES_FILE="${OUTPUT_DIR}/${REGION}-vector.pmtiles"

# Create directories
mkdir -p "${OUTPUT_DIR}"
mkdir -p "${OSM_DATA_DIR}"

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker and try again."
    exit 1
fi

# Pull required images
echo "📦 Pulling required Docker images..."
docker pull maptiler/tileserver-gl-tilemaker:latest
docker pull osm2vectortiles/osm2vectortiles:latest

# Download OSM data
echo "📥 Downloading OSM data for ${REGION}..."
if [ ! -f "${OSM_DATA_DIR}/planet-latest.osm.pbf" ]; then
    wget -O "${OSM_DATA_DIR}/planet-latest.osm.pbf" "${PBF_URL}"
    echo "✅ OSM data downloaded successfully!"
else
    echo "✅ OSM data already exists, skipping download."
fi

# Generate PMTiles using TileMaker
echo "🏗️ Generating PMTiles (ultra-efficient format)..."
docker run --rm \
  -v "${OSM_DATA_DIR}:/data" \
  -v "${OUTPUT_DIR}:/output" \
  maptiler/tileserver-gl-tilemaker:latest \
  --input=/data/planet-latest.osm.pbf \
  --output=/output/${REGION}-vector.pmtiles \
  --zoom=0-19 \
  --threads=4

# Generate traditional MBTiles as fallback
echo "🧱 Generating traditional MBTiles..."
docker run --rm \
  -v "${OSM_DATA_DIR}:/data" \
  -v "${OUTPUT_DIR}:/output" \
  osm2vectortiles/osm2vectortiles:latest \
  /data/planet-latest.osm.pbf \
  /output/${REGION}-osm.mbtiles

# Create style configuration
echo "🎨 Creating map style configuration..."
cat > "${OUTPUT_DIR}/style.json" << 'EOF'
{
  "version": 8,
  "name": "Maptelli Vector Style",
  "metadata": {
    "mapbox:autocomposite": false,
    "mapbox:type": "template",
    "maputnik:renderer": "mbgljs"
  },
  "glyphs": "https://fonts.maptelli.com/{fontstack}/{range}.pbf",
  "sprite": "https://sprites.maptelli.com/sprite",
  "sources": {
    "osm-vector": {
      "type": "vector",
      "url": "pmtiles://https://tiles.maptelli.com/${REGION}-vector.pmtiles"
    }
  },
  "layers": [
    {
      "id": "background",
      "type": "background",
      "paint": {
        "background-color": "#f8f9fa"
      }
    },
    {
      "id": "water",
      "type": "fill",
      "source": "osm-vector",
      "source-layer": "water",
      "paint": {
        "fill-color": "#8fbcd4"
      }
    },
    {
      "id": "landcover",
      "type": "fill",
      "source": "osm-vector",
      "source-layer": "landcover",
      "paint": {
        "fill-color": "#e0e7ff",
        "fill-opacity": 0.5
      }
    },
    {
      "id": "admin-0-boundary",
      "type": "line",
      "source": "osm-vector",
      "source-layer": "admin",
      "paint": {
        "line-color": "#b0b0b0",
        "line-width": 0.5
      },
      "filter": ["==", "admin_level", 0]
    },
    {
      "id": "admin-1-boundary",
      "type": "line",
      "source": "osm-vector",
      "source-layer": "admin",
      "paint": {
        "line-color": "#b0b0b0",
        "line-width": 0.3
      },
      "filter": ["==", "admin_level", 1]
    },
    {
      "id": "roads",
      "type": "line",
      "source": "osm-vector",
      "source-layer": "roads",
      "paint": {
        "line-color": "#e8e8e8",
        "line-width": {
          "stops": [ [4, 0.5], [8, 1], [12, 2], [16, 4] ]
        }
      }
    },
    {
      "id": "places",
      "type": "symbol",
      "source": "osm-vector",
      "source-layer": "places",
      "layout": {
        "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]],
        "text-font": ["Source Han Sans"],
        "text-size": 12,
        "text-anchor": "center",
        "text-offset": [0, 0.6]
      },
      "paint": {
        "text-halo-width": 1,
        "text-halo-color": "rgba(255,255,255,0.8)"
      },
      "minzoom": 5
    }
  ]
}
EOF

# Generate service configuration
echo "⚙️ Generating service configuration..."
cat > "${OUTPUT_DIR}/config.json" << EOF
{
  "options": {
    "paths": {
      "root": "/data",
      "fonts": "fonts",
      "sprites": "sprites",
      "styles": "styles",
      "tiles": "tiles",
      "data": "data"
    },
    "domains": ["tiles.maptelli.com", "localhost", "127.0.0.1"],
    "format": "pbf",
    "maxscale": 19,
    "maxzoom": 19,
    "cors": "*"
  },
  "styles": {
    "maptelli": {
      "style": "style.json",
      "tilejson": {
        "type": "file",
        "tiles": ["https://tiles.maptelli.com/${REGION}-osm.mbtiles"]
      }
    }
  },
  "data": {
    "${REGION}-osm": {
      "mbtiles": "${REGION}-osm.mbtiles"
    }
  }
}
EOF

# Generate CDN sync script
echo "☁️ Generating CDN sync script..."
cat > "${OUTPUT_DIR}/sync-to-cdn.sh" << 'EOF'
#!/bin/bash

# Sync to Cloudflare R2 (FREE TIER)
echo "📤 Syncing tiles to Cloudflare R2 (FREE TIER)..."

# Cloudflare R2 configuration
aws configure set aws_access_key_id $CLOUDFLARE_R2_ACCESS_KEY
aws configure set aws_secret_access_key $CLOUDFLARE_R2_SECRET_KEY
aws configure set default.region auto

# Sync to R2 bucket
aws s3 sync . s3://maptelli-map-tiles/ \
  --endpoint-url https://$CLOUDFLARE_R2_ACCOUNT_ID.r2.cloudflarestorage.com \
  --content-type 'application/vnd.mapbox-vector-tile' \
  --metadata-directive REPLACE

# Sync to AWS S3 (FREE TIER)
echo "📤 Syncing tiles to AWS S3 (FREE TIER)..."
aws s3 sync . s3://maptelli-map-tiles/ \
  --content-type 'application/vnd.mapbox-vector-tile' \
  --metadata-directive REPLACE

echo "✅ CDN sync completed successfully!"
EOF

chmod +x "${OUTPUT_DIR}/sync-to-cdn.sh"

# Statistics
echo "📊 Generation Statistics:"
echo "📈 File size:"
ls -lh "${OUTPUT_DIR}"/*.pmtiles 2>/dev/null || echo "PMTiles not yet generated"
ls -lh "${OUTPUT_DIR}"/*.mbtiles 2>/dev/null || echo "MBTiles not yet generated"

echo "🎯 Performance Benefits:"
echo "   ✅ PMTiles: Single-file format, maximum efficiency"
echo "   ✅ CDN Distribution: Global edge caching"
echo "   ✅ Horizontal Scaling: No server limits"
echo "   ✅ Zero Ongoing Costs: After initial setup"

echo ""
echo "🎉 Maptelli Tile Generation Complete!"
echo ""
echo "🚀 Next Steps:"
echo "   1. Deploy to CDN (Cloudflare R2, AWS S3, etc.)"
echo "   2. Configure DNS: tiles.maptelli.com"
echo "   3. Update frontend config with tile URL"
echo "   4. Scale horizontally via CDN edge nodes"
echo ""
echo "💰 Cost Structure:"
echo "   ✅ One-time setup: $0"
echo "   ✅ CDN hosting: FREE (Cloudflare R2 free tier)"
echo "   ✅ Ongoing costs: $0"
echo "   ✅ Scaling: CDN handles automatically"
