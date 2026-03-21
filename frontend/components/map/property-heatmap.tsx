'use client'

import { useMemo } from 'react'
import { HeatmapLayer } from '@deck.gl/aggregation-layers'
import type { Property } from '@/types/property'

export type ScoreType = 'solar' | 'roof' | 'construction'

// Color ranges for different score types (RGB arrays)
const HEATMAP_COLORS: Record<ScoreType, Array<[number, number, number, number]>> = {
  // Yellow -> Green -> Blue for solar
  solar: [
    [255, 255, 0, 0],     // Yellow (low)
    [0, 255, 0, 128],     // Green (medium)
    [0, 0, 255, 180],     // Blue (high)
  ],
  // Red -> Yellow -> Green for roof condition
  roof: [
    [255, 0, 0, 0],       // Red (poor)
    [255, 255, 0, 128],   // Yellow (fair)
    [0, 128, 0, 180],     // Green (excellent)
  ],
  // Gray -> Orange -> Red for construction activity
  construction: [
    [128, 128, 128, 0],   // Gray (no activity)
    [255, 165, 0, 128],   // Orange (moderate)
    [255, 0, 0, 180],     // Red (high activity)
  ],
}

interface PropertyHeatmapProps {
  properties: Property[]
  scoreType: ScoreType
  intensity?: number // 0-1
  visible?: boolean
}

/**
 * Maps a property to a score based on scoreType
 */
function getScore(property: Property, scoreType: ScoreType): number {
  switch (scoreType) {
    case 'solar':
      // Use solarfit.score (0-100), normalize to 0-1
      return property.solarfit ? property.solarfit.score / 100 : 0

    case 'roof':
      // Map RoofIQ condition to 0-1 score
      if (!property.roofiq) return 0
      const conditionScores: Record<string, number> = {
        poor: 0.2,
        fair: 0.5,
        good: 0.75,
        excellent: 1.0,
      }
      return conditionScores[property.roofiq.condition] || 0

    case 'construction':
      // Use permitscope.construction_activity_score (0-100), normalize to 0-1
      return property.permitscope 
        ? property.permitscope.construction_activity_score / 100 
        : 0

    default:
      return 0
  }
}

export function PropertyHeatmap({
  properties,
  scoreType,
  intensity = 0.5,
  visible = true,
}: PropertyHeatmapProps) {
  // Memoize the heatmap data
  const heatmapData = useMemo(() => {
    return properties.map(property => ({
      position: [property.longitude, property.latitude] as [number, number],
      weight: getScore(property, scoreType),
    }))
  }, [properties, scoreType])

  // Create the HeatmapLayer
  const heatmapLayer = useMemo(() => {
    if (!visible) return null

    return new HeatmapLayer({
      id: `property-heatmap-${scoreType}`,
      data: heatmapData,
      getPosition: (d: { position: [number, number] }) => d.position,
      getWeight: (d: { weight: number }) => d.weight,
      radiusPixels: 30,
      intensity: intensity,
      threshold: 0.03,
      colorRange: HEATMAP_COLORS[scoreType],
      aggregation: 'SUM',
    })
  }, [heatmapData, scoreType, intensity, visible])

  return heatmapLayer
}

// Standalone component for use with DeckGL
interface PropertyHeatmapLayerProps {
  properties: Property[]
  scoreType: ScoreType
  intensity?: number
  visible?: boolean
}

export function usePropertyHeatmapLayer({
  properties,
  scoreType,
  intensity = 0.5,
  visible = true,
}: PropertyHeatmapLayerProps) {
  return useMemo(() => {
    if (!visible) return null

    const heatmapData = properties.map(property => ({
      position: [property.longitude, property.latitude] as [number, number],
      weight: getScore(property, scoreType),
    }))

    return new HeatmapLayer({
      id: `property-heatmap-${scoreType}`,
      data: heatmapData,
      getPosition: (d: { position: [number, number] }) => d.position,
      getWeight: (d: { weight: number }) => d.weight,
      radiusPixels: 30,
      intensity: intensity,
      threshold: 0.03,
      colorRange: HEATMAP_COLORS[scoreType],
      aggregation: 'SUM',
    })
  }, [properties, scoreType, intensity, visible])
}
