'use client'

import React, { useEffect, useRef, useState } from 'react'
import nextbillion, { NBMap } from '@nbai/nbmap-gl'
import '@nbai/nbmap-gl/dist/nextbillion.css'

// Types for Maptelli integration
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

interface NextBillionMapProps {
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

// Initialize NextBillion.ai API key (should be in environment variables)
if (typeof window !== 'undefined') {
  nextbillion.setApiKey(process.env.NEXTBILLION_API_KEY || 'your-api-key')
}

const MaptelliNextBillionMap: React.FC<NextBillionMapProps> = ({
  className = '',
  style = {},
  center = { lat: 34.08572, lng: -118.324569 }, // Default to Los Angeles area
  zoom = 12,
  markers = [],
  territories = [],
  onMarkerClick,
  onTerritoryClick,
  onMapClick,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<NBMap | null>(null)
  const initializedRef = useRef(false)
  const [isLoaded, setIsLoaded] = useState(false)

  useEffect(() => {
    if (!mapContainerRef.current || initializedRef.current) return

    // Initialize the map
    mapRef.current = new NBMap({
      container: mapContainerRef.current,
      style: 'https://api.nextbillion.io/maps/streets/style.json',
      center,
      zoom,
    })

    // Add navigation controls
    mapRef.current.addControl(new nextbillion.maps.NavigationControl())

    // Add scale control
    mapRef.current.addControl(new nextbillion.maps.ScaleControl())

    // Add fullscreen control
    mapRef.current.addControl(new nextbillion.maps.FullscreenControl())

    // Map click event
    mapRef.current.on('click', (e: any) => {
      if (!mapRef.current) return
      if (onMapClick && e.lngLat) {
        onMapClick([e.lngLat.lng, e.lngLat.lat])
      }
    })

    mapRef.current.on('load', () => {
      setIsLoaded(true)
    })

    initializedRef.current = true

    return () => {
      if (mapRef.current) {
        mapRef.current.remove()
      }
    }
  }, [center, zoom, onMapClick])

  // Update markers when they change
  useEffect(() => {
    if (!mapRef.current || !initializedRef.current) return
    if (!mapRef.current) return

    // Clear existing markers
    markers.forEach((marker) => {
      if (!mapRef.current) return
      const existingMarker = document.getElementById(`marker-${marker.id}`)
      if (existingMarker) {
        existingMarker.remove()
      }
    })

    // Add new markers
    markers.forEach((marker) => {
      if (!mapRef.current) return
      const markerElement = document.createElement('div')
      markerElement.id = `marker-${marker.id}`
      markerElement.className = 'maptelli-marker'
      markerElement.style.cssText = `
        width: 20px;
        height: 20px;
        border-radius: 50%;
        border: 2px solid white;
        cursor: pointer;
        ${getConditionColor(marker.property.roofCondition)}
      `

      // Add marker to map
      nextbillion.maps.Marker && new nextbillion.maps.Marker({
        element: markerElement,
        coordinates: marker.coordinates,
      }).addTo(mapRef.current)

      // Add click handler
      markerElement.addEventListener('click', () => {
        onMarkerClick && onMarkerClick(marker)
      })
    })
  }, [markers, isLoaded, onMarkerClick])

  // Update territories when they change
  useEffect(() => {
    if (!mapRef.current || !isLoaded) return
    if (!mapRef.current) return

    // Add territories as polygons
    territories.forEach((territory) => {
      if (!mapRef.current) return
      const { bounds } = territory
      const polygon = [
        [bounds.southwest[0], bounds.northeast[1]], // top-left
        [bounds.northeast[0], bounds.northeast[1]], // top-right
        [bounds.northeast[0], bounds.southwest[1]], // bottom-right
        [bounds.southwest[0], bounds.southwest[1]], // bottom-left
      ]

      // Add polygon to map
      mapRef.current.addSource(`territory-${territory.id}`, {
        type: 'geojson',
        data: {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [polygon],
          },
          properties: {
            name: territory.name,
            id: territory.id,
          },
        },
      })

      mapRef.current.addLayer({
        id: `territory-${territory.id}`,
        type: 'fill',
        source: `territory-${territory.id}`,
        paint: {
          'fill-color': territory.color,
          'fill-opacity': 0.3,
        },
      })

      mapRef.current.addLayer({
        id: `territory-border-${territory.id}`,
        type: 'line',
        source: `territory-${territory.id}`,
        paint: {
          'line-color': territory.color,
          'line-width': 2,
        },
      })
    })
  }, [territories, isLoaded, onTerritoryClick])

  return (
    <div
      ref={mapContainerRef}
      className={`nextbillion-map-container ${className}`}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        ...style,
      }}
    />
  )
}

// Helper function to get color based on roof condition
function getConditionColor(condition: string): string {
  switch (condition) {
    case 'excellent':
      return 'background-color: #10b981;' // Green
    case 'good':
      return 'background-color: #22c55e;' // Light green
    case 'fair':
      return 'background-color: #f59e0b;' // Amber
    case 'poor':
      return 'background-color: #ef4444;' // Red
    case 'unknown':
    default:
      return 'background-color: #6b7280;' // Gray
  }
}

export default MaptelliNextBillionMap

// Export types for use in other components
export type { PropertyMarker, Territory, NextBillionMapProps }
