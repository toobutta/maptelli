'use client'

import { useMemo } from 'react'
import { Marker } from 'react-map-gl/maplibre'
import type { Property } from '@/types/property'
import { Home, Building2 } from 'lucide-react'

// Condition colors matching CSS variables
const CONDITION_COLORS = {
  excellent: 'rgb(var(--marker-excellent))',   // green
  good: 'rgb(var(--marker-good))',             // lime
  fair: 'rgb(var(--marker-fair))',             // amber
  poor: 'rgb(var(--marker-poor))',             // red
  unknown: 'rgb(var(--marker-unknown))',       // gray
} as const

type ConditionType = keyof typeof CONDITION_COLORS

interface PropertyMarkerProps {
  property: Property
  isSelected?: boolean
  onClick?: (property: Property) => void
}

/**
 * Determines the primary condition for a property based on analysis priority:
 * 1. RoofIQ condition if exists and is poor/excellent
 * 2. SolarFit score < 30 or > 80
 * 3. DrivewayPro condition if poor
 * 4. Default to unknown (gray)
 */
function getPropertyCondition(property: Property): ConditionType {
  // Priority 1: RoofIQ - if exists and is poor/excellent
  if (property.roofiq) {
    const roofCondition = property.roofiq.condition
    if (roofCondition === 'poor' || roofCondition === 'excellent') {
      return roofCondition
    }
  }

  // Priority 2: SolarFit - if score is < 30 or > 80
  if (property.solarfit) {
    const score = property.solarfit.score
    if (score < 30 || score > 80) {
      // Map extreme solar scores to conditions
      if (score < 30) return 'poor'
      if (score > 80) return 'excellent'
    }
  }

  // Priority 3: DrivewayPro - if condition is poor
  if (property.drivewaypro) {
    if (property.drivewaypro.condition === 'poor') {
      return 'poor'
    }
  }

  // Default: unknown
  return 'unknown'
}

export function PropertyMarker({ property, isSelected = false, onClick }: PropertyMarkerProps) {
  const condition = getPropertyCondition(property)
  const color = CONDITION_COLORS[condition]
  const Icon = property.property_type === 'commercial' ? Building2 : Home
  const size = isSelected ? 32 : 24

  return (
    <Marker
      latitude={property.latitude}
      longitude={property.longitude}
    >
      <div
        className="cursor-pointer transition-transform hover:scale-110"
        onClick={() => onClick?.(property)}
        style={{
          width: `${size}px`,
          height: `${size}px`,
        }}
      >
        <div
          className="w-full h-full rounded-full flex items-center justify-center shadow-md"
          style={{
            backgroundColor: color,
            border: isSelected ? '2px solid white' : 'none',
            boxShadow: isSelected 
              ? '0 0 0 2px rgba(0,0,0,0.2), 0 4px 6px -1px rgb(0 0 0 / 0.1)' 
              : '0 1px 3px 0 rgb(0 0 0 / 0.1)',
          }}
        >
          <Icon 
            className="text-white" 
            style={{ width: size * 0.5, height: size * 0.5 }} 
          />
        </div>
      </div>
    </Marker>
  )
}

interface PropertyMarkersProps {
  properties: Property[]
  selectedPropertyId?: string | null
  onPropertyClick?: (property: Property) => void
}

export function PropertyMarkers({ 
  properties, 
  selectedPropertyId,
  onPropertyClick 
}: PropertyMarkersProps) {
  // Memoize property markers
  const visibleMarkers = useMemo(() => {
    return properties.map(property => (
      <PropertyMarker
        key={property.id}
        property={property}
        isSelected={property.id === selectedPropertyId}
        onClick={onPropertyClick}
      />
    ))
  }, [properties, selectedPropertyId, onPropertyClick])

  return (
    <>
      {visibleMarkers}
    </>
  )
}
