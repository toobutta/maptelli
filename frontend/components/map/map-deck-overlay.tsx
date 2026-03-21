'use client'

import DeckGL from '@deck.gl/react'
import { usePropertyHeatmapLayer } from './property-heatmap'
import { useMapStore } from '@/lib/stores/map-store'
import type { Property } from '@/types/property'

interface MapDeckOverlayProps {
  properties: Property[]
}

export function MapDeckOverlay({ properties }: MapDeckOverlayProps) {
  const { viewport, activeLayers, heatmapIntensity } = useMapStore()

  const heatmapLayer = usePropertyHeatmapLayer({
    properties,
    scoreType: 'solar',
    intensity: heatmapIntensity,
    visible: activeLayers.has('solar-potential'),
  })

  const layers = [heatmapLayer].filter(Boolean)

  if (layers.length === 0) {
    return null
  }

  return (
    <DeckGL
      viewState={viewport}
      layers={layers}
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
    />
  )
}
