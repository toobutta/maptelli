'use client'

import { useCallback, useEffect, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import { useMapStore } from '@/lib/stores/map-store'
import { useDrawerStore } from '@/lib/stores/drawer-store'
import { MapContainer } from '@/components/map/map-container'
import { FloatingToolbar } from '@/components/map/floating-toolbar'
import { LayerFilterDrawer } from '@/components/map/layer-filter-drawer'
import { PropertyDetailDrawer } from '@/components/property/property-detail-drawer'
import { MapTokenGate } from '@/components/map/map-token-gate'
import { PropertyMarkers } from '@/components/map/property-markers'
import { LayerControls } from '@/components/map/layer-controls'
import { AddressSearch } from '@/components/map/address-search'
import { MOCK_PROPERTIES } from '@/lib/constants/mock-properties'
import type { Property } from '@/types/property'
import type { MapLayerMouseEvent } from 'maplibre-gl'
import type { DrawMode } from '@/types/map'

export default function MapPage() {
  const searchParams = useSearchParams()
  const { drawMode, setDrawMode, filters, setFilters } = useMapStore()
  const {
    leftDrawerOpen,
    rightDrawerOpen,
    activeDrawerTab,
    selectedPropertyId,
    openLeftDrawer,
    closeLeftDrawer,
    openRightDrawer,
    closeRightDrawer,
    setActiveTab,
  } = useDrawerStore()

  // Find selected property from mock data - derived from selectedPropertyId
  const selectedProperty = useMemo(() => {
    if (!selectedPropertyId) return null
    return MOCK_PROPERTIES.find(p => p.id === selectedPropertyId) || null
  }, [selectedPropertyId])

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Escape closes drawers and cancels draw mode
      if (event.key === 'Escape') {
        if (rightDrawerOpen) {
          closeRightDrawer()
        } else if (leftDrawerOpen) {
          closeLeftDrawer()
        } else if (drawMode) {
          setDrawMode(null)
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [leftDrawerOpen, rightDrawerOpen, drawMode, closeLeftDrawer, closeRightDrawer, setDrawMode])

  // Bug B.2: Hydrate filters from URL params when navigating from /searches
  useEffect(() => {
    const propertyType = searchParams.get('property_type')
    const roofCondition = searchParams.get('roof_condition')
    const solarScoreMin = searchParams.get('solar_score_min')
    const city = searchParams.get('city')
    const county = searchParams.get('county')
    const bounds = searchParams.get('bounds')

    const urlFilters: Record<string, unknown> = {}
    if (propertyType) urlFilters.property_type = propertyType as 'residential' | 'commercial'
    if (roofCondition) urlFilters.roof_condition = roofCondition.split(',')
    if (solarScoreMin) urlFilters.solar_score_min = parseInt(solarScoreMin)
    if (city) urlFilters.city = city
    if (county) urlFilters.county = county
    if (bounds) {
      const coords = bounds.split(',').map(Number)
      if (coords.length === 4) urlFilters.bounds = coords as [number, number, number, number]
    }

    if (Object.keys(urlFilters).length > 0) {
      setFilters(urlFilters)
    }
  }, [searchParams, setFilters])

  const handlePropertyClick = useCallback((property: Property) => {
    openRightDrawer(property.id)
    setActiveTab('overview')
  }, [openRightDrawer, setActiveTab])

  const handleMapClick = useCallback((event: MapLayerMouseEvent) => {
    // When in draw mode, we would handle point placement here
    // For now, deselect if clicking on empty map area
    if (!drawMode) {
      // Check if click was on a property marker
      // If not, close the right drawer
      const features = event.features
      if (!features || features.length === 0) {
        // Close right drawer if clicking on empty area
        if (rightDrawerOpen) {
          closeRightDrawer()
        }
      }
    }
  }, [drawMode, rightDrawerOpen, closeRightDrawer])

  const handleDrawModeChange = useCallback((mode: DrawMode | null) => {
    setDrawMode(mode)
  }, [setDrawMode])

  const handleFilterClick = useCallback(() => {
    if (leftDrawerOpen) {
      closeLeftDrawer()
    } else {
      openLeftDrawer()
    }
  }, [leftDrawerOpen, openLeftDrawer, closeLeftDrawer])

  const handleRouteClick = useCallback(() => {
    // TODO: Implement route builder panel
    console.log('Route builder clicked')
  }, [])

  const handleStatsClick = useCallback(() => {
    // TODO: Implement territory stats
    console.log('Stats clicked')
  }, [])

  const handleTabChange = useCallback((tab: typeof activeDrawerTab) => {
    setActiveTab(tab)
  }, [setActiveTab])

  // Filter mock properties based on current filters and viewport
  const filteredProperties = useMemo(() => {
    return MOCK_PROPERTIES.filter(property => {
      // Property type filter
      if (filters.property_type && property.property_type !== filters.property_type) {
        return false
      }
      // Roof condition filter
      if (filters.roof_condition?.length && property.roofiq) {
        if (!filters.roof_condition.includes(property.roofiq.condition)) {
          return false
        }
      }
      // Driveway condition filter
      if (filters.driveway_condition?.length && property.drivewaypro) {
        if (!filters.driveway_condition.includes(property.drivewaypro.condition)) {
          return false
        }
      }
      // Solar score filter
      if (filters.solar_score_min && property.solarfit) {
        if (property.solarfit.score < filters.solar_score_min) {
          return false
        }
      }
      if (filters.solar_score_max && property.solarfit) {
        if (property.solarfit.score > filters.solar_score_max) {
          return false
        }
      }
      return true
    })
  }, [filters])

  return (
    <MapTokenGate>
      <div className="fixed inset-0" style={{ top: '48px' }}>
        {/* Full-screen Map */}
        <MapContainer
          className="w-full h-full"
          drawMode={drawMode}
          selectedPropertyId={selectedPropertyId}
          onMapClick={handleMapClick}
        >
          <LayerControls />
          <PropertyMarkers
            properties={filteredProperties}
            onPropertyClick={handlePropertyClick}
            selectedPropertyId={selectedPropertyId}
          />
        </MapContainer>

        {/* Address Search — top-left floating */}
        <div className="fixed left-4 z-40" style={{ top: '60px' }}>
          <AddressSearch className="w-72" />
        </div>

        {/* Floating Toolbar */}
        <FloatingToolbar
          drawMode={drawMode}
          onDrawModeChange={handleDrawModeChange}
          onFilterClick={handleFilterClick}
          onRouteClick={handleRouteClick}
          onStatsClick={handleStatsClick}
        />

        {/* Left Drawer - Layer Filter */}
        <LayerFilterDrawer
          open={leftDrawerOpen}
          onOpenChange={(open) => open ? openLeftDrawer() : closeLeftDrawer()}
        />

        {/* Right Drawer - Property Detail */}
        <PropertyDetailDrawer
          property={selectedProperty}
          open={rightDrawerOpen}
          onOpenChange={(open) => open ? openRightDrawer(selectedPropertyId || undefined) : closeRightDrawer()}
          activeTab={activeDrawerTab}
          onTabChange={handleTabChange}
          onAction={(action) => {
            console.log('Property action:', action)
            // Handle different actions
            switch (action.type) {
              case 'add-to-route':
                // Add to route builder
                break
              case 'save-lead':
                // Save lead to CRM
                break
              case 'compare':
                // Add to comparison
                break
              case 'export-pdf':
                // Export PDF for the specific tab
                break
              case 'request-inspection':
                // Request roof inspection
                break
              case 'get-quote':
                // Get quote for solar or driveway
                break
              case 'schedule-assessment':
                // Schedule driveway assessment
                break
              case 'view-permit-portal':
                // Open permit portal
                break
            }
          }}
        />
      </div>
    </MapTokenGate>
  )
}
