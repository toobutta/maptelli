'use client'

import { useEffect, useCallback } from 'react'
import { X, Heart, Home, Building2, Download, FileText, Calendar, Wrench, Sun, Truck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import type { Property } from '@/types/property'
import type { DrawerTab } from '@/lib/stores/drawer-store'

interface PropertyDetailDrawerProps {
  property: Property | null
  open: boolean
  onOpenChange: (open: boolean) => void
  activeTab?: DrawerTab
  onTabChange?: (tab: DrawerTab) => void
  onAction?: (action: PropertyAction) => void
}

export type PropertyAction =
  | { type: 'add-to-route'; propertyId: string }
  | { type: 'save-lead'; propertyId: string }
  | { type: 'compare'; propertyId: string }
  | { type: 'export-pdf'; propertyId: string; tab: DrawerTab }
  | { type: 'request-inspection'; propertyId: string }
  | { type: 'get-quote'; propertyId: string; tab: 'solarfit' | 'drivewaypro' }
  | { type: 'schedule-assessment'; propertyId: string }
  | { type: 'view-permit-portal'; propertyId: string }

const conditionColors = {
  excellent: 'bg-green-500',
  good: 'bg-green-400',
  fair: 'bg-yellow-500',
  poor: 'bg-red-500',
}

export function PropertyDetailDrawer({
  property,
  open,
  onOpenChange,
  activeTab = 'overview',
  onTabChange,
  onAction,
}: PropertyDetailDrawerProps) {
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

  const handleTabChange = useCallback((tab: string) => {
    onTabChange?.(tab as DrawerTab)
  }, [onTabChange])

  const handleAction = useCallback((action: PropertyAction) => {
    onAction?.(action)
  }, [onAction])

  if (!open || !property) return null

  const PropertyIcon = property.property_type === 'commercial' ? Building2 : Home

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
          'fixed right-0 top-0 z-40 h-full w-[420px] bg-background border-l shadow-lg',
          'transform transition-transform duration-200 ease-out',
          'flex flex-col'
        )}
        style={{ top: '48px' }}
        role="dialog"
        aria-label="Property details"
      >
        {/* Header */}
        <header className="flex-shrink-0 border-b px-6 py-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="rounded-lg bg-primary/10 p-2 flex-shrink-0">
                <PropertyIcon className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0">
                <h2 className="font-semibold truncate">{property.address}</h2>
                <p className="text-sm text-muted-foreground truncate">
                  {property.city}, {property.state} {property.zip}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 flex-shrink-0">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => handleAction({ type: 'save-lead', propertyId: property.id })}
                aria-label="Save to favorites"
              >
                <Heart className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onOpenChange(false)}
                aria-label="Close panel"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </header>

        {/* Tabs */}
        <Tabs
          value={activeTab}
          onValueChange={handleTabChange}
          className="flex-1 flex flex-col overflow-hidden"
        >
          <div className="flex-shrink-0 px-6 border-b">
            <TabsList className="w-full justify-start">
              <TabsTrigger value="overview" className="text-xs sm:text-sm">Overview</TabsTrigger>
              <TabsTrigger value="roofiqq" className="text-xs sm:text-sm">RoofIQ</TabsTrigger>
              <TabsTrigger value="solarfit" className="text-xs sm:text-sm">SolarFit</TabsTrigger>
              <TabsTrigger value="drivewaypro" className="text-xs sm:text-sm">DrivewayPro</TabsTrigger>
              <TabsTrigger value="permitscope" className="text-xs sm:text-sm">PermitScope</TabsTrigger>
            </TabsList>
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-y-auto">
            <TabsContent value="overview" className="mt-0 p-6 space-y-6">
              <OverviewTab property={property} />
              <Separator />
              <OverviewActions property={property} onAction={handleAction} />
            </TabsContent>

            <TabsContent value="roofiqq" className="mt-0 p-6 space-y-6">
              {property.roofiq ? (
                <>
                  <RoofIQTab property={property} />
                  <Separator />
                  <RoofIQActions property={property} onAction={handleAction} />
                </>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Wrench className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No RoofIQ data available</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="solarfit" className="mt-0 p-6 space-y-6">
              {property.solarfit ? (
                <>
                  <SolarFitTab property={property} />
                  <Separator />
                  <SolarFitActions property={property} onAction={handleAction} />
                </>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Sun className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No SolarFit data available</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="drivewaypro" className="mt-0 p-6 space-y-6">
              {property.drivewaypro ? (
                <>
                  <DrivewayProTab property={property} />
                  <Separator />
                  <DrivewayProActions property={property} onAction={handleAction} />
                </>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Truck className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No DrivewayPro data available</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="permitscope" className="mt-0 p-6 space-y-6">
              {property.permitscope ? (
                <>
                  <PermitScopeTab property={property} />
                  <Separator />
                  <PermitScopeActions property={property} onAction={handleAction} />
                </>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <FileText className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No PermitScope data available</p>
                </div>
              )}
            </TabsContent>
          </div>
        </Tabs>
      </aside>
    </>
  )
}

// Overview Tab Content
function OverviewTab({ property }: { property: Property }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Property Type</p>
          <p className="font-medium capitalize">{property.property_type}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">County</p>
          <p className="font-medium">{property.county}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Latitude</p>
          <p className="font-medium">{property.latitude.toFixed(6)}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Longitude</p>
          <p className="font-medium">{property.longitude.toFixed(6)}</p>
        </div>
      </div>

      <div>
        <p className="text-sm text-muted-foreground mb-2">Analysis Status</p>
        <div className="flex flex-wrap gap-2">
          <Badge variant={property.roofiq ? 'default' : 'secondary'}>
            RoofIQ {property.roofiq ? 'Available' : 'N/A'}
          </Badge>
          <Badge variant={property.solarfit ? 'default' : 'secondary'}>
            SolarFit {property.solarfit ? 'Available' : 'N/A'}
          </Badge>
          <Badge variant={property.drivewaypro ? 'default' : 'secondary'}>
            DrivewayPro {property.drivewaypro ? 'Available' : 'N/A'}
          </Badge>
          <Badge variant={property.permitscope ? 'default' : 'secondary'}>
            PermitScope {property.permitscope ? 'Available' : 'N/A'}
          </Badge>
        </div>
      </div>
    </div>
  )
}

function OverviewActions({ property, onAction }: { property: Property; onAction: (action: PropertyAction) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        size="sm"
        variant="outline"
        onClick={() => onAction({ type: 'add-to-route', propertyId: property.id })}
      >
        Add to Route
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => onAction({ type: 'save-lead', propertyId: property.id })}
      >
        Save Lead
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => onAction({ type: 'compare', propertyId: property.id })}
      >
        Compare
      </Button>
    </div>
  )
}

// RoofIQ Tab Content
function RoofIQTab({ property }: { property: Property }) {
  const roofiq = property.roofiq!
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Roof Condition</h3>
        <Badge className={cn(conditionColors[roofiq.condition], 'text-white capitalize')}>
          {roofiq.condition}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Age</p>
          <p className="font-medium">{roofiq.age_years} years</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Material</p>
          <p className="font-medium capitalize">{roofiq.material}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Area</p>
          <p className="font-medium">{roofiq.area_sqft.toLocaleString()} sq ft</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Slope</p>
          <p className="font-medium">{roofiq.slope_degrees} degrees</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Complexity</p>
          <p className="font-medium capitalize">{roofiq.complexity}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Confidence</p>
          <p className="font-medium">{roofiq.confidence}%</p>
        </div>
      </div>

      <div>
        <p className="text-sm text-muted-foreground mb-1">Replacement Cost Estimate</p>
        <p className="text-lg font-semibold">
          ${roofiq.cost_low.toLocaleString()} - ${roofiq.cost_high.toLocaleString()}
        </p>
      </div>

      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Calendar className="h-3 w-3" />
        <span>Imagery date: {new Date(roofiq.imagery_date).toLocaleDateString()}</span>
      </div>
    </div>
  )
}

function RoofIQActions({ property, onAction }: { property: Property; onAction: (action: PropertyAction) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        size="sm"
        onClick={() => onAction({ type: 'request-inspection', propertyId: property.id })}
      >
        Request Inspection
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => onAction({ type: 'export-pdf', propertyId: property.id, tab: 'roofiqq' })}
      >
        <Download className="h-4 w-4 mr-1" />
        Export PDF
      </Button>
    </div>
  )
}

// SolarFit Tab Content
function SolarFitTab({ property }: { property: Property }) {
  const solarfit = property.solarfit!
  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-semibold">Solar Score</h3>
          <span className="text-lg font-bold">{solarfit.score}/100</span>
        </div>
        <div className="h-3 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-yellow-400 to-green-500"
            style={{ width: `${solarfit.score}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Annual Production</p>
          <p className="font-medium">{solarfit.annual_kwh_potential.toLocaleString()} kWh</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Panel Count</p>
          <p className="font-medium">{solarfit.panel_count} panels</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">System Size</p>
          <p className="font-medium">{solarfit.system_size_kw} kW</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Orientation</p>
          <p className="font-medium capitalize">{solarfit.orientation}</p>
        </div>
      </div>

      <Separator />

      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Estimated Cost</p>
          <p className="font-medium">${solarfit.estimated_cost.toLocaleString()}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Annual Savings</p>
          <p className="font-medium text-green-600">${solarfit.annual_savings.toLocaleString()}/yr</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">ROI Period</p>
          <p className="font-medium">{solarfit.roi_years.toFixed(1)} years</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Confidence</p>
          <p className="font-medium">{solarfit.confidence}%</p>
        </div>
      </div>

      <div>
        <p className="text-sm text-muted-foreground mb-2">Shading Analysis</p>
        <div className="grid grid-cols-4 gap-2 text-center text-xs">
          <div className="p-2 bg-muted rounded">
            <p className="font-medium">{Math.round(solarfit.shading_analysis.spring * 100)}%</p>
            <p className="text-muted-foreground">Spring</p>
          </div>
          <div className="p-2 bg-muted rounded">
            <p className="font-medium">{Math.round(solarfit.shading_analysis.summer * 100)}%</p>
            <p className="text-muted-foreground">Summer</p>
          </div>
          <div className="p-2 bg-muted rounded">
            <p className="font-medium">{Math.round(solarfit.shading_analysis.fall * 100)}%</p>
            <p className="text-muted-foreground">Fall</p>
          </div>
          <div className="p-2 bg-muted rounded">
            <p className="font-medium">{Math.round(solarfit.shading_analysis.winter * 100)}%</p>
            <p className="text-muted-foreground">Winter</p>
          </div>
        </div>
      </div>
    </div>
  )
}

function SolarFitActions({ property, onAction }: { property: Property; onAction: (action: PropertyAction) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        size="sm"
        onClick={() => onAction({ type: 'get-quote', propertyId: property.id, tab: 'solarfit' })}
      >
        Get Quote
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => onAction({ type: 'export-pdf', propertyId: property.id, tab: 'solarfit' })}
      >
        <Download className="h-4 w-4 mr-1" />
        Export PDF
      </Button>
    </div>
  )
}

// DrivewayPro Tab Content
function DrivewayProTab({ property }: { property: Property }) {
  const driveway = property.drivewaypro!
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Driveway Condition</h3>
        <Badge className={cn(conditionColors[driveway.condition], 'text-white capitalize')}>
          {driveway.condition}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Surface Type</p>
          <p className="font-medium capitalize">{driveway.surface_type}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Area</p>
          <p className="font-medium">{driveway.area_sqft.toLocaleString()} sq ft</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Cracking Severity</p>
          <p className="font-medium capitalize">{driveway.cracking_severity}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Confidence</p>
          <p className="font-medium">{driveway.confidence}%</p>
        </div>
      </div>

      {driveway.sealing_recommended && (
        <div className="p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
          <p className="text-sm font-medium text-yellow-700 dark:text-yellow-400">
            Sealing Recommended
          </p>
        </div>
      )}

      <div>
        <p className="text-sm text-muted-foreground mb-1">Estimated Cost</p>
        <p className="text-lg font-semibold">
          ${driveway.estimated_cost_low.toLocaleString()} - ${driveway.estimated_cost_high.toLocaleString()}
        </p>
      </div>

      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Calendar className="h-3 w-3" />
        <span>Imagery date: {new Date(driveway.imagery_date).toLocaleDateString()}</span>
      </div>
    </div>
  )
}

function DrivewayProActions({ property, onAction }: { property: Property; onAction: (action: PropertyAction) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        size="sm"
        onClick={() => onAction({ type: 'get-quote', propertyId: property.id, tab: 'drivewaypro' })}
      >
        Get Quote
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => onAction({ type: 'schedule-assessment', propertyId: property.id })}
      >
        Schedule Assessment
      </Button>
    </div>
  )
}

// PermitScope Tab Content
function PermitScopeTab({ property }: { property: Property }) {
  const permit = property.permitscope!
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Permit Activity</h3>
        <Badge variant="secondary">
          {permit.total_permits} Total Permits
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Recent Permits</p>
          <p className="font-medium">{permit.recent_permits.length}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Last Permit</p>
          <p className="font-medium">
            {permit.last_permit_date
              ? new Date(permit.last_permit_date).toLocaleDateString()
              : 'N/A'}
          </p>
        </div>
        <div className="col-span-2">
          <p className="text-sm text-muted-foreground">Construction Activity Score</p>
          <div className="flex items-center gap-2 mt-1">
            <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-green-500 via-yellow-500 to-red-500"
                style={{ width: `${permit.construction_activity_score}%` }}
              />
            </div>
            <span className="font-medium">{permit.construction_activity_score}/100</span>
          </div>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Confidence</p>
          <p className="font-medium">{permit.confidence}%</p>
        </div>
      </div>

      {permit.recent_permits.length > 0 && (
        <div>
          <p className="text-sm font-medium mb-2">Recent Permits</p>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {permit.recent_permits.slice(0, 5).map((p) => (
              <div key={p.id} className="p-2 bg-muted rounded-lg text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{p.permit_type}</p>
                    <p className="text-xs text-muted-foreground">{p.permit_number}</p>
                  </div>
                  <Badge variant="secondary" className="text-xs capitalize">
                    {p.status}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                  {p.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function PermitScopeActions({ property, onAction }: { property: Property; onAction: (action: PropertyAction) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        size="sm"
        variant="outline"
        onClick={() => onAction({ type: 'view-permit-portal', propertyId: property.id })}
      >
        View on Permit Portal
      </Button>
    </div>
  )
}
