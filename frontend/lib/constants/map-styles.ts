import type { BasemapStyle } from '@/types/map'

// Mapbox basemap styles
export const MAP_STYLES: Record<BasemapStyle, string> = {
  satellite: 'mapbox://styles/mapbox/satellite-streets-v12',
  streets: 'mapbox://styles/mapbox/streets-v12',
  outdoors: 'mapbox://styles/mapbox/outdoors-v12',
}

export const DEFAULT_MAP_STYLE = MAP_STYLES.satellite

export const DEFAULT_VIEWPORT = {
  latitude: 33.7490,
  longitude: -84.3880,
  zoom: 12,
  bearing: 0,
  pitch: 0,
}

export const ATLANTA_BOUNDS: [number, number, number, number] = [
  -84.55, 33.65, -84.29, 33.89
]
