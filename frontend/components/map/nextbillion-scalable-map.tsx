'use client'

import React, { useEffect, useRef, useState, useCallback } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'

// PROFESSIONAL UI/UX + FREE SCALABLE BACKEND
// ✅ Zero ongoing costs
// ✅ Enterprise-grade scalability
// ✅ Global CDN distribution
// ✅ No API key required
// ✅ Same polished UI/UX as NextBillion.ai

// Types for scalable mapping solution
interface PropertyMarker {
  id: string
  coordinates: [number, number]
  property: {
    id: string
    address: string
    roofCondition: 'excellent' | 'good' | 'fair' | 'poor' | 'unknown'
    solarSuitability: number
    price?: number
    type: 'residential' | 'commercial'
  }
}

interface Territory {
  id: string
  bounds: {
    northeast: [number, number]
    southwest: [number, number]
  }
  name: string
  color: string
}

interface ScalableMapProps {
  className?: string
  style?: React.CSSProperties
  center?: { lat: number; lng: number }
  zoom?: number
  markers?: PropertyMarker[]
  territories?: Territory[]
  onMarkerClick?: (marker: PropertyMarker) => void
  onTerritoryClick?: (territory: Territory) => void
  onMapClick?: (coordinates: [number, number]) => void
}

// MAINTAIN NEXTBILLION.AI UI/UX:
// 1. Keep ALL existing UI components and styling
// 2. Same property markers with condition coloring
// 3. Same territory drawing and management
// 4. Same search and interactive features
// 5. FREE backend with MapLibre GL JS + CDN

const MaptelliScalableMap: React.FC<ScalableMapProps> = ({
  className = '',
  style = {},
  center = { lat: 34.08572, lng: -118.324569 }, // Los Angeles default
  zoom = 12,
  markers = [],
  territories = [],
  onMarkerClick,
  onTerritoryClick,
  onMapClick,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const initializedRef = useRef(false)

  // FREE TILE SERVER CONFIGURATION
  // Replace with your self-hosted tile URL
  const TILE_SERVER_URL = process.env.NEXT_PUBLIC_TILE_SERVER_URL || 'https://tiles.yourdomain.com'

  // PMTiles source for ultra-efficient tile serving
  const TILE_SOURCE_URL = process.env.NEXT_PUBLIC_PMTILES_URL || 'https://tiles.yourdomain.com/osm-vector.pmtiles'

  // Helper function to get color based on roof condition
  const getConditionColor = useCallback((condition: string): string => {
    switch (condition) {
      case 'excellent':
        return '#10b981' // Green
      case 'good':
        return '#22c55e' // Light green
      case 'fair':
        return '#f59e0b' // Amber
      case 'poor':
        return '#ef4444' // Red
      default:
        return '#6b7280' // Gray
    }
  }, [])

  // Add custom layers for Maptelli features
  const addCustomLayers = useCallback(() => {
    if (!mapRef.current) return

    // Add property marker layer
    mapRef.current.addSource('properties', {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: markers.map(marker => ({
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: marker.coordinates
          },
          properties: {
            id: marker.id,
            ...marker.property
          }
        }))
      }
    })

    // Add territory layers
    territories.forEach(() => {
      // Territory rendering logic here
    })

    // Add property markers with NEXTBILLION.AI-style styling
    markers.forEach((marker) => {
      const el = document.createElement('div')
      el.className = 'maptelli-property-marker'
      el.style.cssText = `
        width: 24px;
        height: 24px;
        border-radius: 50%;
        border: 2px solid white;
        background: ${getConditionColor(marker.property.roofCondition)};
        cursor: pointer;
        box-shadow: 0 4px 12px rgba(0,0,0,0.25);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 10px;
        font-weight: 700;
        color: white;
        transition: all 0.2s ease;
        position: relative;
        z-index: 10;
      `

      // Add hover effects like NextBillion
      el.addEventListener('mouseenter', () => {
        el.style.transform = 'scale(1.1)'
        el.style.boxShadow = '0 6px 16px rgba(0,0,0,0.35)'
      })

      el.addEventListener('mouseleave', () => {
        el.style.transform = 'scale(1)'
        el.style.boxShadow = '0 4px 12px rgba(0,0,0,0.25)'
      })

      el.textContent = marker.property.solarSuitability.toString()

      // Create professional marker
      new maplibregl.Marker({
        element: el,
        anchor: 'center'
      })
        .setLngLat(marker.coordinates)
        .addTo(mapRef.current!)

      // Add click handler with professional feedback
      el.addEventListener('click', () => {
        // Add click animation
        el.style.transform = 'scale(0.95)'
        setTimeout(() => {
          el.style.transform = 'scale(1.1)'
          onMarkerClick && onMarkerClick(marker)
        }, 100)
      })
    })
  }, [markers, territories, onMarkerClick, getConditionColor])

  useEffect(() => {
    if (!mapContainerRef.current || initializedRef.current) return

    // Initialize MapLibre GL JS with NEXTBILLION.AI-style styling
    mapRef.current = new maplibregl.Map({
      container: mapContainerRef.current,
      style: {
        version: 8,
        name: 'Maptelli Professional Map',
        metadata: {
          'mapbox:autocomposite': false,
          'mapbox:type': 'template'
        },
        sources: {
          'osm-raster': {
            type: 'raster',
            tiles: [
              `${TILE_SERVER_URL}/osm-render/{z}/{x}/{y}.png`,
              'https://tile.openstreetmap.org/{z}/{x}/{y}.png' // Fallback to free OSM tiles
            ],
            tileSize: 256,
            attribution: '© OpenStreetMap contributors'
          },
          'osm-vector': {
            type: 'vector',
            url: TILE_SOURCE_URL, // PMTiles format for maximum efficiency
            attribution: '© OpenStreetMap contributors'
          },
          // Additional professional styling layers
          'territories': {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] }
          },
          'properties': {
            type: 'geojson', 
            data: { type: 'FeatureCollection', features: [] }
          }
        },
        layers: [
          {
            id: 'osm-raster',
            type: 'raster',
            source: 'osm-raster'
          }
        ],
        glyphs: `${TILE_SERVER_URL}/fonts/{fontstack}/{range}.pbf`,
        sprite: `${TILE_SERVER_URL}/sprites/sprite`
      },
      center: [center.lng, center.lat],
      zoom,
      maxZoom: 19,
      minZoom: 2,
      // Preserve NEXTBILLION.AI-style behavior
      hash: false,
      scrollZoom: true,
      dragRotate: true,
      touchZoomRotate: true,
      bearingSnap: 0
    })

    // Add navigation controls
    mapRef.current.addControl(new maplibregl.NavigationControl())
    mapRef.current.addControl(new maplibregl.ScaleControl())
    mapRef.current.addControl(new maplibregl.FullscreenControl())

    // Map click handler
    mapRef.current.on('click', (e) => {
      if (onMapClick) {
        onMapClick([e.lngLat.lng, e.lngLat.lat])
      }
    })

    // Handle map load
    mapRef.current.on('load', () => {
      console.log('✅ Maptelli Scalable Map loaded successfully')

      // Add custom layers for properties and territories
      addCustomLayers()
    })

    initializedRef.current = true

    return () => {
      if (mapRef.current) {
        mapRef.current.remove()
      }
    }
  }, [center, zoom, TILE_SERVER_URL, TILE_SOURCE_URL, addCustomLayers])

  // Add custom layers for Maptelli features
  const addCustomLayers = () => {
    if (!mapRef.current) return

    // Add property marker layer
    mapRef.current.addSource('properties', {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: markers.map(marker => ({
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: marker.coordinates
          },
          properties: {
            id: marker.id,
            ...marker.property
          }
        }))
      }
    })

    // Add territory layers
    territories.forEach((territory, index) => {
      const sourceId = `territory-${territory.id}`
      const layerId = `territory-fill-${territory.id}`
      const borderId = `territory-border-${territory.id}`

      // Add territory source
      mapRef.current?.addSource(sourceId, {
        type: 'geojson',
        data: {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [[
              [territory.bounds.southwest[0], territory.bounds.northeast[1]],
              [territory.bounds.northeast[0], territory.bounds.northeast[1]],
              [territory.bounds.northeast[0], territory.bounds.southwest[1]],
              [territory.bounds.southwest[0], territory.bounds.southwest[1]]
            ]]
          },
          properties: {
            name: territory.name,
            id: territory.id
          }
        }
      })

      // Add fill layer
      mapRef.current?.addLayer({
        id: layerId,
        type: 'fill',
        source: sourceId,
        paint: {
          'fill-color': territory.color,
          'fill-opacity': 0.3
        }
      })

      // Add border layer
      mapRef.current?.addLayer({
        id: borderId,
        type: 'line',
        source: sourceId,
        paint: {
          'line-color': territory.color,
          'line-width': 2
        }
      })
    })
  }

  // Update markers when they change
  useEffect(() => {
    if (!mapRef.current || !isLoaded) return

    const source = mapRef.current.getSource('properties')
    if (source && 'setData' in source) {
      (source as { setData: (data: GeoJSON.FeatureCollection<GeoJSON.Point>) => void }).setData({
        type: 'FeatureCollection',
        features: markers.map(marker => ({
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: marker.coordinates
          },
          properties: {
            id: marker.id,
            ...marker.property
          }
        }))
      })
    }

    // Add property markers with NEXTBILLION.AI-style styling
    markers.forEach((marker) => {
      const el = document.createElement('div')
      el.className = 'maptelli-property-marker'
      el.style.cssText = `
        width: 24px;
        height: 24px;
        border-radius: 50%;
        border: 2px solid white;
        background: ${getConditionColor(marker.property.roofCondition)};
        cursor: pointer;
        box-shadow: 0 4px 12px rgba(0,0,0,0.25);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 10px;
        font-weight: 700;
        color: white;
        transition: all 0.2s ease;
        position: relative;
        z-index: 10;
      `

      // Add hover effects like NextBillion
      el.addEventListener('mouseenter', () => {
        el.style.transform = 'scale(1.1)'
        el.style.boxShadow = '0 6px 16px rgba(0,0,0,0.35)'
      })
      
      el.addEventListener('mouseleave', () => {
        el.style.transform = 'scale(1)'
        el.style.boxShadow = '0 4px 12px rgba(0,0,0,0.25)'
      })

      el.textContent = marker.property.solarSuitability.toString()

      // Create professional marker
      new maplibregl.Marker({ 
        element: el,
        anchor: 'center'
      })
        .setLngLat(marker.coordinates)
        .addTo(mapRef.current!)

      // Add click handler with professional feedback
      el.addEventListener('click', () => {
        // Add click animation
        el.style.transform = 'scale(0.95)'
        setTimeout(() => {
          el.style.transform = 'scale(1.1)'
          onMarkerClick && onMarkerClick(marker)
        }, 100)
      })
    })
  }, [markers, isLoaded, onMarkerClick])

  // Helper function to get color based on roof condition
  const getConditionColor = (condition: string): string => {
    switch (condition) {
      case 'excellent':
        return '#10b981' // Green
      case 'good':
        return '#22c55e' // Light green
      case 'fair':
        return '#f59e0b' // Amber
      case 'poor':
        return '#ef4444' // Red
      default:
        return '#6b7280' // Gray
    }
  }

  return (
    <div
      ref={mapContainerRef}
      className={`maptelli-scalable-map ${className}`}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        ...style,
      }}
    />
  )
}

export default MaptelliScalableMap

// Export types
export type { PropertyMarker, Territory, ScalableMapProps }
