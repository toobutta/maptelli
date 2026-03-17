'use client'

import React, { useState, useCallback, useEffect } from 'react'
import MaptelliScalableMap from './nextbillion-scalable-map'
import PropertyInfoPanel from './property-info-panel'
import TerritoryManager from './territory-manager'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Map,
  Search,
  Maximize2,
  Minimize2
} from 'lucide-react'
import type { PropertyMarker, Territory } from './nextbillion-map'

// Mock data for demonstration
const mockProperties: PropertyMarker[] = [
  {
    id: '1',
    coordinates: [-118.324569, 34.08572],
    property: {
      id: 'prop-1',
      address: '1234 Main St, Los Angeles, CA 90210',
      roofCondition: 'excellent',
      solarSuitability: 85,
      price: 750000,
      type: 'residential'
    }
  },
  {
    id: '2',
    coordinates: [-118.320000, 34.090000],
    property: {
      id: 'prop-2',
      address: '5678 Oak Ave, Los Angeles, CA 90210',
      roofCondition: 'good',
      solarSuitability: 72,
      price: 625000,
      type: 'residential'
    }
  },
  {
    id: '3',
    coordinates: [-118.330000, 34.080000],
    property: {
      id: 'prop-3',
      address: '9012 Business Blvd, Los Angeles, CA 90210',
      roofCondition: 'fair',
      solarSuitability: 45,
      type: 'commercial'
    }
  }
]

const mockTerritories: Territory[] = [
  {
    id: 'territory-1',
    name: 'Beverly Hills District',
    bounds: {
      northeast: [-118.320000, 34.090000],
      southwest: [-118.340000, 34.070000]
    },
    color: '#10b981'
  }
]

interface MaptelliIntegratedMapProps {
  className?: string
  height?: string
}

const MaptelliIntegratedMap: React.FC<MaptelliIntegratedMapProps> = ({
  className = '',
  height = '500px'
}) => {
  const [properties, setProperties] = useState<PropertyMarker[]>(mockProperties)
  const [territories, setTerritories] = useState<Territory[]>(mockTerritories)
  const [selectedProperty, setSelectedProperty] = useState<PropertyMarker | null>(null)
  const [isDrawingMode, setIsDrawingMode] = useState(false)
  const [isMapFullscreen, setIsMapFullscreen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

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
    const newTerritory: Territory = {
      ...territory,
      id: `territory-${Date.now()}`
    }
    setTerritories(prev => [...prev, newTerritory])
  }, [])

  const handleTerritoryEdit = useCallback((territory: Territory) => {
    setTerritories(prev => prev.map(t => t.id === territory.id ? territory : t))
  }, [])

  const handleTerritoryDelete = useCallback((territoryId: string) => {
    setTerritories(prev => prev.filter(t => t.id !== territoryId))
  }, [])

  const handleDrawingModeToggle = useCallback((enabled: boolean) => {
    setIsDrawingMode(enabled)
  }, [])

  const handleSearchProperties = useCallback(() => {
    if (!searchQuery.trim()) {
      setProperties(mockProperties)
      return
    }

    const filtered = mockProperties.filter(property =>
      property.property.address.toLowerCase().includes(searchQuery.toLowerCase())
    )
    setProperties(filtered)
  }, [searchQuery])

  return (
    <div className={`relative ${className}`} style={{ height }}>
      {/* Map Controls Header */}
      <div className="absolute top-0 left-0 right-0 z-[1000] bg-white/95 backdrop-blur-sm border-b">
        <div className="flex items-center justify-between p-3">
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-2">
              <Map className="h-5 w-5 text-primary-600" />
              <h3 className="font-semibold text-gray-900">Maptelli Map</h3>
              <Badge variant="secondary" className="text-xs">
                Professional UI/UX
              </Badge>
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
                onKeyPress={(e) => e.key === 'Enter' && handleSearchProperties()}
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
          markers={properties}
          territories={territories}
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
        territories={territories}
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
          <span>Properties: {properties.length}</span>
          <span>Territories: {territories.length}</span>
          {isDrawingMode && (
            <Badge variant="destructive" className="text-xs">
              Drawing Mode
            </Badge>
          )}
          <Badge variant="outline" className="text-xs">
            FREE Backend
          </Badge>
        </div>
      </div>
    </div>
  )
}

export default MaptelliIntegratedMap
