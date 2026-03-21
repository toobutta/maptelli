'use client'

import { useMemo, useCallback } from 'react'
import { Marker } from 'react-map-gl/maplibre'
import Supercluster from 'supercluster'
import type { Property } from '@/types/property'

// Cluster size thresholds
const CLUSTER_SIZES = {
  small: { maxPoints: 10, size: 40 },
  medium: { maxPoints: 50, size: 56 },
  large: { maxPoints: Infinity, size: 72 },
} as const

interface ClusterPoint {
  type: 'Feature'
  properties: {
    cluster: boolean
    cluster_id?: number
    point_count?: number
    point_count_abbreviated?: string | number
    property?: Property
  }
  geometry: {
    type: 'Point'
    coordinates: [number, number]
  }
  id?: number
}

interface PropertyClustersProps {
  properties: Property[]
  viewport: {
    latitude: number
    longitude: number
    zoom: number
  }
  onClusterClick?: (clusterId: number, longitude: number, latitude: number) => void
  onClusterLeave?: () => void
}

const clusterOptions = {
  radius: 60,
  maxZoom: 16,
  minZoom: 0,
  minPoints: 2,
}

function getClusterSize(pointCount: number): number {
  if (pointCount < CLUSTER_SIZES.small.maxPoints) {
    return CLUSTER_SIZES.small.size
  }
  if (pointCount < CLUSTER_SIZES.medium.maxPoints) {
    return CLUSTER_SIZES.medium.size
  }
  return CLUSTER_SIZES.large.size
}

function getClusterIntensity(pointCount: number): number {
  // Returns 0-1 for color intensity based on cluster density
  const maxDensity = 100
  return Math.min(pointCount / maxDensity, 1)
}

export function PropertyClusters({ 
  properties, 
  viewport, 
  onClusterClick,
  onClusterLeave 
}: PropertyClustersProps) {
  // Create supercluster index
  const cluster = useMemo(() => {
    const index = new Supercluster<Property>(clusterOptions)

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

  // Get clusters for current viewport
  const clusters = useMemo(() => {
    const bounds: [number, number, number, number] = [
      viewport.longitude - 180, // Wide initial bounds
      viewport.latitude - 90,
      viewport.longitude + 180,
      viewport.latitude + 90,
    ]

    return cluster.getClusters(bounds, Math.floor(viewport.zoom)) as ClusterPoint[]
  }, [cluster, viewport.zoom, viewport.longitude, viewport.latitude])

  const handleClusterClick = useCallback(
    (clusterId: number, longitude: number, latitude: number) => {
      onClusterClick?.(clusterId, longitude, latitude)
    },
    [onClusterClick]
  )

  return (
    <>
      {clusters.map((clusterItem) => {
        const [longitude, latitude] = clusterItem.geometry.coordinates
        const props = clusterItem.properties

        if (props.cluster && props.cluster_id !== undefined) {
          // It's a cluster
          const pointCount = props.point_count || 0
          const size = getClusterSize(pointCount)
          const intensity = getClusterIntensity(pointCount)
          
          // Calculate opacity based on intensity (0.7 to 1.0)
          const opacity = 0.7 + (intensity * 0.3)
          
          // Primary green with intensity variation
          const bgColor = `rgba(22, 163, 74, ${opacity})` // primary-600

          return (
            <Marker
              key={`cluster-${clusterItem.id}`}
              latitude={latitude}
              longitude={longitude}
            >
              <div
                className="flex items-center justify-center rounded-full cursor-pointer transition-transform hover:scale-110 animate-cluster-expand"
                style={{
                  width: `${size}px`,
                  height: `${size}px`,
                  backgroundColor: bgColor,
                  border: '2px solid white',
                  boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
                  color: 'white',
                  fontWeight: 600,
                  fontSize: `${Math.max(12, size / 3)}px`,
                }}
                onClick={() => handleClusterClick(props.cluster_id!, longitude, latitude)}
                onMouseLeave={onClusterLeave}
                title={`${pointCount} properties`}
              >
                {pointCount > 999 ? `${Math.round(pointCount / 1000)}k` : pointCount}
              </div>
            </Marker>
          )
        }

        // Individual property marker (shouldn't happen when clustering is active)
        // but we handle it for completeness
        return null
      })}
    </>
  )
}

// Helper function to get cluster expansion zoom
export function getClusterExpansionZoom(cluster: Supercluster<Property>, clusterId: number): number {
  return cluster.getClusterExpansionZoom(clusterId)
}

// Helper function to get cluster leaves (individual properties)
export function getClusterLeaves(
  cluster: Supercluster<Property>, 
  clusterId: number, 
  limit = 100
): Array<{ properties: Property }> {
  return cluster.getLeaves(clusterId, limit)
}
