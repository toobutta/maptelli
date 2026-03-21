'use client'

import { useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Navigation,
  Download,
  Bell,
  Globe,
  X,
  Home,
  Building2,
  Sun,
  DollarSign,
} from 'lucide-react'
import type { Property } from '@/types/property'

interface TerritoryIntelligenceCardProps {
  territoryId: string
  territoryName?: string
  properties: Property[]
  visible: boolean
  onClose: () => void
  onBuildRoute?: () => void
  onExport?: () => void
  onSaveAlert?: () => void
  onPushToAds?: () => void
}

interface ConditionCount {
  excellent: number
  good: number
  fair: number
  poor: number
}

function countPropertiesByCondition(properties: Property[]): ConditionCount {
  const counts: ConditionCount = {
    excellent: 0,
    good: 0,
    fair: 0,
    poor: 0,
  }

  properties.forEach(property => {
    // Use RoofIQ as primary condition indicator
    if (property.roofiq) {
      const condition = property.roofiq.condition
      if (condition in counts) {
        counts[condition]++
        return
      }
    }

    // Fallback to SolarFit extremes
    if (property.solarfit) {
      const score = property.solarfit.score
      if (score < 30) {
        counts.poor++
        return
      }
      if (score > 80) {
        counts.excellent++
        return
      }
    }

    // Fallback to DrivewayPro
    if (property.drivewaypro && property.drivewaypro.condition === 'poor') {
      counts.poor++
      return
    }

    // Default to unknown... but we track it as "fair" for display purposes
    counts.fair++
  })

  return counts
}

function calculateEstimatedTotalValue(properties: Property[]): number {
  // Simple estimation based on average property value
  // In a real app, this would come from property data or API
  const avgValuePerProperty = 450000 // $450k average
  return properties.length * avgValuePerProperty
}

function calculateAverageSolarScore(properties: Property[]): number {
  const propertiesWithSolar = properties.filter(p => p.solarfit)
  if (propertiesWithSolar.length === 0) return 0
  
  const totalScore = propertiesWithSolar.reduce(
    (sum, p) => sum + (p.solarfit?.score || 0),
    0
  )
  return Math.round(totalScore / propertiesWithSolar.length)
}

const conditionConfig = {
  excellent: {
    color: 'bg-green-500',
    label: 'Excellent',
    textColor: 'text-green-700 dark:text-green-400',
  },
  good: {
    color: 'bg-lime-500',
    label: 'Good',
    textColor: 'text-lime-700 dark:text-lime-400',
  },
  fair: {
    color: 'bg-amber-500',
    label: 'Fair',
    textColor: 'text-amber-700 dark:text-amber-400',
  },
  poor: {
    color: 'bg-red-500',
    label: 'Poor',
    textColor: 'text-red-700 dark:text-red-400',
  },
}

export function TerritoryIntelligenceCard({
  territoryId: _territoryId,
  territoryName = 'Territory Summary',
  properties,
  visible,
  onClose,
  onBuildRoute,
  onExport,
  onSaveAlert,
  onPushToAds,
}: TerritoryIntelligenceCardProps) {
  // Calculate stats
  const conditionCounts = useMemo(
    () => countPropertiesByCondition(properties),
    [properties]
  )

  const estimatedValue = useMemo(
    () => calculateEstimatedTotalValue(properties),
    [properties]
  )

  const avgSolarScore = useMemo(
    () => calculateAverageSolarScore(properties),
    [properties]
  )

  const residentialCount = useMemo(
    () => properties.filter(p => p.property_type === 'residential').length,
    [properties]
  )

  const commercialCount = useMemo(
    () => properties.filter(p => p.property_type === 'commercial').length,
    [properties]
  )

  if (!visible) return null

  return (
    <Card className="absolute left-1/2 -translate-x-1/2 z-20 w-80 sm:w-96 max-w-[360px] floating-panel animate-toast-enter">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CardTitle className="text-base font-semibold">
              {territoryName}
            </CardTitle>
            <Badge variant="secondary" className="text-xs">
              {properties.length} Properties
            </Badge>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Property breakdown by condition */}
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(conditionConfig) as Array<keyof ConditionCount>).map(
            condition => (
              <div
                key={condition}
                className={`flex items-center justify-between p-2 rounded-lg border ${conditionConfig[condition].textColor} bg-muted/50`}
              >
                <div className="flex items-center gap-2">
                  <div
                    className={`w-2.5 h-2.5 rounded-full ${conditionConfig[condition].color}`}
                  />
                  <span className="text-xs font-medium">
                    {conditionConfig[condition].label}
                  </span>
                </div>
                <span className="text-sm font-semibold">
                  {conditionCounts[condition]}
                </span>
              </div>
            )
          )}
        </div>

        {/* Property type breakdown */}
        <div className="flex items-center justify-center gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <Home className="h-3.5 w-3.5" />
            <span>{residentialCount} Residential</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5" />
            <span>{commercialCount} Commercial</span>
          </div>
        </div>

        <Separator />

        {/* Stats row */}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-primary/10 p-1.5">
              <DollarSign className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Est. Total Value</p>
              <p className="text-sm font-semibold">
                ${(estimatedValue / 1_000_000).toFixed(1)}M
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-amber-500/10 p-1.5">
              <Sun className="h-4 w-4 text-amber-500" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Avg. Solar Score</p>
              <p className="text-sm font-semibold">
                {avgSolarScore > 0 ? avgSolarScore : 'N/A'}
              </p>
            </div>
          </div>
        </div>

        <Separator />

        {/* Action buttons */}
        <div className="grid grid-cols-2 gap-2">
          <Button
            size="sm"
            variant="outline"
            className="w-full"
            onClick={onBuildRoute}
          >
            <Navigation className="h-3.5 w-3.5 mr-1" />
            Route
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="w-full"
            onClick={onExport}
          >
            <Download className="h-3.5 w-3.5 mr-1" />
            Export
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button
            size="sm"
            variant="outline"
            className="w-full"
            onClick={onSaveAlert}
          >
            <Bell className="h-3.5 w-3.5 mr-1" />
            Alert
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="w-full"
            onClick={onPushToAds}
          >
            <Globe className="h-3.5 w-3.5 mr-1" />
            Ads
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
