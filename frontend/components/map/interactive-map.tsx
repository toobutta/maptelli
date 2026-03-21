'use client'

import { useCallback, useMemo } from 'react'
import Map, { NavigationControl, ScaleControl } from 'react-map-gl/maplibre'
import type { MapLayerMouseEvent } from 'maplibre-gl'
import Supercluster from 'supercluster'
import { useMapStore } from '@/lib/stores/map-store'
import { MAP_STYLES } from '@/lib/constants/map-styles'
import { LayerControls } from './layer-controls'
import { PropertyMarkers } from './property-markers'
import { PropertyClusters, getClusterExpansionZoom } from './property-clusters'
import { MapDeckOverlay } from './map-deck-overlay'
import type { Property } from '@/types/property'
import type { Viewport } from '@/types/map'
import 'maplibre-gl/dist/maplibre-gl.css'

// Cluster threshold - use clusters when > 50 properties
const CLUSTER_THRESHOLD = 50

interface InteractiveMapProps {
  properties?: Property[]
  selectedPropertyId?: string | null
  onPropertyClick?: (property: Property) => void
  onMapClick?: (lngLat: [number, number]) => void
  className?: string
}

export function InteractiveMap({
  properties = [],
  selectedPropertyId,
  onPropertyClick,
  onMapClick,
  className
}: InteractiveMapProps) {
  const { viewport, basemap, setViewport } = useMapStore()

  // Create supercluster index for property clustering
  const clusterIndex = useMemo(() => {
    const index = new Supercluster<Property>({
      radius: 60,
      maxZoom: 16,
      minZoom: 0,
      minPoints: 2,
    })

    const points = properties.map(p => ({
      type: 'Feature' as const,
      properties: p,
      geometry: {
        type: 'Point' as const,
        coordinates: [p.longitude, p.latitude] as [number, number],
      },
    }))

    index.load(points)
    return index
  }, [properties])

  const handleMove = useCallback((evt: { viewState: Viewport }) => {
    setViewport({
      latitude: evt.viewState.latitude,
      longitude: evt.viewState.longitude,
      zoom: evt.viewState.zoom,
      bearing: evt.viewState.bearing || 0,
      pitch: evt.viewState.pitch || 0,
    })
  }, [setViewport])

  const handleClick = useCallback((event: MapLayerMouseEvent) => {
    const { lng, lat } = event.lngLat
    onMapClick?.([lng, lat])
  }, [onMapClick])

  // Handle cluster click to zoom in
  const handleClusterClick = useCallback((clusterId: number, longitude: number, latitude: number) => {
    const expansionZoom = getClusterExpansionZoom(clusterIndex, clusterId)
    setViewport({
      ...viewport,
      latitude,
      longitude,
      zoom: Math.min(expansionZoom + 1, 20),
    })
  }, [clusterIndex, setViewport, viewport])

  const useClusters = properties.length > CLUSTER_THRESHOLD

  return (
    <div className={className}>
      <Map
        {...viewport}
        onMove={handleMove}
        onClick={handleClick}
        mapStyle={MAP_STYLES[basemap]}
        style={{ width: '100%', height: '100%' }}
        maxZoom={20}
        minZoom={3}
      >
        <NavigationControl position="top-right" />
        <ScaleControl position="bottom-right" />
        <LayerControls />

        {/* Property markers with condition-based colors */}
        {properties.length > 0 && (
          useClusters ? (
            <PropertyClusters
              properties={properties}
              viewport={viewport}
              onClusterClick={handleClusterClick}
            />
          ) : (
            <PropertyMarkers
              properties={properties}
              selectedPropertyId={selectedPropertyId}
              onPropertyClick={onPropertyClick}
            />
          )
        )}
      </Map>

      {/* Deck.gl heatmap overlay */}
      {properties.length > 0 && (
        <MapDeckOverlay properties={properties} />
      )}
    </div>
  )
}
