'use client'

import React, { useState, useCallback } from 'react'
import MaptelliScalableMap from './nextbillion-scalable-map'
import PropertyInfoPanel from './property-info-panel'
import TerritoryManager from './territory-manager'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useProperties } from '@/lib/hooks/use-properties'
import { useTerritories } from '@/lib/hooks/use-territories'
import { useMapStore } from '@/lib/stores/map-store'
import {
  Map,
  Search,
  Maximize2,
  Minimize2,
  Loader2
} from 'lucide-react'
import type { PropertyMarker, Territory } from './nextbillion-map'
import type { Property } from '@/types/property'
import type { Territory as TerritoryType } from '@/types/territory'

interface MaptelliIntegratedMapProps {
  className?: string
  height?: string
}

/**
 * Maps real Property type to PropertyMarker for map display
 */
function mapPropertyToMarker(property: Property): PropertyMarker {
  return {
    id: property.id,
    coordinates: [property.longitude, property.latitude],
    property: {
      id: property.id,
      address: property.address,
      roofCondition: property.roofiq?.condition ?? 'unknown',
      solarSuitability: property.solarfit?.score ?? 0,
      price: undefined,
      type: property.property_type,
    },
  }
}

/**
 * Maps real Territory type to the map's Territory format
 * Extracts bounds from GeoJSON polygon geometry
 */
function mapTerritoryToMap(territory: TerritoryType): Territory {
  const coords = territory.geometry.coordinates[0]
  if (!coords || coords.length < 2) {
    // Fallback bounds if geometry is invalid
    return {
      id: territory.id,
      name: territory.name,
      bounds: {
        northeast: [-118.3, 34.1],
        southwest: [-118.4, 34.0],
      },
      color: territory.color,
    }
  }

  // Find min/max lat/lng from polygon coordinates
  let minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity
  for (const [lng, lat] of coords) {
    if (lng < minLng) minLng = lng
    if (lng > maxLng) maxLng = lng
    if (lat < minLat) minLat = lat
    if (lat > maxLat) maxLat = lat
  }

  return {
    id: territory.id,
    name: territory.name,
    bounds: {
      northeast: [maxLng, maxLat],
      southwest: [minLng, minLat],
    },
    color: territory.color,
  }
}

const MaptelliIntegratedMap: React.FC<MaptelliIntegratedMapProps> = ({
  className = '',
  height = '500px'
}) => {
  const { filters, setFilters } = useMapStore()
  const [selectedProperty, setSelectedProperty] = useState<PropertyMarker | null>(null)
  const [isDrawingMode, setIsDrawingMode] = useState(false)
  const [isMapFullscreen, setIsMapFullscreen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  // Use React Query hooks for real data
  const { data: propertiesData, isLoading: isLoadingProperties } = useProperties(filters)
  const { data: territoriesData, isLoading: isLoadingTerritories } = useTerritories()

  // Map real data to map types
  const mappedProperties: PropertyMarker[] = propertiesData?.properties?.map(mapPropertyToMarker) ?? []
  const mappedTerritories: Territory[] = territoriesData?.territories?.map(mapTerritoryToMap) ?? []

  const handlePropertyClick = useCallback((marker: PropertyMarker) => {
    setSelectedProperty(marker)
  }, [])

  const handleMapClick = useCallback((coordinates: [number, number]) => {
    console.log('Map clicked at:', coordinates)
    if (isDrawingMode) {
      // Handle territory drawing
      console.log('Adding point to territory drawing...')
    }
  }, [isDrawingMode])

  const handleTerritoryAdd = useCallback((territory: Omit<Territory, 'id'>) => {
    // This would call the createTerritory mutation - stub for now
    console.log('Territory add requested:', territory)
  }, [])

  const handleTerritoryEdit = useCallback((territory: Territory) => {
    // This would call the updateTerritory mutation - stub for now
    console.log('Territory edit requested:', territory)
  }, [])

  const handleTerritoryDelete = useCallback((territoryId: string) => {
    // This would call the deleteTerritory mutation - stub for now
    console.log('Territory delete requested:', territoryId)
  }, [])

  const handleDrawingModeToggle = useCallback((enabled: boolean) => {
    setIsDrawingMode(enabled)
  }, [])

  const handleSearchProperties = useCallback(() => {
    // Wire search to useMapStore filters instead of local state
    setFilters({
      ...filters,
      city: searchQuery.trim() || undefined,
    })
  }, [searchQuery, filters, setFilters])

  return (
    <div className={`relative ${className}`} style={{ height }}>
      {/* Map Controls Header */}
      <div className="absolute top-0 left-0 right-0 z-[1000] bg-white/95 backdrop-blur-sm border-b">
        <div className="flex items-center justify-between p-3">
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-2">
              <Map className="h-5 w-5 text-primary-600" />
              <h3 className="font-semibold text-gray-900">Maptelli Map</h3>
              {isLoadingProperties && (
                <Badge variant="secondary" className="text-xs">
                  <Loader2 className="h-3 w-3 animate-spin mr-1" />
                  Loading
                </Badge>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {/* Search */}
            <div className="flex items-center space-x-2">
              <input
                type="text"
                placeholder="Search properties..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-48 px-3 py-1.5 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                onKeyDown={(e) => e.key === 'Enter' && handleSearchProperties()}
              />
              <Button
                onClick={handleSearchProperties}
                size="sm"
                variant="outline"
              >
                <Search className="h-4 w-4" />
              </Button>
            </div>

            {/* Map Controls */}
            <Button
              onClick={() => setIsMapFullscreen(!isMapFullscreen)}
              size="sm"
              variant="outline"
            >
              {isMapFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Main Map */}
      <div 
        className={`w-full ${isMapFullscreen ? 'h-screen' : 'h-full'} pt-12`}
        style={{ 
          marginTop: isMapFullscreen ? '0' : '48px'
        }}
      >
        <MaptelliScalableMap
          className="w-full h-full"
          center={{ lat: 34.08572, lng: -118.324569 }}
          zoom={12}
          markers={mappedProperties}
          territories={mappedTerritories}
          onMarkerClick={handlePropertyClick}
          onMapClick={handleMapClick}
        />
      </div>

      {/* Property Info Panel */}
      <PropertyInfoPanel
        marker={selectedProperty}
        onClose={() => setSelectedProperty(null)}
      />

      {/* Territory Manager */}
      <TerritoryManager
        territories={mappedTerritories}
        onTerritoryAdd={handleTerritoryAdd}
        onTerritoryEdit={handleTerritoryEdit}
        onTerritoryDelete={handleTerritoryDelete}
        onDrawingModeToggle={handleDrawingModeToggle}
        isDrawingMode={isDrawingMode}
      />

      {/* Legend */}
      <Card className="absolute bottom-4 right-4 w-64 z-[1000] bg-white/95 backdrop-blur-sm shadow-xl border-0">
        <CardContent className="p-3">
          <h4 className="text-sm font-medium mb-2">Property Legend</h4>
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 rounded-full bg-green-500 border border-white"></div>
              <span className="text-xs text-gray-600">Excellent Condition</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 rounded-full bg-green-400 border border-white"></div>
              <span className="text-xs text-gray-600">Good Condition</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 rounded-full bg-yellow-500 border border-white"></div>
              <span className="text-xs text-gray-600">Fair Condition</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 rounded-full bg-red-500 border border-white"></div>
              <span className="text-xs text-gray-600">Poor Condition</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Status Bar */}
      <div className="absolute bottom-4 left-4 z-[1000] bg-white/95 backdrop-blur-sm rounded-lg px-3 py-2 shadow-xl border-0">
        <div className="flex items-center space-x-4 text-xs text-gray-600">
          <span>Properties: {propertiesData?.total ?? mappedProperties.length}</span>
          <span>Territories: {territoriesData?.total ?? mappedTerritories.length}</span>
          {isDrawingMode && (
            <Badge variant="destructive" className="text-xs">
              Drawing Mode
            </Badge>
          )}
          <Badge variant="outline" className="text-xs">
            LIVE Data
          </Badge>
        </div>
      </div>
    </div>
  )
}

export default MaptelliIntegratedMap
