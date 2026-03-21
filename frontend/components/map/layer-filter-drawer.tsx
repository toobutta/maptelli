'use client'

import { useEffect, useCallback } from 'react'
import { X, Layers, Home, Building2, MapPin } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import { useMapStore } from '@/lib/stores/map-store'
import type { BasemapStyle, LayerType } from '@/types/map'

interface LayerFilterDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const BASEMAP_OPTIONS: { value: BasemapStyle; label: string }[] = [
  { value: 'streets', label: 'Streets' },
  { value: 'satellite', label: 'Satellite' },
  { value: 'outdoors', label: 'Outdoors' },
]

const LAYER_OPTIONS: { value: LayerType; label: string }[] = [
  { value: 'parcels', label: 'Parcels' },
  { value: 'roofs', label: 'Roof Overlays' },
  { value: 'solar-potential', label: 'Solar Potential Heatmap' },
  { value: 'buildings-3d', label: '3D Buildings' },
  { value: 'driveways', label: 'Driveways' },
]

const PROPERTY_TYPES: { value: 'all' | 'residential' | 'commercial'; label: string; icon: typeof Layers }[] = [
  { value: 'all', label: 'All', icon: Layers },
  { value: 'residential', label: 'Residential', icon: Home },
  { value: 'commercial', label: 'Commercial', icon: Building2 },
]

const ROOF_CONDITIONS = ['excellent', 'good', 'fair', 'poor'] as const
const DRIVEWAY_CONDITIONS = ['excellent', 'good', 'fair', 'poor'] as const

export function LayerFilterDrawer({ open, onOpenChange }: LayerFilterDrawerProps) {
  const {
    basemap,
    setBasemap,
    activeLayers,
    toggleLayer,
    filters,
    setFilters,
    resetFilters,
  } = useMapStore()

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && open) {
        onOpenChange(false)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, onOpenChange])

  const handleToggleLayer = useCallback((layer: LayerType) => {
    toggleLayer(layer)
  }, [toggleLayer])

  const handlePropertyTypeChange = useCallback((type: 'all' | 'residential' | 'commercial') => {
    setFilters({
      ...filters,
      property_type: type === 'all' ? undefined : type,
    })
  }, [filters, setFilters])

  const handleRoofConditionToggle = useCallback((condition: typeof ROOF_CONDITIONS[number]) => {
    const currentConditions = filters.roof_condition || []
    const newConditions = currentConditions.includes(condition)
      ? currentConditions.filter(c => c !== condition)
      : [...currentConditions, condition]
    setFilters({
      ...filters,
      roof_condition: newConditions.length > 0 ? newConditions : undefined,
    })
  }, [filters, setFilters])

  const handleDrivewayConditionToggle = useCallback((condition: typeof DRIVEWAY_CONDITIONS[number]) => {
    const currentConditions = filters.driveway_condition || []
    const newConditions = currentConditions.includes(condition)
      ? currentConditions.filter(c => c !== condition)
      : [...currentConditions, condition]
    setFilters({
      ...filters,
      driveway_condition: newConditions.length > 0 ? newConditions : undefined,
    })
  }, [filters, setFilters])

  const handleClearAllFilters = useCallback(() => {
    resetFilters()
  }, [resetFilters])

  // Count active filters
  const activeFilterCount = [
    filters.property_type,
    filters.roof_condition?.length,
    filters.driveway_condition?.length,
    filters.solar_score_min,
    filters.solar_score_max,
  ].filter(Boolean).length

  if (!open) return null

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-30 bg-black/20 backdrop-blur-sm"
        onClick={() => onOpenChange(false)}
        aria-hidden="true"
      />

      {/* Drawer */}
      <aside
        className={cn(
          'fixed left-0 top-0 z-40 h-full w-80 bg-background border-r shadow-lg',
          'transform transition-transform duration-200 ease-out',
          'flex flex-col'
        )}
        style={{ top: '48px' }}
        role="dialog"
        aria-label="Layer and filter controls"
      >
        {/* Header */}
        <header className="flex items-center justify-between px-4 py-3 border-b">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-primary" />
            <h2 className="font-semibold">Layers & Filters</h2>
            {activeFilterCount > 0 && (
              <Badge variant="secondary" className="ml-1">
                {activeFilterCount}
              </Badge>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onOpenChange(false)}
            aria-label="Close panel"
          >
            <X className="h-4 w-4" />
          </Button>
        </header>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {/* Basemap Selector */}
          <section className="p-4">
            <h3 className="text-sm font-medium mb-3">Basemap</h3>
            <div className="flex rounded-lg border bg-muted p-1">
              {BASEMAP_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  onClick={() => setBasemap(option.value)}
                  className={cn(
                    'flex-1 px-3 py-1.5 text-sm font-medium rounded-md transition-colors',
                    basemap === option.value
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </section>

          <Separator />

          {/* Layer Toggles */}
          <section className="p-4">
            <h3 className="text-sm font-medium mb-3">Map Layers</h3>
            <div className="space-y-3">
              {LAYER_OPTIONS.map((option) => (
                <div key={option.value} className="flex items-center justify-between">
                  <label htmlFor={`layer-${option.value}`} className="text-sm">
                    {option.label}
                  </label>
                  <Switch
                    id={`layer-${option.value}`}
                    checked={activeLayers.has(option.value)}
                    onCheckedChange={() => handleToggleLayer(option.value)}
                    size="sm"
                  />
                </div>
              ))}
            </div>
          </section>

          <Separator />

          {/* Filter Controls */}
          <section className="p-4 space-y-6">
            <h3 className="text-sm font-medium">Filter Properties</h3>

            {/* Property Type */}
            <div>
              <label className="text-sm text-muted-foreground mb-2 block">
                Property Type
              </label>
              <div className="flex gap-2">
                {PROPERTY_TYPES.map((type) => {
                  const Icon = type.icon
                  const isActive = type.value === 'all'
                    ? !filters.property_type
                    : filters.property_type === type.value
                  return (
                    <button
                      key={type.value}
                      onClick={() => handlePropertyTypeChange(type.value)}
                      className={cn(
                        'flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-sm rounded-md border transition-colors',
                        isActive
                          ? 'border-primary bg-primary/5 text-primary'
                          : 'border-border hover:bg-muted'
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      <span className="hidden sm:inline">{type.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Roof Condition */}
            <div>
              <label className="text-sm text-muted-foreground mb-2 block">
                Roof Condition
              </label>
              <div className="flex flex-wrap gap-2">
                {ROOF_CONDITIONS.map((condition) => {
                  const isActive = filters.roof_condition?.includes(condition)
                  return (
                    <button
                      key={condition}
                      onClick={() => handleRoofConditionToggle(condition)}
                      className={cn(
                        'px-3 py-1.5 text-sm rounded-full border capitalize transition-colors',
                        isActive
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border hover:bg-muted'
                      )}
                    >
                      {condition}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Solar Score Range */}
            <div>
              <label className="text-sm text-muted-foreground mb-2 block">
                Solar Score Range
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  max="100"
                  placeholder="Min"
                  value={filters.solar_score_min || ''}
                  onChange={(e) => setFilters({
                    ...filters,
                    solar_score_min: e.target.value ? Number(e.target.value) : undefined,
                  })}
                  className="w-20 px-2 py-1.5 text-sm rounded-md border border-input bg-background"
                />
                <span className="text-muted-foreground">to</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  placeholder="Max"
                  value={filters.solar_score_max || ''}
                  onChange={(e) => setFilters({
                    ...filters,
                    solar_score_max: e.target.value ? Number(e.target.value) : undefined,
                  })}
                  className="w-20 px-2 py-1.5 text-sm rounded-md border border-input bg-background"
                />
              </div>
            </div>

            {/* Driveway Condition */}
            <div>
              <label className="text-sm text-muted-foreground mb-2 block">
                Driveway Condition
              </label>
              <div className="flex flex-wrap gap-2">
                {DRIVEWAY_CONDITIONS.map((condition) => {
                  const isActive = filters.driveway_condition?.includes(condition)
                  return (
                    <button
                      key={condition}
                      onClick={() => handleDrivewayConditionToggle(condition)}
                      className={cn(
                        'px-3 py-1.5 text-sm rounded-full border capitalize transition-colors',
                        isActive
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border hover:bg-muted'
                      )}
                    >
                      {condition}
                    </button>
                  )
                })}
              </div>
            </div>
          </section>

          <Separator />

          {/* Active Filters Display */}
          {(filters.property_type || filters.roof_condition?.length || filters.driveway_condition?.length || filters.solar_score_min || filters.solar_score_max) && (
            <section className="p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-medium">Active Filters</h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleClearAllFilters}
                  className="text-muted-foreground hover:text-destructive"
                >
                  Clear All
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {filters.property_type && (
                  <Badge variant="secondary" className="gap-1">
                    {filters.property_type}
                    <button
                      onClick={() => handlePropertyTypeChange('all')}
                      className="ml-1 hover:text-destructive"
                      aria-label={`Remove ${filters.property_type} filter`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                )}
                {filters.roof_condition?.map((condition) => (
                  <Badge key={`roof-${condition}`} variant="secondary" className="gap-1 capitalize">
                    Roof: {condition}
                    <button
                      onClick={() => handleRoofConditionToggle(condition)}
                      className="ml-1 hover:text-destructive"
                      aria-label={`Remove roof ${condition} filter`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
                {filters.driveway_condition?.map((condition) => (
                  <Badge key={`driveway-${condition}`} variant="secondary" className="gap-1 capitalize">
                    Driveway: {condition}
                    <button
                      onClick={() => handleDrivewayConditionToggle(condition)}
                      className="ml-1 hover:text-destructive"
                      aria-label={`Remove driveway ${condition} filter`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
                {(filters.solar_score_min || filters.solar_score_max) && (
                  <Badge variant="secondary" className="gap-1">
                    Solar: {filters.solar_score_min || 0} - {filters.solar_score_max || 100}
                    <button
                      onClick={() => setFilters({
                        ...filters,
                        solar_score_min: undefined,
                        solar_score_max: undefined,
                      })}
                      className="ml-1 hover:text-destructive"
                      aria-label="Remove solar score filter"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                )}
              </div>
            </section>
          )}
        </div>
      </aside>
    </>
  )
}
