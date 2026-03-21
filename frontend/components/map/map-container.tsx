'use client'

import { useRef, useCallback, useEffect } from 'react'
import Map, { MapRef, NavigationControl, ScaleControl } from 'react-map-gl/maplibre'
import type { MapLayerMouseEvent, RequestTransformFunction } from 'maplibre-gl'
import { useMapStore } from '@/lib/stores/map-store'
import { MAP_STYLES } from '@/lib/constants/map-styles'
import { cn } from '@/lib/utils'
import type { DrawMode } from '@/types/map'
import 'maplibre-gl/dist/maplibre-gl.css'

interface MapContainerProps {
  onMapClick?: (event: MapLayerMouseEvent) => void
  children?: React.ReactNode
  className?: string
  drawMode?: DrawMode | null
  selectedPropertyId?: string | null
}

interface MoveEvent {
  viewState: {
    latitude: number
    longitude: number
    zoom: number
    bearing: number
    pitch: number
  }
}

export function MapContainer({
  onMapClick,
  children,
  className,
  drawMode: drawModeProp,
  selectedPropertyId,
}: MapContainerProps) {
  const mapRef = useRef<MapRef>(null)
  const { viewport, basemap, setViewport, drawMode: drawModeStore } = useMapStore()

  // Use prop if provided, otherwise use store value
  const drawMode = drawModeProp ?? drawModeStore

  // Inject Mapbox token for mapbox:// style URLs via transformRequest
  const transformRequest: RequestTransformFunction = useCallback((url: string) => {
    const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
    if (!token) return { url }

    if (url.startsWith('mapbox://styles/')) {
      const path = url.replace('mapbox://styles/', '')
      return { url: `https://api.mapbox.com/styles/v1/${path}?access_token=${token}` }
    }
    if (url.startsWith('mapbox://')) {
      const path = url.replace('mapbox://', '')
      return { url: `https://api.mapbox.com/${path}?access_token=${token}` }
    }
    if (url.startsWith('https://api.mapbox.com') || url.startsWith('https://events.mapbox.com')) {
      const sep = url.includes('?') ? '&' : '?'
      return { url: `${url}${sep}access_token=${token}` }
    }
    return { url }
  }, [])

  // Disable scroll zoom when in draw mode to prevent accidental zooming
  useEffect(() => {
    const map = mapRef.current?.getMap()
    if (!map) return

    if (drawMode) {
      map.scrollZoom?.disable()
      map.boxZoom?.disable()
      map.doubleClickZoom?.disable()
    } else {
      map.scrollZoom?.enable()
      map.boxZoom?.enable()
      map.doubleClickZoom?.enable()
    }

    return () => {
      map.scrollZoom?.enable()
      map.boxZoom?.enable()
      map.doubleClickZoom?.enable()
    }
  }, [drawMode])

  const handleMove = useCallback((evt: MoveEvent) => {
    setViewport({
      latitude: evt.viewState.latitude,
      longitude: evt.viewState.longitude,
      zoom: evt.viewState.zoom,
      bearing: evt.viewState.bearing,
      pitch: evt.viewState.pitch,
    })
  }, [setViewport])

  const handleClick = useCallback((event: MapLayerMouseEvent) => {
    onMapClick?.(event)
  }, [onMapClick])

  return (
    <div
      className={cn(
        'relative w-full h-full',
        drawMode === 'polygon' && 'cursor-crosshair',
        drawMode === 'radius' && 'cursor-crosshair',
        className
      )}
    >
      {/* Draw mode indicator */}
      {drawMode && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 px-4 py-2 rounded-full bg-[var(--draw-active)] text-white text-sm font-medium shadow-lg pointer-events-none">
          {drawMode === 'polygon' ? 'Drawing Polygon' : 'Drawing Radius'} - Click to add points
        </div>
      )}

      <Map
        ref={mapRef}
        {...viewport}
        onMove={handleMove}
        onClick={handleClick}
        mapStyle={MAP_STYLES[basemap]}
        transformRequest={transformRequest}
        style={{ width: '100%', height: '100%' }}
        maxZoom={20}
        minZoom={3}
      >
        <NavigationControl position="top-right" />
        <ScaleControl position="bottom-right" />
        {children}
      </Map>

      {/* Selection highlight overlay */}
      {selectedPropertyId && (
        <div className="absolute inset-0 pointer-events-none z-5">
          <div className="absolute inset-0 bg-primary/5 animate-pulse" />
        </div>
      )}
    </div>
  )
}
