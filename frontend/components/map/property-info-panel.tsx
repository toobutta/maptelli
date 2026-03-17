'use client'

import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { MapPin, Sun, Home, DollarSign } from 'lucide-react'
import type { PropertyMarker } from './nextbillion-map'

interface PropertyInfoPanelProps {
  marker: PropertyMarker | null
  onClose: () => void
}

const PropertyInfoPanel: React.FC<PropertyInfoPanelProps> = ({ marker, onClose }) => {
  if (!marker) return null

  const { property } = marker
  const { roofCondition, solarSuitability, address, price, type } = property

  return (
    <Card className="absolute top-4 right-4 w-80 z-[1000] bg-white shadow-xl border-0 backdrop-blur-sm">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold">Property Details</CardTitle>
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={onClose}
            className="h-8 w-8 p-0"
          >
            ×
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-start space-x-2">
          <MapPin className="h-4 w-4 text-gray-500 mt-1 flex-shrink-0" />
          <p className="text-sm text-gray-700">{address}</p>
        </div>

        <div className="flex items-center space-x-2">
          <Home className="h-4 w-4 text-gray-500" />
          <Badge variant="secondary" className="capitalize">
            {type}
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-gray-500">Roof Condition</p>
            <Badge 
              variant={getConditionBadgeVariant(roofCondition)}
              className="capitalize"
            >
              {roofCondition}
            </Badge>
          </div>
          
          <div className="space-y-1">
            <div className="flex items-center space-x-1">
              <Sun className="h-3 w-3 text-yellow-500" />
              <p className="text-xs font-medium text-gray-500">Solar Score</p>
            </div>
            <div className="flex items-center space-x-2">
              <div className="flex-1 bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-yellow-500 h-2 rounded-full"
                  style={{ width: `${solarSuitability}%` }}
                />
              </div>
              <span className="text-xs font-medium">{solarSuitability}%</span>
            </div>
          </div>
        </div>

        {price && (
          <div className="flex items-center space-x-2">
            <DollarSign className="h-4 w-4 text-gray-500" />
            <p className="text-lg font-semibold text-green-600">
              ${price.toLocaleString()}
            </p>
          </div>
        )}

        <div className="pt-2 border-t">
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" size="sm">
              View Details
            </Button>
            <Button size="sm">
              Contact Agent
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function getConditionBadgeVariant(condition: string): "default" | "secondary" | "destructive" | "outline" {
  switch (condition) {
    case 'excellent':
      return 'default'
    case 'good':
      return 'secondary'
    case 'fair':
      return 'outline'
    case 'poor':
      return 'destructive'
    default:
      return 'secondary'
  }
}

export default PropertyInfoPanel
